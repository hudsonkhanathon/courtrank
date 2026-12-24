use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Instant;

use crate::json::JsonValue;

#[repr(C)]
#[derive(Copy, Clone, Default)]
struct Timeval {
    tv_sec: i64,
    tv_usec: i32,
    _pad: i32,
}

#[repr(C)]
#[derive(Copy, Clone)]
struct Rusage {
    ru_utime: Timeval,
    ru_stime: Timeval,
    ru_maxrss: i64,
    ru_rest: [i64; 13],
}

impl Default for Rusage {
    fn default() -> Self {
        Self {
            ru_utime: Timeval::default(),
            ru_stime: Timeval::default(),
            ru_maxrss: 0,
            ru_rest: [0; 13],
        }
    }
}

#[cfg(unix)]
extern "C" {
    fn getrusage(who: i32, usage: *mut Rusage) -> i32;
}

pub struct Metrics {
    started_at: Instant,
    requests: AtomicU64,
}

impl Metrics {
    pub fn new() -> Self {
        Self {
            started_at: Instant::now(),
            requests: AtomicU64::new(0),
        }
    }

    pub fn inc_requests(&self) -> u64 {
        self.requests.fetch_add(1, Ordering::Relaxed) + 1
    }

    pub fn rss_mb(&self) -> f64 {
        #[cfg(unix)]
        {
            let mut ru = Rusage::default();
            let rc = unsafe { getrusage(0, &mut ru as *mut Rusage) };
            if rc == 0 && ru.ru_maxrss > 0 {
                #[cfg(target_os = "macos")]
                let bytes = ru.ru_maxrss as f64;
                #[cfg(not(target_os = "macos"))]
                let bytes = (ru.ru_maxrss as f64) * 1024.0;
                return (bytes / (1024.0 * 1024.0) * 10.0).round() / 10.0;
            }
        }
        0.0
    }

    pub fn to_json(&self, league_players: usize, hq_players: usize) -> JsonValue {
        let mut o = JsonValue::obj();
        o.set("engine", JsonValue::Str("Rust Native Core".to_string()));
        o.set("pid", JsonValue::Number(std::process::id() as f64));
        o.set("rssMb", JsonValue::Number(self.rss_mb()));
        o.set(
            "requests",
            JsonValue::Number(self.requests.load(Ordering::Relaxed) as f64),
        );
        o.set(
            "uptimeSec",
            JsonValue::Number(self.started_at.elapsed().as_secs() as f64),
        );
        o.set("leaguePlayers", JsonValue::Number(league_players as f64));
        o.set("haikyuuPlayers", JsonValue::Number(hq_players as f64));
        o
    }
}
