use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use rusqlite::{params, Connection};
use std::io::{Read, Write};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;
const MAX: u64 = 128 * 1024 * 1024;
const KEEP: i64 = 10;

#[derive(serde::Serialize)]
pub struct Snapshot {
    id: i64,
    created: i64,
    bytes: i64,
}

pub fn init(db: &Connection) -> Result<()> {
    db.execute_batch(
        "CREATE TABLE IF NOT EXISTS snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL DEFAULT(unixepoch()),
        payload BLOB NOT NULL
    );",
    )?;
    Ok(())
}

pub fn save(db: &mut Connection, json: &str) -> Result<()> {
    if json.len() as u64 > MAX {
        return Err("Snapshot exceeds 128 MiB".into());
    }
    let mut encoder = GzEncoder::new(Vec::new(), Compression::fast());
    encoder.write_all(json.as_bytes())?;
    let compressed = encoder.finish()?;
    let tx = db.transaction()?;
    tx.execute(
        "INSERT INTO snapshots(payload) VALUES (?)",
        params![compressed],
    )?;
    tx.execute(
        "DELETE FROM snapshots WHERE id NOT IN
        (SELECT id FROM snapshots ORDER BY id DESC LIMIT ?)",
        [KEEP],
    )?;
    tx.commit()?;
    Ok(())
}

pub fn list(db: &Connection) -> Result<Vec<Snapshot>> {
    let mut stmt =
        db.prepare("SELECT id, created, length(payload) FROM snapshots ORDER BY id DESC")?;
    let rows = stmt.query_map([], |row| {
        Ok(Snapshot {
            id: row.get(0)?,
            created: row.get(1)?,
            bytes: row.get(2)?,
        })
    })?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

pub fn load(db: &Connection, id: i64) -> Result<String> {
    let data: Vec<u8> = db.query_row("SELECT payload FROM snapshots WHERE id=?", [id], |r| {
        r.get(0)
    })?;
    let mut json = String::new();
    GzDecoder::new(&data[..])
        .take(MAX + 1)
        .read_to_string(&mut json)?;
    if json.len() as u64 > MAX {
        return Err("Invalid snapshot size".into());
    }
    Ok(json)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roundtrip_and_retention() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        init(&db)?;
        for i in 0..12 {
            save(&mut db, &format!(r#"{{"title":"سلام {i}"}}"#))?;
        }
        let rows = list(&db)?;
        assert_eq!(rows.len(), 10);
        assert_eq!(load(&db, rows[0].id)?, r#"{"title":"سلام 11"}"#);
        assert!(load(&db, 2).is_err());
        Ok(())
    }

    #[test]
    fn rejects_corrupt_data() -> Result<()> {
        let db = Connection::open_in_memory()?;
        init(&db)?;
        db.execute("INSERT INTO snapshots(payload) VALUES (x'0102')", [])?;
        assert!(load(&db, 1).is_err());
        Ok(())
    }
}
