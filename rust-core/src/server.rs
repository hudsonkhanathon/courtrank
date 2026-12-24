use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::mpsc::RecvTimeoutError;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use crate::json::JsonValue;
use crate::live::{file_sig, LiveHub};
use crate::store::AppStore;

const EMBED_INDEX_HTML: &str = include_str!("../../index.html");
const EMBED_STYLES_CSS: &str = include_str!("../../css/styles.css");
const EMBED_APP_JS: &str = include_str!("../../js/app.js");

pub struct ServerConfig {
    pub port: u16,
    pub dev_dir: Option<PathBuf>,
}

pub fn run_server(
    store: Arc<Mutex<AppStore>>,
    live: Arc<LiveHub>,
    cfg: ServerConfig,
) -> Result<(), String> {
    let listener = TcpListener::bind(("127.0.0.1", cfg.port))
        .map_err(|e| format!("Failed binding port {}: {}", cfg.port, e))?;
    let actual_port = listener
        .local_addr()
        .map(|a| a.port())
        .unwrap_or(cfg.port);

    println!("COURTRANK_READY http://127.0.0.1:{}", actual_port);
    let _ = std::io::stdout().flush();

    let dev_dir = Arc::new(cfg.dev_dir);

    // Centralized disk & dev-asset live watcher (400ms interval)
    {
        let watch_store = Arc::clone(&store);
        let watch_live = Arc::clone(&live);
        let watch_dev_dir = Arc::clone(&dev_dir);
        thread::spawn(move || {
            let watched_files = ["css/styles.css", "index.html", "js/app.js"];
            let mut last_asset_sigs: Vec<Option<(u128, u64)>> = watched_files
                .iter()
                .map(|rel| {
                    watch_dev_dir
                        .as_ref()
                        .as_ref()
                        .and_then(|d| file_sig(&d.join(rel)))
                })
                .collect();

            loop {
                thread::sleep(Duration::from_millis(400));

                if let Ok(mut guard) = watch_store.lock() {
                    guard.reload_from_disk_if_changed();
                }

                if let Some(dir) = watch_dev_dir.as_ref().as_ref() {
                    for (idx, rel) in watched_files.iter().enumerate() {
                        let cur = file_sig(&dir.join(rel));
                        if cur.is_some() && cur != last_asset_sigs[idx] {
                            last_asset_sigs[idx] = cur;
                            let kind = if *rel == "css/styles.css" {
                                "css"
                            } else {
                                "reload"
                            };
                            watch_live.bump_asset(kind, rel);
                        }
                    }
                }
            }
        });
    }

    for stream in listener.incoming() {
        match stream {
            Ok(stream) => {
                let st = Arc::clone(&store);
                let lv = Arc::clone(&live);
                let dd = Arc::clone(&dev_dir);
                thread::spawn(move || {
                    let _ = handle_client(stream, &st, &lv, dd.as_ref().as_ref());
                });
            }
            Err(_) => {}
        }
    }
    Ok(())
}

fn read_asset(dev_dir: Option<&PathBuf>, rel: &str, embedded: &'static str) -> String {
    if let Some(dir) = dev_dir {
        if let Ok(contents) = fs::read_to_string(dir.join(rel)) {
            return contents;
        }
    }
    embedded.to_string()
}

