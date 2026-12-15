// Streamable HTTP transport. The app's existing tool catalogue performs all
// operations so that task updates, validation and UI notifications stay shared.
use serde_json::{json, Value};
use std::{
    io::Read,
    sync::{mpsc, Arc, Mutex},
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager, State};
use tiny_http::{Header, Method, Request, Response, Server};

#[derive(Default)]
struct Session {
    token: String,
    tools: Vec<Value>,
    port: Option<u16>,
    generation: u64,
    pending: Option<(String, mpsc::Sender<Value>)>,
}

#[derive(Default)]
pub struct Mcp(Arc<Mutex<Session>>);

fn error(code: i32, message: &str) -> Value {
    json!({"error":{"code":code,"message":message}})
}

fn dispatch(app: &AppHandle, state: &Mutex<Session>, generation: u64, body: &Value) -> Value {
    let mut s = state.lock().unwrap();
    if s.generation != generation {
        return error(-32000, "Session closed");
    }
    let result = match body["method"].as_str() {
        Some("initialize") => {
            json!({"protocolVersion":body["params"]["protocolVersion"].as_str().unwrap_or("2025-06-18"),"capabilities":{"tools":{}},"serverInfo":{"name":"PodBox","version":env!("CARGO_PKG_VERSION")}})
        }
        Some("ping") => json!({}),
        Some("tools/list") => json!({"tools":s.tools}),
        Some("tools/call") => {
            let p = &body["params"];
            if !s.tools.iter().any(|tool| tool["name"] == p["name"]) {
                return error(-32602, "Unknown tool");
            }
            let id = uuid::Uuid::new_v4().to_string();
            let (tx, rx) = mpsc::channel();
            s.pending = Some((id.clone(), tx));
            drop(s);
            let sent=app.emit_to("main","podbox-mcp",json!({"id":id,"name":p["name"],"args":p.get("arguments").cloned().unwrap_or(json!({}))}));
            let reply = sent
                .ok()
                .and_then(|_| rx.recv_timeout(Duration::from_secs(60)).ok());
            let mut s = state.lock().unwrap();
            if s.generation == generation {
                s.pending = None;
            }
            let Some(data) = reply else {
                return error(-32001, "Tool unavailable or timed out");
            };
            json!({"content":[{"type":"text","text":data.to_string()}],"isError":data["ok"]==false})
        }
        _ => return error(-32601, "Unknown method"),
    };
    json!({"result":result})
}

fn handle(app: &AppHandle, state: &Mutex<Session>, generation: u64, mut req: Request) {
    let reject = |req: Request, code: u16| {
        let _ = req.respond(Response::empty(code));
    };
    if req.url() != "/mcp" {
        return reject(req, 404);
    }
    if req.method() != &Method::Post {
        return reject(req, 405);
    }
    if req.headers().iter().any(|h| h.field.equiv("Origin")) {
        return reject(req, 403);
    }
    let allowed = {
        let s = state.lock().unwrap();
        s.generation == generation
            && req.headers().iter().any(|h| {
                h.field.equiv("Authorization") && h.value.as_str() == format!("Bearer {}", s.token)
            })
    };
    if !allowed {
        return reject(req, 401);
    }
    let mut bytes = vec![];
    if req
        .as_reader()
        .take(1048577)
        .read_to_end(&mut bytes)
        .is_err()
        || bytes.len() > 1048576
    {
        return reject(req, 413);
    }
    let Ok(body) = serde_json::from_slice::<Value>(&bytes) else {
        return reject(req, 400);
    };
    if body["jsonrpc"] != "2.0" || !body["method"].is_string() {
        return reject(req, 400);
    }
    if body.get("id").is_none() {
        return reject(req, 202);
    }
    let mut response = dispatch(app, state, generation, &body);
    response["id"] = body["id"].clone();
    response["jsonrpc"] = json!("2.0");
    let _ = req.respond(
        Response::from_string(response.to_string())
            .with_header(Header::from_bytes("Content-Type", "application/json").unwrap()),
    );
}

#[tauri::command]
pub fn mcp(
    app: AppHandle,
    state: State<'_, Mcp>,
    action: String,
    value: Value,
) -> Result<Value, String> {
    if cfg!(mobile) {
        return Err("Desktop only".into());
    }
    let mut s = state.0.lock().map_err(|_| "MCP unavailable")?;
    if action == "result" {
        if s.pending.as_ref().is_some_and(|(id, _)| value["id"] == *id) {
            if let Some((_, tx)) = s.pending.take() {
                let _ = tx.send(value["data"].clone());
            }
        }
        return Ok(Value::Null);
    }
    if action == "tools" {
        s.tools = value.as_array().ok_or("Invalid tools")?.clone();
        return Ok(Value::Null);
    }
    if s.token.is_empty() || action == "rotate" {
        let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let path = dir.join("mcp-token");
        if action != "rotate" {
            s.token = std::fs::read_to_string(&path).unwrap_or_default();
        }
        if s.token.len() < 32 || action == "rotate" {
            use std::io::Write;
            let token = uuid::Uuid::new_v4().simple().to_string();
            let mut tmp = tempfile::NamedTempFile::new_in(dir).map_err(|e| e.to_string())?;
            tmp.write_all(token.as_bytes()).map_err(|e| e.to_string())?;
            tmp.persist(path).map_err(|e| e.to_string())?;
            s.token = token;
        }
    }
    if action == "enabled" && value == false {
        s.generation += 1;
        s.port = None;
        s.pending = None;
    }
    if action == "enabled" && value == true && s.port.is_none() {
        let (port, server) = (7331..7341)
            .find_map(|p| {
                Server::http(("127.0.0.1", p))
                    .ok()
                    .map(|server| (p, server))
            })
            .ok_or("No free MCP port")?;
        s.port = Some(port);
        let generation = s.generation;
        let shared = state.0.clone();
        std::thread::spawn(move || {
            while shared.lock().unwrap().generation == generation {
                match server.recv_timeout(Duration::from_millis(300)) {
                    Ok(Some(req)) => handle(&app, &shared, generation, req),
                    Ok(None) => continue,
                    Err(_) => break,
                }
            }
        });
    }
    Ok(
        json!({"available":true,"running":s.port.is_some(),"enabled":s.port.is_some(),"port":s.port,"url":s.port.map(|p|format!("http://127.0.0.1:{p}/mcp")),"token":s.token}),
    )
}
