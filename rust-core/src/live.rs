use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{self, Receiver, SyncSender, TrySendError};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::json::JsonValue;

fn now_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

pub fn file_sig(path: &Path) -> Option<(u128, u64)> {
    let meta = fs::metadata(path).ok()?;
    let mtime = meta
        .modified()
        .ok()?
        .duration_since(UNIX_EPOCH)
        .ok()?
        .as_nanos();
    Some((mtime, meta.len()))
}

pub struct LiveHub {
    server_id: String,
    state_rev: AtomicU64,
    asset_rev: AtomicU64,
    subscribers: Mutex<Vec<SyncSender<String>>>,
}

impl LiveHub {
    pub fn new() -> Self {
        let server_id = format!("{}-{}", now_millis(), std::process::id());
        Self {
            server_id,
            state_rev: AtomicU64::new(1),
            asset_rev: AtomicU64::new(1),
            subscribers: Mutex::new(Vec::new()),
        }
    }

    pub fn server_id(&self) -> &str {
        &self.server_id
    }

    pub fn state_rev(&self) -> u64 {
        self.state_rev.load(Ordering::SeqCst)
    }

    pub fn asset_rev(&self) -> u64 {
        self.asset_rev.load(Ordering::SeqCst)
    }

    pub fn subscriber_count(&self) -> usize {
        self.subscribers
            .lock()
            .map(|list| list.len())
            .unwrap_or(0)
    }

    pub fn subscribe(&self) -> Receiver<String> {
        let (tx, rx) = mpsc::sync_channel::<String>(32);
        if let Ok(mut subs) = self.subscribers.lock() {
            subs.push(tx);
        }
        rx
    }

    pub fn broadcast_event(&self, event: &str, payload: &JsonValue) {
        let frame = format!("event: {}\ndata: {}\n\n", event, payload.stringify());
        if let Ok(mut subs) = self.subscribers.lock() {
            subs.retain(|tx| match tx.try_send(frame.clone()) {
                Ok(_) => true,
                Err(TrySendError::Full(_)) => true,
                Err(TrySendError::Disconnected(_)) => false,
            });
        }
    }

    pub fn bump_state(&self, source: &str) -> u64 {
        let rev = self.state_rev.fetch_add(1, Ordering::SeqCst) + 1;
        let mut payload = JsonValue::obj();
        payload.set("type", JsonValue::Str("state".to_string()));
        payload.set("rev", JsonValue::Number(rev as f64));
        payload.set("source", JsonValue::Str(source.to_string()));
        payload.set("serverId", JsonValue::Str(self.server_id.clone()));
        self.broadcast_event("state", &payload);
        rev
    }

    pub fn bump_asset(&self, kind: &str, file: &str) -> u64 {
        let rev = self.asset_rev.fetch_add(1, Ordering::SeqCst) + 1;
        let mut payload = JsonValue::obj();
        payload.set("type", JsonValue::Str("asset".to_string()));
        payload.set("kind", JsonValue::Str(kind.to_string()));
        payload.set("file", JsonValue::Str(file.to_string()));
        payload.set("rev", JsonValue::Number(rev as f64));
        payload.set("serverId", JsonValue::Str(self.server_id.clone()));
        self.broadcast_event("asset", &payload);
        rev
    }

    pub fn hello_frame(&self, dev_mode: bool) -> String {
        let mut payload = JsonValue::obj();
        payload.set("type", JsonValue::Str("hello".to_string()));
        payload.set("serverId", JsonValue::Str(self.server_id.clone()));
        payload.set("stateRev", JsonValue::Number(self.state_rev() as f64));
        payload.set("assetRev", JsonValue::Number(self.asset_rev() as f64));
        payload.set("devMode", JsonValue::Bool(dev_mode));
        format!("event: hello\ndata: {}\n\n", payload.stringify())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_live_hub_broadcast_and_prune() {
        let hub = LiveHub::new();
        let rx1 = hub.subscribe();
        let rx2 = hub.subscribe();
        assert_eq!(hub.subscriber_count(), 2);

        drop(rx2);
        let next_rev = hub.bump_state("api");
        assert_eq!(next_rev, 2);
        assert_eq!(hub.subscriber_count(), 1);

        let frame = rx1.recv().expect("surviving receiver should receive event");
        assert!(frame.starts_with("event: state\n"));
        assert!(frame.contains("\"rev\":2"));
        assert!(frame.contains("\"source\":\"api\""));
    }

    #[test]
    fn test_live_hub_asset_bump() {
        let hub = LiveHub::new();
        let rx = hub.subscribe();
        let next_rev = hub.bump_asset("css", "css/styles.css");
        assert_eq!(next_rev, 2);
        assert_eq!(hub.asset_rev(), 2);

        let frame = rx.recv().expect("receiver should receive asset event");
        assert!(frame.starts_with("event: asset\n"));
        assert!(frame.contains("\"kind\":\"css\""));
        assert!(frame.contains("\"file\":\"css/styles.css\""));
        assert!(frame.contains("\"rev\":2"));
    }
}