fn handle_client(
    mut stream: TcpStream,
    store: &Arc<Mutex<AppStore>>,
    live: &Arc<LiveHub>,
    dev_dir: Option<&PathBuf>,
) -> std::io::Result<()> {
    let mut reader = BufReader::new(stream.try_clone()?);
    let mut request_line = String::new();
    if reader.read_line(&mut request_line)? == 0 {
        return Ok(());
    }

    let parts: Vec<&str> = request_line.trim_end().split_whitespace().collect();
    if parts.len() < 2 {
        return send_response(&mut stream, 400, "text/plain; charset=utf-8", b"Bad Request");
    }
    let method = parts[0];
    let raw_target = parts[1];
    let path = raw_target.split('?').next().unwrap_or("/");

    let mut content_length: usize = 0;
    loop {
        let mut line = String::new();
        let n = reader.read_line(&mut line)?;
        if n == 0 || line == "\r\n" || line == "\n" {
            break;
        }
        if let Some((k, v)) = line.split_once(':') {
            if k.trim().eq_ignore_ascii_case("content-length") {
                content_length = v.trim().parse::<usize>().unwrap_or(0);
            }
        }
    }

    if content_length > 64 * 1024 * 1024 {
        return send_json_error(&mut stream, 413, "Payload too large");
    }

    let mut body_bytes = vec![0u8; content_length];
    if content_length > 0 {
        reader.read_exact(&mut body_bytes)?;
    }

    if method == "OPTIONS" {
        return send_response(&mut stream, 204, "text/plain; charset=utf-8", b"");
    }

    // Static assets
    if method == "GET" && (path == "/" || path == "/index.html") {
        let html = read_asset(dev_dir, "index.html", EMBED_INDEX_HTML);
        return send_response(&mut stream, 200, "text/html; charset=utf-8", html.as_bytes());
    }
    if method == "GET" && path == "/css/styles.css" {
        let css = read_asset(dev_dir, "css/styles.css", EMBED_STYLES_CSS);
        return send_response(&mut stream, 200, "text/css; charset=utf-8", css.as_bytes());
    }
    if method == "GET" && path == "/js/app.js" {
        let js = read_asset(dev_dir, "js/app.js", EMBED_APP_JS);
        return send_response(
            &mut stream,
            200,
            "application/javascript; charset=utf-8",
            js.as_bytes(),
        );
    }

    // Serve sample videos and calibration frames under /assets/
    if method == "GET" && path.starts_with("/assets/") {
        let rel = &path[1..];
        if !rel.contains("..") {
            let base = dev_dir.cloned().unwrap_or_else(|| {
                std::env::current_exe()
                    .ok()
                    .and_then(|e| e.parent().and_then(|p| p.parent()).map(|p| p.to_path_buf()))
                    .unwrap_or_else(|| PathBuf::from("."))
            });
            let file_path = base.join(rel);
            if let Ok(bytes) = fs::read(&file_path) {
                let ctype = if rel.ends_with(".mp4") {
                    "video/mp4"
                } else if rel.ends_with(".jpg") || rel.ends_with(".jpeg") {
                    "image/jpeg"
                } else if rel.ends_with(".png") {
                    "image/png"
                } else if rel.ends_with(".json") {
                    "application/json; charset=utf-8"
                } else {
                    "application/octet-stream"
                };
                return send_response(&mut stream, 200, ctype, &bytes);
            }
        }
    }

    // Fast non-locking live endpoints
    if method == "GET" && path == "/api/health" {
        let mut o = JsonValue::obj();
        o.set("ok", JsonValue::Bool(true));
        o.set("serverId", JsonValue::Str(live.server_id().to_string()));
        o.set("stateRev", JsonValue::Number(live.state_rev() as f64));
        o.set("assetRev", JsonValue::Number(live.asset_rev() as f64));
        o.set("devMode", JsonValue::Bool(dev_dir.is_some()));
        let s = o.stringify();
        return send_response(&mut stream, 200, "application/json; charset=utf-8", s.as_bytes());
    }

    if method == "GET" && path == "/api/events" {
        return handle_sse(stream, live, dev_dir.is_some());
    }

    // API endpoints
    if path.starts_with("/api/") {
        let body_str = String::from_utf8_lossy(&body_bytes);
        let req_json = if body_str.trim().is_empty() {
            JsonValue::obj()
        } else {
            match JsonValue::parse(&body_str) {
                Ok(v) => v,
                Err(e) => return send_json_error(&mut stream, 400, &format!("Invalid JSON: {}", e)),
            }
        };

        let mut guard = store.lock().map_err(|_| {
            std::io::Error::new(std::io::ErrorKind::Other, "Store mutex poisoned")
        })?;
        guard.metrics.inc_requests();

        let result: Result<JsonValue, (u16, String)> = match (method, path) {
            ("GET", "/api/bootstrap") => {
                let mut boot = guard.bootstrap_json();
                boot.set("live", guard.live_info_json(dev_dir));
                Ok(boot)
            }
            ("GET", "/api/state") => Ok(guard.ok_state_response()),
            ("GET", "/api/metrics") => Ok(guard.metrics_json()),
            ("GET", "/api/live/status") => {
                let mut st = guard.live_info_json(dev_dir);
                st.set("ok", JsonValue::Bool(true));
                st.set("metrics", guard.metrics_json());
                Ok(st)
            }
            ("POST", "/api/state/settings") => {
                guard.update_settings(&req_json).map_err(|e| (400, e))
            }
            ("POST", "/api/state/reset") => guard.reset_state().map_err(|e| (500, e)),
            ("POST", "/api/players") => guard.create_player(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/players/update") => {
                guard.update_player(&req_json).map_err(|e| (400, e))
            }
            ("POST", "/api/players/rate") => guard.rate_player(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/players/clips") => guard.add_clip(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/checks/toggle") => guard.toggle_check(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/draft/assign") => guard.assign_draft(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/draft/autobalance") => guard.autobalance_draft().map_err(|e| (500, e)),
            ("POST", "/api/draft/clear") => guard.clear_draft().map_err(|e| (500, e)),
            ("POST", "/api/draft/plan") => guard.draft_plan_with_prompt(&req_json).map_err(|e| (400, e)),
            ("GET", "/api/finance") => Ok(guard.finance_summary()),
            ("POST", "/api/finance/client/add") => guard.finance_add_client(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/finance/client/update") => guard.finance_update_client(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/finance/client/delete") => guard.finance_delete_client(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/finance/goal") => guard.finance_set_goal(&req_json).map_err(|e| (400, e)),
            ("GET", "/api/analysis/bootstrap") => Ok(guard.analysis_bootstrap()),
            ("POST", "/api/analysis/sample") => guard.analysis_run_sample(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/analysis/upload") => guard.analysis_upload(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/chat/send") => guard.chat_send(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/chat/react") => guard.chat_react(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/chat/delete") => guard.chat_delete(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/chat/dm") => guard.chat_dm(&req_json).map_err(|e| (400, e)),
            ("POST", "/api/compute/roster") => Ok(guard.compute_roster(&req_json)),
            ("POST", "/api/compute/haikyuu") => Ok(guard.compute_haikyuu(&req_json)),
            ("POST", "/api/compute/draft") => Ok(guard.compute_draft(&req_json)),
            ("POST", "/api/compute/coaching") => Ok(guard.compute_coaching()),
            ("POST", "/api/compute/hexagon") => Ok(guard.compute_hexagon(&req_json)),
            ("POST", "/api/compute/popout") => Ok(guard.compute_popout(&req_json)),
            _ => Err((404, format!("Unknown route {} {}", method, path))),
        };

        return match result {
            Ok(json_val) => {
                let s = json_val.stringify();
                send_response(&mut stream, 200, "application/json; charset=utf-8", s.as_bytes())
            }
            Err((code, msg)) => send_json_error(&mut stream, code, &msg),
        };
    }

    send_response(&mut stream, 404, "text/plain; charset=utf-8", b"Not Found")
}

fn handle_sse(mut stream: TcpStream, live: &Arc<LiveHub>, dev_mode: bool) -> std::io::Result<()> {
    let headers = "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nCache-Control: no-cache, no-transform\r\nConnection: keep-alive\r\nX-Accel-Buffering: no\r\nAccess-Control-Allow-Origin: *\r\n\r\n";
    stream.write_all(headers.as_bytes())?;
    let hello = live.hello_frame(dev_mode);
    stream.write_all(hello.as_bytes())?;
    stream.flush()?;

    let rx = live.subscribe();
    loop {
        match rx.recv_timeout(Duration::from_secs(15)) {
            Ok(frame) => {
                if stream.write_all(frame.as_bytes()).is_err() || stream.flush().is_err() {
                    break;
                }
            }
            Err(RecvTimeoutError::Timeout) => {
                if stream.write_all(b": keepalive\n\n").is_err() || stream.flush().is_err() {
                    break;
                }
            }
            Err(RecvTimeoutError::Disconnected) => break,
        }
    }
    Ok(())
}

fn send_json_error(stream: &mut TcpStream, status: u16, msg: &str) -> std::io::Result<()> {
    let mut o = JsonValue::obj();
    o.set("error", JsonValue::Str(msg.to_string()));
    let body = o.stringify();
    send_response(stream, status, "application/json; charset=utf-8", body.as_bytes())
}

fn send_response(
    stream: &mut TcpStream,
    status: u16,
    content_type: &str,
    body: &[u8],
) -> std::io::Result<()> {
    let reason = match status {
        200 => "OK",
        204 => "No Content",
        400 => "Bad Request",
        404 => "Not Found",
        413 => "Payload Too Large",
        _ => "Internal Server Error",
    };
    let header = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: {}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nConnection: close\r\n\r\n",
        status,
        reason,
        content_type,
        body.len()
    );
    stream.write_all(header.as_bytes())?;
    if !body.is_empty() {
        stream.write_all(body)?;
    }
    stream.flush()
}
