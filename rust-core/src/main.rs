mod analysis;
mod haikyuu;
mod hexagon;
mod json;
mod live;
mod metrics;
mod server;
mod stats;
mod store;

use std::env;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use crate::live::LiveHub;
use crate::metrics::Metrics;
use crate::server::{run_server, ServerConfig};
use crate::store::AppStore;

fn default_data_path() -> PathBuf {
    let home = env::var("HOME").unwrap_or_else(|_| "/tmp".to_string());
    PathBuf::from(home)
        .join(".courtrank")
        .join("league_state.json")
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let mut port: u16 = 8765;
    let mut data_path = default_data_path();
    let mut dev_dir: Option<PathBuf> = None;

    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--port" if i + 1 < args.len() => {
                port = args[i + 1].parse::<u16>().unwrap_or(8765);
                i += 2;
            }
            "--data-file" if i + 1 < args.len() => {
                data_path = PathBuf::from(&args[i + 1]);
                i += 2;
            }
            "--dev-dir" if i + 1 < args.len() => {
                dev_dir = Some(PathBuf::from(&args[i + 1]));
                i += 2;
            }
            "--help" | "-h" => {
                println!("Usage: courtrank-core [--port PORT] [--data-file PATH] [--dev-dir DIR]");
                println!("Centralized Rust core with bidirectional SSE live updates (/api/events, /api/live/status).");
                return;
            }
            _ => {
                i += 1;
            }
        }
    }

    let metrics = Arc::new(Metrics::new());
    let live = Arc::new(LiveHub::new());
    let store = match AppStore::load(data_path, Arc::clone(&metrics), Arc::clone(&live)) {
        Ok(s) => Arc::new(Mutex::new(s)),
        Err(err) => {
            eprintln!("COURTRANK_ERROR {}", err);
            std::process::exit(1);
        }
    };

    if let Err(err) = run_server(store, live, ServerConfig { port, dev_dir }) {
        eprintln!("COURTRANK_ERROR {}", err);
        std::process::exit(1);
    }
}
