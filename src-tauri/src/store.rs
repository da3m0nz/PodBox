use super::{background, Error};
use rusqlite::{params, Connection, TransactionBehavior};
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager, State};

const TABLES: [&str; 11] = [
    "entries",
    "tasks",
    "notes",
    "events",
    "tags",
    "boxes",
    "habits",
    "relations",
    "focus_sessions",
    "document_versions",
    "settings",
];
#[derive(Default)]
pub struct Store(Arc<Mutex<Option<Connection>>>);

fn init(db: &Connection) -> Result<(), Error> {
    db.execute_batch(
        "PRAGMA journal_mode=WAL;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS records (
        demo INTEGER NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL,
        doc TEXT NOT NULL CHECK(json_valid(doc)), PRIMARY KEY(demo,kind,id)
    ) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS created ON records(demo,kind,json_extract(doc,'$.created_at'));
    CREATE INDEX IF NOT EXISTS status ON records(demo,kind,json_extract(doc,'$.status'));
    CREATE INDEX IF NOT EXISTS entity ON records(demo,kind,json_extract(doc,'$.entity_id'));
    CREATE INDEX IF NOT EXISTS day ON records(demo,kind,json_extract(doc,'$.date_key'));
    CREATE TABLE IF NOT EXISTS migrated (demo INTEGER PRIMARY KEY);",
    )?;
    Ok(())
}

fn insert(
    db: &Connection,
    demo: bool,
    table: &str,
    row: &Value,
    mode: &str,
) -> Result<usize, Error> {
    let key = if table == "settings" { "key" } else { "id" };
    let id = row[key]
        .as_str()
        .filter(|s| !s.is_empty())
        .ok_or("Missing key")?;
    let suffix = match mode {
        "merge" => " ON CONFLICT DO NOTHING",
        "put" => " ON CONFLICT DO UPDATE SET doc=excluded.doc",
        _ => "",
    };
    let sql = format!("INSERT INTO records VALUES(?,?,?,?){suffix}");
    Ok(db
        .prepare_cached(&sql)?
        .execute(params![demo, table, id, row.to_string()])?)
}

fn query(db: &Connection, demo: bool, table: &str, q: &Value) -> Result<Value, Error> {
    let mut sql = String::from("SELECT doc FROM records WHERE demo=?1 AND kind=?2");
    sql.push_str(match q["field"].as_str() {
        Some("name") => " AND json_extract(doc,'$.name')=?3 COLLATE NOCASE",
        Some("date_key") => " AND json_extract(doc,'$.date_key')=?3",
        Some("entity_id") => " AND json_extract(doc,'$.entity_id')=?3",
        Some("status") => " AND json_extract(doc,'$.status') IN (SELECT value FROM json_each(?3))",
        Some(_) => return Err("Invalid index".into()),
        None => " AND ?3 IS NULL",
    });
    sql.push_str(if q["ordered"] == true {
        " ORDER BY json_extract(doc,'$.created_at') DESC,id DESC"
    } else {
        " ORDER BY id"
    });
    sql.push_str(" LIMIT ?4");
    let filter = if q["field"] == "status" {
        Some(q["value"].to_string())
    } else {
        q["value"].as_str().map(str::to_owned)
    };
    let mut stmt = db.prepare_cached(&sql)?;
    let mut rows = stmt.query(params![
        demo,
        table,
        filter,
        q["limit"].as_i64().unwrap_or(-1)
    ])?;
    let mut out = vec![];
    while let Some(row) = rows.next()? {
        out.push(serde_json::from_str::<Value>(&row.get::<_, String>(0)?)?);
    }
    Ok(Value::Array(out))
}

fn execute(db: &mut Connection, demo: bool, q: Value) -> Result<Value, Error> {
    let op = q["op"].as_str().ok_or("Missing operation")?;
    let table = q["table"].as_str().unwrap_or("");
    let val = &q["value"];
    if op == "list" && TABLES.contains(&table) {
        return query(db, demo, table, &q);
    }
    let read = matches!(op, "get" | "bulkGet" | "ready" | "capture");
    let tx = db.transaction_with_behavior(if read {
        TransactionBehavior::Deferred
    } else {
        TransactionBehavior::Immediate
    })?;
    let result = match op {
        "ready" => json!(tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM migrated WHERE demo=?)",
            [demo],
            |r| r.get::<_, bool>(0)
        )?),
        "capture" => {
            let mut out = json!({});
            for name in TABLES {
                if name != "settings" {
                    out[name] = query(&tx, demo, name, &Value::Null)?;
                }
            }
            out
        }
        "migrate" | "merge" | "seed" => {
            if op == "migrate"
                && tx.execute("INSERT OR IGNORE INTO migrated VALUES(?)", [demo])? == 0
            {
                return Ok(json!(0));
            }
            if op == "seed" {
                if !demo {
                    return Err("Invalid workspace".into());
                }
                tx.execute("DELETE FROM records WHERE demo=1", [])?;
                tx.execute("INSERT OR IGNORE INTO migrated VALUES(1)", [])?;
            }
            let mut count = 0;
            for (kind, rows) in val.as_object().ok_or("Invalid tables")? {
                if !TABLES.contains(&kind.as_str()) || (op == "merge" && kind == "settings") {
                    return Err("Invalid table".into());
                }
                for row in rows.as_array().ok_or("Invalid records")? {
                    count += insert(&tx, demo, kind, row, op)?;
                }
            }
            json!(count)
        }
        _ if !TABLES.contains(&table) => return Err("Invalid table".into()),
        "add" | "put" => json!(insert(&tx, demo, table, val, op)?),
        "get" | "bulkGet" | "update" => {
            let mut out = vec![];
            let keys = if op == "bulkGet" {
                val.as_array().ok_or("Invalid keys")?.clone()
            } else {
                vec![q["key"].clone()]
            };
            for key in keys {
                let key = key.as_str().ok_or("Invalid key")?;
                use rusqlite::OptionalExtension;
                let raw: Option<String> = tx
                    .prepare_cached("SELECT doc FROM records WHERE demo=? AND kind=? AND id=?")?
                    .query_row(params![demo, table, key], |r| r.get(0))
                    .optional()?;
                let mut doc = raw
                    .map(|s| serde_json::from_str::<Value>(&s))
                    .transpose()?
                    .unwrap_or_default();
                if op == "update" && !doc.is_null() {
                    for (k, v) in val.as_object().ok_or("Invalid patch")? {
                        if k != "id" && k != "key" {
                            doc[k] = v.clone();
                        }
                    }
                    insert(&tx, demo, table, &doc, "put")?;
                }
                out.push(doc);
            }
            if op == "bulkGet" {
                Value::Array(out)
            } else {
                out.pop().unwrap_or_default()
            }
        }
        "clear" => json!(tx.execute(
            "DELETE FROM records WHERE demo=? AND kind=?",
            params![demo, table]
        )?),
        "delete" => {
            for id in val.as_array().ok_or("Expected keys")? {
                tx.execute(
                    "DELETE FROM records WHERE demo=? AND kind=? AND id=?",
                    params![demo, table, id.as_str().ok_or("Invalid key")?],
                )?;
            }
            Value::Null
        }
        _ => return Err("Invalid operation".into()),
    };
    tx.commit()?;
    Ok(result)
}

