mod focus;
mod mcp;
mod secrets;
mod store;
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
        #[cfg(target_os = "android")]
        {
            use tauri_plugin_fs::{FsExt, OpenOptions};
            let mut opts = OpenOptions::new();
            opts.write(true).truncate(true);
            let mut target = app.fs().open(file, opts)?;
            target.write_all(json.as_bytes())?;
            target.flush()?;
            Ok(true)
        }
        #[cfg(not(target_os = "android"))]
        {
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
        }
    })
    .await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    let builder = tauri::Builder::default();
    // On Linux drawing an empty WebKit view can block GTK waiting for the
    // first backing store. Let WebKit load the local document before mapping.
    #[cfg(target_os = "linux")]
    let (builder, context) = {
        let mut context = context;
        context.config_mut().app.windows[0].visible = false;
        let shown = std::sync::atomic::AtomicBool::new(false);
        let builder = builder.on_page_load(move |view, payload| {
            if view.label() == "main"
                && matches!(payload.event(), tauri::webview::PageLoadEvent::Finished)
                && !shown.swap(true, std::sync::atomic::Ordering::Relaxed)
            {
                let _ = view.window().show();
            }
        });
        (builder, context)
    };
    #[cfg(windows)]
    let builder = builder.plugin(tauri_plugin_taskbar::init());
    #[cfg(windows)]
    let builder = builder.on_window_event(|window, event| {
        if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
            if let Some(hud) = window.app_handle().get_webview_window("focus") {
                let _ = hud.destroy();
            }
        }
    });
    builder
        .manage(store::Store::default())
        .manage(mcp::Mcp::default())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            store::storage,
            focus::focus_hud,
            mcp::mcp,
            secrets::secret,
            save_snapshot,
            list_snapshots,
            load_snapshot,
            export_json
        ])
        .run(context)
        .expect("Unable to launch PodBox");
}
