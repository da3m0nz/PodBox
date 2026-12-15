#[tauri::command]
pub async fn focus_hud(app: tauri::AppHandle, state: serde_json::Value) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
        use tauri_plugin_taskbar::TaskbarExt;
        if let Some(main) = app.get_webview_window("main") {
            let _ = app
                .taskbar()
                .set_playback_state(&main, state["timerState"] == "running");
            let _ = app
                .taskbar()
                .set_navigation_enabled(&main, state["hasSound"] == true, true);
        }
        let window = app.get_webview_window("focus");
        if state["visible"] != true {
            if let Some(win) = window {
                win.destroy().map_err(|e| e.to_string())?;
            }
            return Ok(());
        }
        let hud = if let Some(window) = window {
            window
        } else {
            let mut builder =
                WebviewWindowBuilder::new(&app, "focus", WebviewUrl::App("focus.html".into()))
                    .title("PodBox Focus")
                    .inner_size(320., 84.)
                    .resizable(false)
                    .decorations(false)
                    .always_on_top(true)
                    .skip_taskbar(true)
                    .focused(false);
            if let Some(monitor) = app.primary_monitor().ok().flatten() {
                let scale = monitor.scale_factor();
                let area = monitor.work_area();
                builder = builder.position(
                    (area.position.x as f64 + area.size.width as f64) / scale - 336.,
                    (area.position.y as f64 + area.size.height as f64) / scale - 100.,
                );
            }
            let initial = state.clone();
            builder
                .on_page_load(move |win, event| {
                    if event.event() == tauri::webview::PageLoadEvent::Finished {
                        let _ = win.emit_to("focus", "focus-state", &initial);
                    }
                })
                .build()
                .map_err(|e| e.to_string())?
        };
        hud.emit_to("focus", "focus-state", state)
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    let _ = (app, state);
    Ok(())
}