#[tauri::command]
pub async fn storage(
    app: AppHandle,
    state: State<'_, Store>,
    demo: bool,
    request: Value,
) -> Result<Value, String> {
    let store = state.0.clone();
    background(move || {
        let mut guard = store.lock().map_err(|_| "Database unavailable")?;
        if guard.is_none() {
            let dir = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let db = Connection::open(dir.join("workspace.sqlite3"))?;
            init(&db)?;
            *guard = Some(db);
        }
        execute(guard.as_mut().ok_or("Database unavailable")?, demo, request)
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    fn db() -> Connection {
        let db = Connection::open_in_memory().unwrap();
        init(&db).unwrap();
        db
    }
    #[test]
    fn migration_rolls_back_then_runs_once() {
        let mut db = db();
        let bad = json!({"op":"migrate","value":{"entries":[{"id":"a"}],"tasks":[{}]}});
        assert!(execute(&mut db, false, bad).is_err());
        assert_eq!(
            execute(&mut db, false, json!({"op":"ready"})).unwrap(),
            false
        );
        assert_eq!(
            execute(&mut db, false, json!({"op":"list","table":"entries"})).unwrap(),
            json!([])
        );
        let good = json!({"op":"migrate","value":{"settings":[{"key":"theme","value":"تیره"}],"notes":[{"id":"n"}]}});
        assert_eq!(execute(&mut db, false, good.clone()).unwrap(), 2);
        execute(
            &mut db,
            false,
            json!({"op":"delete","table":"notes","value":["n"]}),
        )
        .unwrap();
        assert_eq!(execute(&mut db, false, good).unwrap(), 0);
        assert_eq!(
            execute(
                &mut db,
                false,
                json!({"op":"get","table":"settings","key":"theme"})
            )
            .unwrap()["value"],
            "تیره"
        );
        assert_eq!(
            execute(&mut db, false, json!({"op":"capture"})).unwrap()["notes"],
            json!([])
        );
    }
    #[test]
    fn indexed_filters_and_non_destructive_import() {
        let mut db = db();
        let q = json!({"op":"merge","value":{"tasks":[{"id":"1","status":"open"},{"id":"2","status":"done"}]}});
        assert_eq!(execute(&mut db, false, q.clone()).unwrap(), 2);
        execute(
            &mut db,
            false,
            json!({"op":"update","table":"tasks","key":"1","value":{"title":"کار"}}),
        )
        .unwrap();
        assert_eq!(execute(&mut db, false, q).unwrap(), 0);
        for filter in [json!("open"), json!(["open"])] {
            let rows = execute(
                &mut db,
                false,
                json!({"op":"list","table":"tasks","field":"status","value":filter}),
            )
            .unwrap();
            assert_eq!(rows, json!([{"id":"1","status":"open","title":"کار"}]));
        }
        assert!(execute(
            &mut db,
            false,
            json!({"op":"add","table":"tasks","value":{"id":"1"}})
        )
        .is_err());
        assert_eq!(
            execute(
                &mut db,
                false,
                json!({"op":"bulkGet","table":"tasks","value":["2","x"]})
            )
            .unwrap(),
            json!([{"id":"2","status":"done"},null])
        );
    }
    #[test]
    fn demo_isolated_and_records_survive_reopen() -> Result<(), Error> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("test.db");
        let mut db = Connection::open(&path)?;
        init(&db)?;
        let seed = json!({"op":"seed","value":{"notes":[{"id":"a","title":"demo"}]}});
        assert!(execute(&mut db, false, seed.clone()).is_err());
        execute(
            &mut db,
            false,
            json!({"op":"put","table":"notes","value":{"id":"a","title":"real"}}),
        )?;
        execute(&mut db, true, seed)?;
        drop(db);
        let mut db = Connection::open(&path)?;
        init(&db)?;
        let q = json!({"op":"get","table":"notes","key":"a"});
        assert_eq!(execute(&mut db, false, q.clone())?["title"], "real");
        assert_eq!(execute(&mut db, true, q)?["title"], "demo");
        Ok(())
    }
}
