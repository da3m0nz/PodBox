#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod vault;
use rusqlite::Connection;
use std::io::Write;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

type Error = Box<dyn std::error::Error + Send + Sync>;

async fn background<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, Error> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}

fn database(app: &AppHandle) -> Result<Connection, Error> {
    let dir = app.path().app_local_data_dir()?;
    std::fs::create_dir_all(&dir)?;
    let db = Connection::open(dir.join("snapshots.sqlite3"))?;
    vault::init(&db)?;
    Ok(db)
}

#[tauri::command]
async fn save_snapshot(app: AppHandle, json: String) -> Result<(), String> {
    background(move || vault::save(&mut database(&app)?, &json)).await
}

#[tauri::command]
async fn list_snapshots(app: AppHandle) -> Result<Vec<vault::Snapshot>, String> {
    background(move || vault::list(&database(&app)?)).await
}

#[tauri::command]
async fn load_snapshot(app: AppHandle, id: i64) -> Result<String, String> {
    background(move || vault::load(&database(&app)?, id)).await
}

#[tauri::command]
async fn export_json(app: AppHandle, json: String) -> Result<bool, String> {
    background(move || {
        let Some(file) = app
            .dialog()
            .file()
            .set_file_name("PodBox.json")
            .add_filter("JSON", &["json"])
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let path = file.into_path()?;
        if !path
            .extension()
            .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
        {
            return Err("Expected .json file".into());
        }
        let mut temp = tempfile::NamedTempFile::new_in(path.parent().ok_or("Invalid path")?)?;
        temp.write_all(json.as_bytes())?;
        temp.as_file().sync_all()?;
        temp.persist(path)?;
        Ok(true)
    })
    .await
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            save_snapshot,
            list_snapshots,
            load_snapshot,
            export_json
        ])
        .run(tauri::generate_context!())
        .expect("Unable to launch PodBox");
}
