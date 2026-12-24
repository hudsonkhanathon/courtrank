use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::analysis::AnalysisEngine;
use crate::haikyuu::HaikyuuIndex;
use crate::hexagon::{get_encouraging_rank, render_hexagon_svg, HexOptions};
use crate::json::JsonValue;
use crate::live::{file_sig, LiveHub};
use crate::metrics::Metrics;
use crate::stats::{
    auto_balance_draft, compute_growth_plan, compute_peer_averages, compute_team_aggregates,
    compute_weighted_score, find_closest_haikyuu_match, get_shoutout_counts, round1, sum_stats,
    PHYSICAL_AXES, TECHNIQUE_AXES,
};

pub struct AppStore {
    pub state: JsonValue,
    pub static_data: JsonValue,
    pub default_state: JsonValue,
    pub coaching_lib: JsonValue,
    pub haikyuu: HaikyuuIndex,
    pub analysis: AnalysisEngine,
    pub data_path: PathBuf,
    pub metrics: Arc<Metrics>,
    pub live: Arc<LiveHub>,
    last_saved_sig: Option<(u128, u64)>,
}

fn now_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

fn migrate_state(mut parsed: JsonValue, default_state: &JsonValue, teams_meta: &[JsonValue]) -> (JsonValue, bool) {
    let mut changed = false;

    let theme_ok = matches!(
        parsed.get("theme").and_then(|v| v.as_str()),
        Some("light") | Some("dark")
    );
    if !theme_ok {
        parsed.set("theme", JsonValue::Str("light".to_string()));
        changed = true;
    }

    if parsed.get("palette").and_then(|v| v.as_str()).is_none() {
        parsed.set("palette", JsonValue::Str("karasuno".to_string()));
        changed = true;
    }

    if !matches!(
        parsed.get("viewMode").and_then(|v| v.as_str()),
        Some("player") | Some("captain")
    ) {
        parsed.set("viewMode", JsonValue::Str("player".to_string()));
        changed = true;
    }

    if parsed.get("completedChecks").and_then(|v| v.as_object()).is_none() {
        parsed.set("completedChecks", JsonValue::obj());
        changed = true;
    }

    let valid_team_keys: HashSet<String> = teams_meta
        .iter()
        .filter_map(|t| t.get("key").and_then(|v| v.as_str()).map(|s| s.to_string()))
        .collect();

    let schema_ver = parsed
        .get("schemaVersion")
        .and_then(|v| v.as_i64())
        .unwrap_or(0);
    let teams_arr = parsed.get("draftTeams").and_then(|v| v.as_array());
    let players_len = parsed
        .get("players")
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);
    let def_players_len = default_state
        .get("players")
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(24);

    let bad_teams = match teams_arr {
        None => true,
        Some(list) => {
            list.len() != 4
                || list.iter().any(|t| {
                    t.get("teamKey")
                        .and_then(|v| v.as_str())
                        .map(|k| !valid_team_keys.contains(k))
                        .unwrap_or(true)
                })
        }
    };

    if schema_ver < 2 || bad_teams || players_len < def_players_len {
        let mut prev_by_id: HashMap<String, JsonValue> = HashMap::new();
        if let Some(prev_list) = parsed.get("players").and_then(|v| v.as_array()) {
            for p in prev_list {
                if let Some(pid) = p.get("id").and_then(|v| v.as_str()) {
                    prev_by_id.insert(pid.to_string(), p.clone());
                }
            }
        }

        let mut merged = Vec::new();
        let mut base_ids = HashSet::new();
        if let Some(base_list) = default_state.get("players").and_then(|v| v.as_array()) {
            for base_p in base_list {
                let mut p = base_p.clone();
                if let Some(pid) = p.get("id").and_then(|v| v.as_str()).map(|s| s.to_string()) {
                    base_ids.insert(pid.clone());
                    if let Some(prev) = prev_by_id.get(&pid) {
                        for field in &[
                            "avatarUrl",
                            "bannerUrl",
                            "bannerColor",
                            "currentGoal",
                            "selfStats",
                            "peerRatings",
                            "highlights",
                        ] {
                            if let Some(val) = prev.get(field) {
                                let keep = match val {
                                    JsonValue::Str(s) => !s.is_empty(),
                                    JsonValue::Array(a) => !a.is_empty(),
                                    JsonValue::Object(_) => true,
                                    _ => false,
                                };
                                if keep {
                                    p.set(field, val.clone());
                                }
                            }
                        }
                    }
                }
                merged.push(p);
            }
        }

        if let Some(prev_list) = parsed.get("players").and_then(|v| v.as_array()) {
            for ep in prev_list {
                if let Some(pid) = ep.get("id").and_then(|v| v.as_str()) {
                    if !base_ids.contains(pid) {
                        merged.push(ep.clone());
                    }
                }
            }
        }

        parsed.set("players", JsonValue::Array(merged));
        if let Some(dt) = default_state.get("draftTeams") {
            parsed.set("draftTeams", dt.clone());
        }
        parsed.set("schemaVersion", JsonValue::Number(2.0));
        changed = true;
    }

    if let Some(players_mut) = parsed.get_mut("players").and_then(|v| v.as_array_mut()) {
        for p in players_mut.iter_mut() {
            for field in &["avatarUrl", "bannerUrl", "bannerColor"] {
                if p.get(field).and_then(|v| v.as_str()).is_none() {
                    p.set(field, JsonValue::Str(String::new()));
                    changed = true;
                }
            }
        }
    }

    if parsed
        .get("chatChannels")
        .and_then(|v| v.as_array())
        .map(|a| a.is_empty())
        .unwrap_or(true)
    {
        if let Some(ch) = default_state.get("chatChannels") {
            parsed.set("chatChannels", ch.clone());
            changed = true;
        }
    }
    if parsed
        .get("chatMessages")
        .and_then(|v| v.as_object())
        .is_none()
    {
        if let Some(cm) = default_state.get("chatMessages") {
            parsed.set("chatMessages", cm.clone());
            changed = true;
        }
    }

    if parsed.get("finance").and_then(|v| v.as_object()).is_none() {
        let mut fin = JsonValue::obj();
        fin.set("monthlyGoal", JsonValue::Number(1800.0));
        fin.set("currency", JsonValue::Str("USD".to_string()));
        fin.set("clients", JsonValue::Array(default_finance_clients()));
        parsed.set("finance", fin);
        changed = true;
    }

    if parsed.get("draftPlanner").and_then(|v| v.as_object()).is_none() {
        let mut dp = JsonValue::obj();
        dp.set(
            "customPrompt",
            JsonValue::Str(
                "Balance serve-receive and blocking across all 4 courts. Put at least 1 Setter and 1 Libero on each team.".to_string(),
            ),
        );
        dp.set("balanceMode", JsonValue::Str("balanced".to_string()));
        dp.set("lastPlanSummary", JsonValue::Str(String::new()));
        parsed.set("draftPlanner", dp);
        changed = true;
    }

    if parsed
        .get("analysisHistory")
        .and_then(|v| v.as_array())
        .is_none()
    {
        parsed.set("analysisHistory", JsonValue::Array(Vec::new()));
        changed = true;
    }

    (parsed, changed)
}

fn default_finance_clients() -> Vec<JsonValue> {
    let rows = [
        ("c-1", "Maya Chen", "Setter", "10-Pack", 65.0, 10, 4, true, "Setting footwork & jump sets"),
        ("c-2", "Devon Brooks", "OPP", "5-Pack", 70.0, 5, 2, true, "High elbow draw & line shots"),
        ("c-3", "Sora Patel", "Libero", "Monthly", 280.0, 8, 5, false, "Serve receive platform & digs"),
    ];
    let mut out = Vec::new();
    for (id, name, pos, pkg, rate, total, used, paid, note) in rows {
        let mut c = JsonValue::obj();
        c.set("id", JsonValue::Str(id.to_string()));
        c.set("name", JsonValue::Str(name.to_string()));
        c.set("position", JsonValue::Str(pos.to_string()));
        c.set("package", JsonValue::Str(pkg.to_string()));
        c.set("rate", JsonValue::Number(rate));
        c.set("sessionsTotal", JsonValue::Number(total as f64));
        c.set("sessionsUsed", JsonValue::Number(used as f64));
        c.set("paid", JsonValue::Bool(paid));
        c.set("notes", JsonValue::Str(note.to_string()));
        out.push(c);
    }
    out
}

impl AppStore {
    pub fn load(data_path: PathBuf, metrics: Arc<Metrics>, live: Arc<LiveHub>) -> Result<Self, String> {
        let raw_default = include_str!("../data/default_league.json");
        let parsed_default = JsonValue::parse(raw_default)?;
        let default_state = parsed_default
            .get("defaultState")
            .cloned()
            .ok_or_else(|| "Missing defaultState in default_league.json".to_string())?;

        let mut static_data = JsonValue::obj();
        if let Some(entries) = parsed_default.as_object() {
            for (k, v) in entries {
                if k != "defaultState" {
                    static_data.set(k, v.clone());
                }
            }
        }

        let coaching_lib = JsonValue::parse(include_str!("../data/coaching.json"))?;
        let haikyuu = HaikyuuIndex::from_embedded()?;
        let analysis = AnalysisEngine::from_embedded()?;

        let teams_meta = static_data
            .get("teams")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();

        let (state, should_save) = match fs::read_to_string(&data_path) {
            Ok(txt) => match JsonValue::parse(&txt) {
                Ok(parsed) => migrate_state(parsed, &default_state, &teams_meta),
                Err(_) => (default_state.clone(), true),
            },
            Err(_) => (default_state.clone(), true),
        };

        let last_saved_sig = file_sig(&data_path);
        let mut store = Self {
            state,
            static_data,
            default_state,
            coaching_lib,
            haikyuu,
            analysis,
            data_path,
            metrics,
            live,
            last_saved_sig,
        };
        if should_save {
            let _ = store.write_to_disk();
        }
        Ok(store)
    }

    fn write_to_disk(&mut self) -> Result<(), String> {
        if let Some(parent) = self.data_path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("Failed creating dir: {}", e))?;
        }
        let tmp = Path::new(&format!("{}.tmp", self.data_path.display())).to_path_buf();
        fs::write(&tmp, self.state.stringify_pretty())
            .map_err(|e| format!("Write error: {}", e))?;
        fs::rename(&tmp, &self.data_path).map_err(|e| format!("Rename error: {}", e))?;
        self.last_saved_sig = file_sig(&self.data_path);
        Ok(())
    }

    pub fn save(&mut self) -> Result<(), String> {
        self.write_to_disk()?;
        self.live.bump_state("api");
        Ok(())
    }

    pub fn reload_from_disk_if_changed(&mut self) -> bool {
        let cur_sig = file_sig(&self.data_path);
        if cur_sig.is_none() || cur_sig == self.last_saved_sig {
            return false;
        }
        let txt = match fs::read_to_string(&self.data_path) {
            Ok(t) => t,
            Err(_) => return false,
        };
        let parsed = match JsonValue::parse(&txt) {
            Ok(p) => p,
            Err(_) => return false,
        };
        let teams_meta = self
            .static_data
            .get("teams")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        let (migrated, _) = migrate_state(parsed, &self.default_state, &teams_meta);
        self.state = migrated;
        self.last_saved_sig = cur_sig;
        self.live.bump_state("disk");
        true
    }

    fn players(&self) -> &[JsonValue] {
        self.state
            .get("players")
            .and_then(|v| v.as_array())
            .map(|v| v.as_slice())
            .unwrap_or(&[])
    }

    fn theme(&self) -> &str {
        self.state
            .get("theme")
            .and_then(|v| v.as_str())
            .unwrap_or("light")
    }

    fn palette(&self) -> &str {
        self.state
            .get("palette")
            .and_then(|v| v.as_str())
            .unwrap_or("karasuno")
    }

    fn view_mode(&self) -> &str {
        self.state
            .get("viewMode")
            .and_then(|v| v.as_str())
            .unwrap_or("player")
    }

    fn get_player(&self, id: &str) -> &JsonValue {
        let list = self.players();
        list.iter()
            .find(|p| p.get("id").and_then(|v| v.as_str()) == Some(id))
            .unwrap_or(&list[0])
    }

    fn get_player_team(&self, player_id: &str) -> Option<&JsonValue> {
        let teams = self.state.get("draftTeams").and_then(|v| v.as_array())?;
        for t in teams {
            if let Some(ids) = t.get("playerIds").and_then(|v| v.as_array()) {
                if ids.iter().any(|x| x.as_str() == Some(player_id)) {
                    return Some(t);
                }
            }
        }
        None
    }

    fn can_see_peer_scores(&self, player_id: &str) -> bool {
        if self.view_mode() == "captain" {
            return true;
        }
        let active_id = self
            .state
            .get("activePlayerId")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        player_id == active_id
    }

    fn get_team_palette(&self, team_key: &str) -> (String, String) {
        let mode = if self.theme() == "dark" {
            "dark"
        } else {
            "light"
        };
        if let Some(teams) = self.static_data.get("teams").and_then(|v| v.as_array()) {
            let found = teams
                .iter()
                .find(|t| t.get("key").and_then(|v| v.as_str()) == Some(team_key))
                .or_else(|| teams.first());
            if let Some(t) = found {
                if let Some(p) = t.get(mode) {
                    let s = p
                        .get("stroke")
                        .and_then(|v| v.as_str())
                        .unwrap_or("#E56324")
                        .to_string();
                    let f = p
                        .get("fill")
                        .and_then(|v| v.as_str())
                        .unwrap_or("rgba(229, 99, 36, 0.16)")
                        .to_string();
                    return (s, f);
                }
            }
        }
        ("#E56324".to_string(), "rgba(229, 99, 36, 0.16)".to_string())
    }

    fn get_light_palette_accent(&self, palette_key: &str) -> (String, String) {
        let mode = if self.theme() == "dark" {
            "dark"
        } else {
            "light"
        };
        if let Some(pals) = self
            .static_data
            .get("lightPalettes")
            .and_then(|v| v.as_array())
        {
            let found = pals
                .iter()
                .find(|p| p.get("key").and_then(|v| v.as_str()) == Some(palette_key))
                .or_else(|| pals.first());
            if let Some(pal) = found {
                if let Some(m) = pal.get(mode) {
                    let s = m
                        .get("stroke")
                        .and_then(|v| v.as_str())
                        .unwrap_or("#E56324")
                        .to_string();
                    let f = m
                        .get("fill")
                        .and_then(|v| v.as_str())
                        .unwrap_or("rgba(229, 99, 36, 0.16)")
                        .to_string();
                    return (s, f);
                }
            }
        }
        ("#E56324".to_string(), "rgba(229, 99, 36, 0.16)".to_string())
    }

    fn assign_player_to_team(&mut self, player_id: &str, new_team_id: &str) {
        if let Some(teams) = self
            .state
            .get_mut("draftTeams")
            .and_then(|v| v.as_array_mut())
        {
            for team in teams.iter_mut() {
                let tid = team
                    .get("id")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                if let Some(ids) = team
                    .get_mut("playerIds")
                    .and_then(|v| v.as_array_mut())
                {
                    ids.retain(|x| x.as_str() != Some(player_id));
                    if !new_team_id.is_empty() && tid == new_team_id {
                        ids.push(JsonValue::Str(player_id.to_string()));
                    }
                }
            }
        }
    }

    fn get_entity_stats(&self, entity_id: &str) -> (String, String, JsonValue, JsonValue, String, String) {
        if entity_id.starts_with("hq-") {
            let hp = self.haikyuu.get_player(entity_id);
            let sid = hp
                .get("schoolId")
                .and_then(|v| v.as_str())
                .unwrap_or("karasuno");
            let sch = self.haikyuu.get_school(sid);
            let sch_name = sch.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let (_, _, _, stroke, fill) = self.haikyuu.get_school_palette(sid, self.theme());
            let name = hp.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let pos = hp.get("position").and_then(|v| v.as_str()).unwrap_or("");
            return (
                format!("{} ({} · {})", name, sch_name, pos),
                sid.to_string(),
                hp.get("physical").cloned().unwrap_or_else(JsonValue::obj),
                hp.get("technique").cloned().unwrap_or_else(JsonValue::obj),
                stroke,
                fill,
            );
        }

        let p = self.get_player(entity_id);
        let (peer_phys, peer_tech, _) = compute_peer_averages(p);
        let (phys, tech) = if self.view_mode() == "captain" {
            (peer_phys, peer_tech)
        } else {
            (
                p.get("selfStats")
                    .and_then(|s| s.get("physical"))
                    .cloned()
                    .unwrap_or_else(JsonValue::obj),
                p.get("selfStats")
                    .and_then(|s| s.get("technique"))
                    .cloned()
                    .unwrap_or_else(JsonValue::obj),
            )
        };
        let p_team = self.get_player_team(
            p.get("id").and_then(|v| v.as_str()).unwrap_or(""),
        );
        let t_key = p_team
            .and_then(|t| t.get("teamKey"))
            .and_then(|v| v.as_str())
            .unwrap_or("alpha")
            .to_string();
        let (stroke, fill) = self.get_team_palette(&t_key);
        let name = p.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let pos = p.get("position").and_then(|v| v.as_str()).unwrap_or("");
        (
            format!("{} ({})", name, pos),
            t_key,
            phys,
            tech,
            stroke,
            fill,
        )
    }

    pub fn metrics_json(&self) -> JsonValue {
        self.metrics
            .to_json(self.players().len(), self.haikyuu.players.len())
    }

    pub fn live_info_json(&self, dev_dir: Option<&PathBuf>) -> JsonValue {
        let mut o = JsonValue::obj();
        o.set(
            "serverId",
            JsonValue::Str(self.live.server_id().to_string()),
        );
        o.set("stateRev", JsonValue::Number(self.live.state_rev() as f64));
        o.set("assetRev", JsonValue::Number(self.live.asset_rev() as f64));
        o.set(
            "subscribers",
            JsonValue::Number(self.live.subscriber_count() as f64),
        );
        o.set("devMode", JsonValue::Bool(dev_dir.is_some()));
        o.set(
            "devDir",
            JsonValue::Str(
                dev_dir
                    .map(|p| p.display().to_string())
                    .unwrap_or_default(),
            ),
        );
        o.set(
            "dataPath",
            JsonValue::Str(self.data_path.display().to_string()),
        );
        o
    }

    pub fn ok_state_response(&self) -> JsonValue {
        let mut o = JsonValue::obj();
        o.set("ok", JsonValue::Bool(true));
        o.set("stateRev", JsonValue::Number(self.live.state_rev() as f64));
        o.set("state", self.state.clone());
        o.set("metrics", self.metrics_json());
        o
    }

    pub fn bootstrap_json(&self) -> JsonValue {
        let mut o = JsonValue::obj();
        o.set("state", self.state.clone());
        o.set("stateRev", JsonValue::Number(self.live.state_rev() as f64));
        o.set("live", self.live_info_json(None));
        o.set("staticData", self.static_data.clone());
        o.set(
            "haikyuuSchools",
            JsonValue::Array(self.haikyuu.schools.clone()),
        );
        o.set(
            "haikyuuTotalCount",
            JsonValue::Number(self.haikyuu.players.len() as f64),
        );
        o.set("coaching", self.coaching_lib.clone());
        o.set("metrics", self.metrics_json());
        o
    }

    // ---------- MUTATIONS ----------

    pub fn update_settings(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        if let Some(v) = req.get("theme").and_then(|x| x.as_str()) {
            if v == "light" || v == "dark" {
                self.state.set("theme", JsonValue::Str(v.to_string()));
            }
        }
        if let Some(v) = req.get("palette").and_then(|x| x.as_str()) {
            self.state.set("palette", JsonValue::Str(v.to_string()));
        }
        if let Some(v) = req.get("viewMode").and_then(|x| x.as_str()) {
            if v == "player" || v == "captain" {
                self.state.set("viewMode", JsonValue::Str(v.to_string()));
            }
        }
        if let Some(v) = req.get("activePlayerId").and_then(|x| x.as_str()) {
            self.state
                .set("activePlayerId", JsonValue::Str(v.to_string()));
        }
        if let Some(v) = req.get("selectedPlayerId").and_then(|x| x.as_str()) {
            self.state
                .set("selectedPlayerId", JsonValue::Str(v.to_string()));
        }
        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn reset_state(&mut self) -> Result<JsonValue, String> {
        self.state = self.default_state.clone();
        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn create_player(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let name = req
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if name.is_empty() {
            return Err("Player name is required".to_string());
        }
        let jersey = req.get("jersey").and_then(|v| v.as_i64()).unwrap_or(14);
        let pos = req
            .get("position")
            .and_then(|v| v.as_str())
            .unwrap_or("OH")
            .to_string();
        let height = req
            .get("height")
            .and_then(|v| v.as_str())
            .unwrap_or("5'10\"")
            .trim()
            .to_string();
        let goal = req
            .get("currentGoal")
            .and_then(|v| v.as_str())
            .unwrap_or("Keep growing every set.")
            .trim()
            .to_string();
        let team_id = req
            .get("teamId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        let new_id = format!("p-{}", now_millis());
        let initials: String = name
            .split_whitespace()
            .filter_map(|w| w.chars().next())
            .take(2)
            .collect();

        let mut phys = JsonValue::obj();
        for (k, v) in [
            ("power", 5.0),
            ("jumping", 5.0),
            ("stamina", 6.0),
            ("speed", 6.0),
            ("agility", 6.0),
            ("gameSense", 6.0),
        ] {
            phys.set(k, JsonValue::Number(v));
        }
        let mut tech = JsonValue::obj();
        for (k, v) in [
            ("serve", 5.0),
            ("reception", 5.0),
            ("dig", 6.0),
            ("setting", 5.0),
            ("spike", 5.0),
            ("block", 5.0),
        ] {
            tech.set(k, JsonValue::Number(v));
        }
        let mut self_stats = JsonValue::obj();
        self_stats.set("physical", phys);
        self_stats.set("technique", tech);

        let mut player = JsonValue::obj();
        player.set("id", JsonValue::Str(new_id.clone()));
        player.set("name", JsonValue::Str(name));
        player.set("jersey", JsonValue::Number(jersey as f64));
        player.set("position", JsonValue::Str(pos));
        player.set("height", JsonValue::Str(height));
        player.set("reach", JsonValue::Str("9'10\"".to_string()));
        player.set("currentGoal", JsonValue::Str(goal));
        player.set("avatarInitials", JsonValue::Str(initials));
        player.set("avatarUrl", JsonValue::Str(String::new()));
        player.set("bannerUrl", JsonValue::Str(String::new()));
        player.set("bannerColor", JsonValue::Str(String::new()));
        player.set("selfStats", self_stats);
        player.set("rubricAnswers", JsonValue::obj());
        player.set("peerRatings", JsonValue::Array(Vec::new()));
        player.set("highlights", JsonValue::Array(Vec::new()));

        if let Some(arr) = self
            .state
            .get_mut("players")
            .and_then(|v| v.as_array_mut())
        {
            arr.push(player);
        }
        if !team_id.is_empty() {
            self.assign_player_to_team(&new_id, &team_id);
        }
        self.state
            .set("activePlayerId", JsonValue::Str(new_id.clone()));
        self.state
            .set("selectedPlayerId", JsonValue::Str(new_id.clone()));
        self.save()?;

        let mut res = self.ok_state_response();
        res.set("createdId", JsonValue::Str(new_id));
        Ok(res)
    }

    pub fn update_player(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let player_id = req
            .get("playerId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        if player_id.is_empty() {
            return Err("Missing playerId".to_string());
        }

        if let Some(players_arr) = self
            .state
            .get_mut("players")
            .and_then(|v| v.as_array_mut())
        {
            let Some(player) = players_arr
                .iter_mut()
                .find(|p| p.get("id").and_then(|v| v.as_str()) == Some(player_id.as_str()))
            else {
                return Err("Player not found".to_string());
            };

            for field in &[
                "name",
                "position",
                "height",
                "reach",
                "currentGoal",
                "avatarUrl",
                "bannerUrl",
                "bannerColor",
            ] {
                if let Some(val) = req.get(field) {
                    if val.as_str().is_some() {
                        player.set(field, val.clone());
                    }
                }
            }
            if let Some(j) = req.get("jersey").and_then(|v| v.as_f64()) {
                player.set("jersey", JsonValue::Number(j));
            }
            if let Some(ss) = req.get("selfStats") {
                if ss.as_object().is_some() {
                    player.set("selfStats", ss.clone());
                }
            }
            if let Some(ra) = req.get("rubricAnswers") {
                if ra.as_object().is_some() {
                    player.set("rubricAnswers", ra.clone());
                }
            }
        }

        if let Some(tid) = req.get("teamId").and_then(|v| v.as_str()) {
            self.assign_player_to_team(&player_id, tid);
        }

        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn rate_player(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let target_id = req
            .get("targetId")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let mut rating = JsonValue::obj();
        rating.set(
            "raterName",
            req.get("raterName")
                .cloned()
                .unwrap_or_else(|| JsonValue::Str("Teammate".to_string())),
        );
        rating.set(
            "physical",
            req.get("physical").cloned().unwrap_or_else(JsonValue::obj),
        );
        rating.set(
            "technique",
            req.get("technique").cloned().unwrap_or_else(JsonValue::obj),
        );
        rating.set(
            "shoutouts",
            req.get("shoutouts")
                .cloned()
                .unwrap_or_else(|| JsonValue::Array(Vec::new())),
        );

        if let Some(arr) = self
            .state
            .get_mut("players")
            .and_then(|v| v.as_array_mut())
        {
            if let Some(p) = arr
                .iter_mut()
                .find(|x| x.get("id").and_then(|v| v.as_str()) == Some(target_id))
            {
                if p.get("peerRatings").and_then(|v| v.as_array()).is_none() {
                    p.set("peerRatings", JsonValue::Array(Vec::new()));
                }
                if let Some(pr) = p.get_mut("peerRatings").and_then(|v| v.as_array_mut()) {
                    pr.push(rating);
                }
            }
        }

        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn add_clip(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let target_id = req
            .get("targetId")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let clip = req
            .get("clip")
            .cloned()
            .ok_or_else(|| "Missing clip object".to_string())?;

        if let Some(arr) = self
            .state
            .get_mut("players")
            .and_then(|v| v.as_array_mut())
        {
            if let Some(p) = arr
                .iter_mut()
                .find(|x| x.get("id").and_then(|v| v.as_str()) == Some(target_id))
            {
                if p.get("highlights").and_then(|v| v.as_array()).is_none() {
                    p.set("highlights", JsonValue::Array(Vec::new()));
                }
                if let Some(hl) = p.get_mut("highlights").and_then(|v| v.as_array_mut()) {
                    hl.insert(0, clip);
                }
            }
        }

        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn toggle_check(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let check_id = req
            .get("checkId")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if check_id.is_empty() {
            return Err("Missing checkId".to_string());
        }
        if self
            .state
            .get("completedChecks")
            .and_then(|v| v.as_object())
            .is_none()
        {
            self.state.set("completedChecks", JsonValue::obj());
        }
        let currently = self
            .state
            .get("completedChecks")
            .and_then(|c| c.get(check_id))
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        if let Some(cc) = self.state.get_mut("completedChecks") {
            cc.set(check_id, JsonValue::Bool(!currently));
        }
        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn assign_draft(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let pid = req
            .get("playerId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let tid = req
            .get("teamId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        self.assign_player_to_team(&pid, &tid);
        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn autobalance_draft(&mut self) -> Result<JsonValue, String> {
        let players_snap = self.players().to_vec();
        if let Some(teams) = self
            .state
            .get_mut("draftTeams")
            .and_then(|v| v.as_array_mut())
        {
            auto_balance_draft(&players_snap, teams);
        }
        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn clear_draft(&mut self) -> Result<JsonValue, String> {
        if let Some(teams) = self
            .state
            .get_mut("draftTeams")
            .and_then(|v| v.as_array_mut())
        {
            for team in teams.iter_mut() {
                team.set("playerIds", JsonValue::Array(Vec::new()));
            }
        }
        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn chat_send(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let channel_id = req
            .get("channelId")
            .and_then(|v| v.as_str())
            .unwrap_or("ch-general")
            .to_string();
        let author_id = req
            .get("authorId")
            .and_then(|v| v.as_str())
            .unwrap_or("p-ren")
            .to_string();
        let text = req
            .get("text")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let clip = req.get("clip").cloned().unwrap_or(JsonValue::Null);
        let timestamp = req
            .get("timestamp")
            .and_then(|v| v.as_str())
            .unwrap_or("Just now")
            .to_string();

        let mut msg = JsonValue::obj();
        msg.set("id", JsonValue::Str(format!("m-{}", now_millis())));
        msg.set("authorId", JsonValue::Str(author_id));
        msg.set("timestamp", JsonValue::Str(timestamp));
        msg.set("text", JsonValue::Str(text));
        msg.set("clip", clip);
        msg.set("reactions", JsonValue::obj());

        if self
            .state
            .get("chatMessages")
            .and_then(|v| v.as_object())
            .is_none()
        {
            self.state.set("chatMessages", JsonValue::obj());
        }
        if let Some(cm) = self.state.get_mut("chatMessages") {
            if cm.get(&channel_id).and_then(|v| v.as_array()).is_none() {
                cm.set(&channel_id, JsonValue::Array(Vec::new()));
            }
            if let Some(arr) = cm.get_mut(&channel_id).and_then(|v| v.as_array_mut()) {
                arr.push(msg);
            }
        }

        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn chat_react(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let channel_id = req
            .get("channelId")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let msg_id = req.get("msgId").and_then(|v| v.as_str()).unwrap_or("");
        let player_id = req
            .get("playerId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let label = req.get("label").and_then(|v| v.as_str()).unwrap_or("");

        if let Some(arr) = self
            .state
            .get_mut("chatMessages")
            .and_then(|cm| cm.get_mut(channel_id))
            .and_then(|v| v.as_array_mut())
        {
            if let Some(m) = arr
                .iter_mut()
                .find(|x| x.get("id").and_then(|v| v.as_str()) == Some(msg_id))
            {
                if m.get("reactions").and_then(|v| v.as_object()).is_none() {
                    m.set("reactions", JsonValue::obj());
                }
                if let Some(reac) = m.get_mut("reactions") {
                    if reac.get(label).and_then(|v| v.as_array()).is_none() {
                        reac.set(label, JsonValue::Array(Vec::new()));
                    }
                    if let Some(users) = reac.get_mut(label).and_then(|v| v.as_array_mut()) {
                        if let Some(pos) = users
                            .iter()
                            .position(|u| u.as_str() == Some(player_id.as_str()))
                        {
                            users.remove(pos);
                        } else {
                            users.push(JsonValue::Str(player_id));
                        }
                    }
                }
            }
        }

        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn chat_delete(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let channel_id = req
            .get("channelId")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let msg_id = req.get("msgId").and_then(|v| v.as_str()).unwrap_or("");

        if let Some(arr) = self
            .state
            .get_mut("chatMessages")
            .and_then(|cm| cm.get_mut(channel_id))
            .and_then(|v| v.as_array_mut())
        {
            arr.retain(|m| m.get("id").and_then(|v| v.as_str()) != Some(msg_id));
        }

        self.save()?;
        Ok(self.ok_state_response())
    }

    pub fn chat_dm(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let a = req
            .get("playerAId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let b = req
            .get("playerBId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        let existing_id = self
            .state
            .get("chatChannels")
            .and_then(|v| v.as_array())
            .and_then(|list| {
                list.iter().find(|ch| {
                    ch.get("category").and_then(|v| v.as_str()) == Some("dm")
                        && ch
                            .get("participants")
                            .and_then(|v| v.as_array())
                            .map(|parts| {
                                parts.iter().any(|x| x.as_str() == Some(a.as_str()))
                                    && parts.iter().any(|x| x.as_str() == Some(b.as_str()))
                            })
                            .unwrap_or(false)
                })
            })
            .and_then(|ch| ch.get("id").and_then(|v| v.as_str()))
            .map(|s| s.to_string());

        let channel_id = if let Some(eid) = existing_id {
            eid
        } else {
            let mut pair = [a, b];
            pair.sort();
            let new_id = format!("dm-{}--{}", pair[0], pair[1]);
            let mut ch = JsonValue::obj();
            ch.set("id", JsonValue::Str(new_id.clone()));
            ch.set("category", JsonValue::Str("dm".to_string()));
            ch.set(
                "participants",
                JsonValue::Array(vec![
                    JsonValue::Str(pair[0].clone()),
                    JsonValue::Str(pair[1].clone()),
                ]),
            );
            ch.set("topic", JsonValue::Str("Direct Message".to_string()));

            if self
                .state
                .get("chatChannels")
                .and_then(|v| v.as_array())
                .is_none()
            {
                self.state.set("chatChannels", JsonValue::Array(Vec::new()));
            }
            if let Some(arr) = self
                .state
                .get_mut("chatChannels")
                .and_then(|v| v.as_array_mut())
            {
                arr.push(ch);
            }
            if let Some(cm) = self.state.get_mut("chatMessages") {
                if cm.get(&new_id).is_none() {
                    cm.set(&new_id, JsonValue::Array(Vec::new()));
                }
            }
            self.save()?;
            new_id
        };

        let mut res = self.ok_state_response();
        res.set("channelId", JsonValue::Str(channel_id));
        Ok(res)
    }

    // ---------- COMPUTE & SVG RENDERING ----------

    pub fn compute_roster(&self, req: &JsonValue) -> JsonValue {
        let filter_team = req
            .get("filterTeam")
            .and_then(|v| v.as_str())
            .unwrap_or("ALL");
        let filter_pos = req
            .get("filterPos")
            .and_then(|v| v.as_str())
            .unwrap_or("ALL");
        let search_q = req
            .get("search")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_lowercase();
        let show_team_overlay = req
            .get("showTeamOverlay")
            .and_then(|v| v.as_bool())
            .unwrap_or(true);
        let show_hq_overlay = req
            .get("showHaikyuuOverlay")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let show_focus_highlights = req
            .get("showFocusHighlights")
            .and_then(|v| v.as_bool())
            .unwrap_or(true);

        let selected_id = req
            .get("selectedPlayerId")
            .and_then(|v| v.as_str())
            .unwrap_or_else(|| {
                self.state
                    .get("selectedPlayerId")
                    .and_then(|v| v.as_str())
                    .unwrap_or("p-ren")
            });
        let selected = self.get_player(selected_id);
        let sel_id = selected.get("id").and_then(|v| v.as_str()).unwrap_or("p-ren");
        let active_id = self
            .state
            .get("activePlayerId")
            .and_then(|v| v.as_str())
            .unwrap_or("p-ren");
        let is_own = sel_id == active_id;
        let show_peer = self.can_see_peer_scores(sel_id);

        let (peer_phys, peer_tech, peer_count) = compute_peer_averages(selected);
        let growth_plan = compute_growth_plan(selected, &self.coaching_lib, &self.static_data);

        let growth_keys: Vec<String> = if show_peer && show_focus_highlights {
            growth_plan
                .get("growthZones")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|z| {
                            z.get("axis")
                                .and_then(|ax| ax.get("key"))
                                .and_then(|k| k.as_str())
                                .map(|s| s.to_string())
                        })
                        .collect()
                })
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        let self_phys = selected
            .get("selfStats")
            .and_then(|s| s.get("physical"))
            .cloned()
            .unwrap_or_else(JsonValue::obj);
        let self_tech = selected
            .get("selfStats")
            .and_then(|s| s.get("technique"))
            .cloned()
            .unwrap_or_else(JsonValue::obj);

        let (display_phys, display_tech, primary_label) = if self.view_mode() == "captain" {
            (
                peer_phys.clone(),
                peer_tech.clone(),
                "Teammate Average".to_string(),
            )
        } else {
            (self_phys.clone(), self_tech.clone(), "Self-Assessment".to_string())
        };

        let haikyuu_match = if show_peer {
            find_closest_haikyuu_match(&peer_phys, &peer_tech, &self.haikyuu)
        } else {
            find_closest_haikyuu_match(&self_phys, &self_tech, &self.haikyuu)
        };

        let (primary_stroke, primary_fill) = self.get_light_palette_accent(self.palette());
        let mut sec_phys: Option<JsonValue> = None;
        let mut sec_tech: Option<JsonValue> = None;
        let mut sec_label = String::new();
        let (mut sec_stroke, mut sec_fill) = self.get_team_palette("charlie");

        if show_hq_overlay {
            if let Some(ch) = haikyuu_match.get("character") {
                sec_phys = ch.get("physical").cloned();
                sec_tech = ch.get("technique").cloned();
                sec_label = ch
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                let sid = ch
                    .get("schoolId")
                    .and_then(|v| v.as_str())
                    .unwrap_or("aobajohsai");
                let (_, _, _, s, f) = self.haikyuu.get_school_palette(sid, self.theme());
                sec_stroke = s;
                sec_fill = f;
            }
        } else if show_team_overlay && show_peer {
            if self.view_mode() == "captain" {
                sec_phys = Some(self_phys.clone());
                sec_tech = Some(self_tech.clone());
                sec_label = "Self-Assessment".to_string();
                let (s, f) = self.get_team_palette("bravo");
                sec_stroke = s;
                sec_fill = f;
            } else {
                sec_phys = Some(peer_phys.clone());
                sec_tech = Some(peer_tech.clone());
                sec_label = format!("Teammate Average ({} reviews)", peer_count);
                let (s, f) = self.get_team_palette("charlie");
                sec_stroke = s;
                sec_fill = f;
            }
        }

        let phys_svg = render_hexagon_svg(&HexOptions {
            axes: &PHYSICAL_AXES,
            primary_stats: &display_phys,
            primary_color: &primary_stroke,
            primary_fill: &primary_fill,
            secondary_stats: sec_phys.as_ref(),
            secondary_color: &sec_stroke,
            secondary_fill: &sec_fill,
            growth_keys: &growth_keys,
            compact: false,
        });

        let tech_svg = render_hexagon_svg(&HexOptions {
            axes: &TECHNIQUE_AXES,
            primary_stats: &display_tech,
            primary_color: &primary_stroke,
            primary_fill: &primary_fill,
            secondary_stats: sec_tech.as_ref(),
            secondary_color: &sec_stroke,
            secondary_fill: &sec_fill,
            growth_keys: &growth_keys,
            compact: false,
        });

        let phys_total = sum_stats(&display_phys);
        let tech_total = sum_stats(&display_tech);
        let combined_total = round1(phys_total + tech_total);
        let sel_pos = selected
            .get("position")
            .and_then(|v| v.as_str())
            .unwrap_or("OH");
        let role_fit = compute_weighted_score(&display_phys, &display_tech, sel_pos);
        let (p_letter, p_label) = get_encouraging_rank(phys_total);
        let (t_letter, t_label) = get_encouraging_rank(tech_total);

        let shoutouts: Vec<JsonValue> = get_shoutout_counts(selected)
            .into_iter()
            .map(|(tag, count)| {
                let mut o = JsonValue::obj();
                o.set("tag", JsonValue::Str(tag));
                o.set("count", JsonValue::Number(count as f64));
                o
            })
            .collect();

        // Filter & group directory
        let filtered: Vec<&JsonValue> = self
            .players()
            .iter()
            .filter(|p| {
                let pos = p.get("position").and_then(|v| v.as_str()).unwrap_or("");
                let pid = p.get("id").and_then(|v| v.as_str()).unwrap_or("");
                let p_team_key = self
                    .get_player_team(pid)
                    .and_then(|t| t.get("teamKey"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                let pos_ok = filter_pos == "ALL" || pos == filter_pos;
                let team_ok = filter_team == "ALL" || p_team_key == filter_team;
                if !pos_ok || !team_ok {
                    return false;
                }
                if search_q.is_empty() {
                    return true;
                }
                let name = p
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_lowercase();
                let jersey = p
                    .get("jersey")
                    .and_then(|v| v.as_i64())
                    .map(|j| j.to_string())
                    .unwrap_or_default();
                name.contains(&search_q)
                    || jersey.contains(&search_q)
                    || pos.to_lowercase().contains(&search_q)
            })
            .collect();

        let make_row = |p: &JsonValue| -> JsonValue {
            let pid = p.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let (pp, pt, _) = compute_peer_averages(p);
            let total = if self.view_mode() == "captain" {
                sum_stats(&pp) + sum_stats(&pt)
            } else {
                let sp = p
                    .get("selfStats")
                    .and_then(|s| s.get("physical"))
                    .cloned()
                    .unwrap_or_else(JsonValue::obj);
                let st = p
                    .get("selfStats")
                    .and_then(|s| s.get("technique"))
                    .cloned()
                    .unwrap_or_else(JsonValue::obj);
                sum_stats(&sp) + sum_stats(&st)
            };
            let mut row = JsonValue::obj();
            row.set("id", JsonValue::Str(pid.to_string()));
            row.set("name", p.get("name").cloned().unwrap_or(JsonValue::Null));
            row.set("jersey", p.get("jersey").cloned().unwrap_or(JsonValue::Null));
            row.set(
                "position",
                p.get("position").cloned().unwrap_or(JsonValue::Null),
            );
            row.set(
                "avatarUrl",
                p.get("avatarUrl").cloned().unwrap_or(JsonValue::Null),
            );
            row.set("isSelected", JsonValue::Bool(pid == sel_id));
            row.set("isMe", JsonValue::Bool(pid == active_id));
            row.set(
                "scoreTag",
                JsonValue::Str(format!("{}/120", crate::hexagon::format_score(total))),
            );
            row
        };

        let mut groups = Vec::new();
        if let Some(teams_meta) = self.static_data.get("teams").and_then(|v| v.as_array()) {
            for t in teams_meta {
                let tk = t.get("key").and_then(|v| v.as_str()).unwrap_or("");
                let tname = t.get("name").and_then(|v| v.as_str()).unwrap_or("");
                let members: Vec<JsonValue> = filtered
                    .iter()
                    .filter(|p| {
                        let pid = p.get("id").and_then(|v| v.as_str()).unwrap_or("");
                        self.get_player_team(pid)
                            .and_then(|pt| pt.get("teamKey"))
                            .and_then(|v| v.as_str())
                            == Some(tk)
                    })
                    .map(|p| make_row(p))
                    .collect();
                if !members.is_empty() {
                    let mut g = JsonValue::obj();
                    g.set("title", JsonValue::Str(tname.to_string()));
                    g.set("count", JsonValue::Number(members.len() as f64));
                    g.set("members", JsonValue::Array(members));
                    groups.push(g);
                }
            }
        }
        let free: Vec<JsonValue> = filtered
            .iter()
            .filter(|p| {
                let pid = p.get("id").and_then(|v| v.as_str()).unwrap_or("");
                self.get_player_team(pid).is_none()
            })
            .map(|p| make_row(p))
            .collect();
        if !free.is_empty() {
            let mut g = JsonValue::obj();
            g.set("title", JsonValue::Str("FREE AGENTS".to_string()));
            g.set("count", JsonValue::Number(free.len() as f64));
            g.set("members", JsonValue::Array(free));
            groups.push(g);
        }

        let sel_team = self.get_player_team(sel_id);
        let sel_team_key = sel_team
            .and_then(|t| t.get("teamKey"))
            .and_then(|v| v.as_str());
        let banner_fallback = if let Some(tk) = sel_team_key {
            self.get_team_palette(tk).0
        } else {
            primary_stroke.clone()
        };

        let mut phys_rank = JsonValue::obj();
        phys_rank.set("letter", JsonValue::Str(p_letter.to_string()));
        phys_rank.set("label", JsonValue::Str(p_label.to_string()));
        let mut tech_rank = JsonValue::obj();
        tech_rank.set("letter", JsonValue::Str(t_letter.to_string()));
        tech_rank.set("label", JsonValue::Str(t_label.to_string()));

        let mut res = JsonValue::obj();
        res.set("filteredCount", JsonValue::Number(filtered.len() as f64));
        res.set("groups", JsonValue::Array(groups));
        res.set("selected", selected.clone());
        res.set("isOwnProfile", JsonValue::Bool(is_own));
        res.set("showPeer", JsonValue::Bool(show_peer));
        res.set("peerCount", JsonValue::Number(peer_count as f64));
        res.set(
            "selectedTeam",
            sel_team.cloned().unwrap_or(JsonValue::Null),
        );
        res.set("bannerFallback", JsonValue::Str(banner_fallback));
        res.set("primaryLabel", JsonValue::Str(primary_label));
        res.set("primaryColor", JsonValue::Str(primary_stroke));
        res.set("hasSecondary", JsonValue::Bool(sec_phys.is_some()));
        res.set("secondaryLabel", JsonValue::Str(sec_label));
        res.set("secondaryColor", JsonValue::Str(sec_stroke));
        res.set("hasGrowthHighlights", JsonValue::Bool(!growth_keys.is_empty()));
        res.set("physTotal", JsonValue::Number(phys_total));
        res.set("techTotal", JsonValue::Number(tech_total));
        res.set("combinedTotal", JsonValue::Number(combined_total));
        res.set("roleFit", JsonValue::Number(role_fit));
        res.set("physRank", phys_rank);
        res.set("techRank", tech_rank);
        res.set("haikyuuMatch", haikyuu_match);
        res.set("shoutouts", JsonValue::Array(shoutouts));
        res.set("growthPlan", growth_plan);
        res.set("physSvg", JsonValue::Str(phys_svg));
        res.set("techSvg", JsonValue::Str(tech_svg));
        res.set("metrics", self.metrics_json());
        res
    }

    pub fn compute_haikyuu(&self, req: &JsonValue) -> JsonValue {
        let school_filter = req
            .get("schoolFilter")
            .and_then(|v| v.as_str())
            .unwrap_or("karasuno");
        let pos_filter = req
            .get("posFilter")
            .and_then(|v| v.as_str())
            .unwrap_or("ALL");
        let search = req
            .get("search")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let req_sel_id = req
            .get("selectedHqPlayerId")
            .and_then(|v| v.as_str())
            .unwrap_or("hq-hinata");
        let compare_enabled = req
            .get("compareEnabled")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let mut compare_target_id = req
            .get("compareTargetId")
            .and_then(|v| v.as_str())
            .unwrap_or("hq-hoshiumi")
            .to_string();

        let filtered = self
            .haikyuu
            .filter_players(school_filter, pos_filter, search);
        let mut selected = self.haikyuu.get_player(req_sel_id);
        let sel_id = selected.get("id").and_then(|v| v.as_str()).unwrap_or("");
        if !filtered.is_empty()
            && !filtered
                .iter()
                .any(|p| p.get("id").and_then(|v| v.as_str()) == Some(sel_id))
        {
            selected = filtered[0];
        }
        let final_sel_id = selected.get("id").and_then(|v| v.as_str()).unwrap_or("hq-hinata");
        if compare_target_id == final_sel_id {
            compare_target_id = if final_sel_id == "hq-hinata" {
                "hq-hoshiumi".to_string()
            } else {
                "hq-hinata".to_string()
            };
        }

        let school_id = selected
            .get("schoolId")
            .and_then(|v| v.as_str())
            .unwrap_or("karasuno");
        let school = self.haikyuu.get_school(school_id);
        let (bg, border, ink, stroke, fill) =
            self.haikyuu.get_school_palette(school_id, self.theme());
        let (school_roster_len, school_avg) = self.haikyuu.school_roster_stats(school_id);

        let sel_phys = selected
            .get("physical")
            .cloned()
            .unwrap_or_else(JsonValue::obj);
        let sel_tech = selected
            .get("technique")
            .cloned()
            .unwrap_or_else(JsonValue::obj);
        let phys_total = sum_stats(&sel_phys);
        let tech_total = sum_stats(&sel_tech);
        let combined_total = round1(phys_total + tech_total);
        let pos = selected
            .get("position")
            .and_then(|v| v.as_str())
            .unwrap_or("OH");
        let role_fit = compute_weighted_score(&sel_phys, &sel_tech, pos);
        let (p_letter, p_label) = get_encouraging_rank(phys_total);
        let (t_letter, t_label) = get_encouraging_rank(tech_total);

        let (cmp_phys, cmp_tech, cmp_stroke, cmp_fill, cmp_label) = if compare_enabled {
            let (lbl, _, c_phys, c_tech, c_stroke, c_fill) =
                self.get_entity_stats(&compare_target_id);
            let same_school = compare_target_id.starts_with("hq-")
                && self
                    .haikyuu
                    .get_player(&compare_target_id)
                    .get("schoolId")
                    .and_then(|v| v.as_str())
                    == Some(school_id);
            if same_school || !compare_target_id.starts_with("hq-") {
                let (bs, bf) = self.get_team_palette("bravo");
                (Some(c_phys), Some(c_tech), bs, bf, lbl)
            } else {
                (Some(c_phys), Some(c_tech), c_stroke, c_fill, lbl)
            }
        } else {
            (
                None,
                None,
                "#2563EB".to_string(),
                "rgba(37,99,235,0.15)".to_string(),
                String::new(),
            )
        };

        let phys_svg = render_hexagon_svg(&HexOptions {
            axes: &PHYSICAL_AXES,
            primary_stats: &sel_phys,
            primary_color: &stroke,
            primary_fill: &fill,
            secondary_stats: cmp_phys.as_ref(),
            secondary_color: &cmp_stroke,
            secondary_fill: &cmp_fill,
            growth_keys: &[],
            compact: false,
        });
        let tech_svg = render_hexagon_svg(&HexOptions {
            axes: &TECHNIQUE_AXES,
            primary_stats: &sel_tech,
            primary_color: &stroke,
            primary_fill: &fill,
            secondary_stats: cmp_tech.as_ref(),
            secondary_color: &cmp_stroke,
            secondary_fill: &cmp_fill,
            growth_keys: &[],
            compact: false,
        });

        // Build grouped sidebar list & school dropdown counts
        let mut school_options = Vec::new();
        let mut groups = Vec::new();
        for sch in &self.haikyuu.schools {
            let sid = sch.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let sname = sch.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let (total_in_school, _) = self.haikyuu.school_roster_stats(sid);
            let (_, _, s_ink, s_stroke, _) = self.haikyuu.get_school_palette(sid, self.theme());
            let (s_bg, s_border, _, _, _) = self.haikyuu.get_school_palette(sid, self.theme());

            let mut opt = JsonValue::obj();
            opt.set("id", JsonValue::Str(sid.to_string()));
            opt.set("name", JsonValue::Str(sname.to_string()));
            opt.set("count", JsonValue::Number(total_in_school as f64));
            opt.set("ink", JsonValue::Str(s_ink.clone()));
            school_options.push(opt);

            let members: Vec<JsonValue> = filtered
                .iter()
                .filter(|p| p.get("schoolId").and_then(|v| v.as_str()) == Some(sid))
                .map(|p| {
                    let pid = p.get("id").and_then(|v| v.as_str()).unwrap_or("");
                    let tot = sum_stats(p.get("physical").unwrap_or(&JsonValue::Null))
                        + sum_stats(p.get("technique").unwrap_or(&JsonValue::Null));
                    let mut m = JsonValue::obj();
                    m.set("id", JsonValue::Str(pid.to_string()));
                    m.set("name", p.get("name").cloned().unwrap_or(JsonValue::Null));
                    m.set("jersey", p.get("jersey").cloned().unwrap_or(JsonValue::Null));
                    m.set(
                        "position",
                        p.get("position").cloned().unwrap_or(JsonValue::Null),
                    );
                    m.set("year", p.get("year").cloned().unwrap_or(JsonValue::Null));
                    m.set("total", JsonValue::Number(tot));
                    m.set("isSelected", JsonValue::Bool(pid == final_sel_id));
                    m
                })
                .collect();

            if !members.is_empty() {
                let mut g = JsonValue::obj();
                g.set("id", JsonValue::Str(sid.to_string()));
                g.set("title", JsonValue::Str(sname.to_string()));
                g.set("count", JsonValue::Number(members.len() as f64));
                g.set("bg", JsonValue::Str(s_bg));
                g.set("border", JsonValue::Str(s_border));
                g.set("ink", JsonValue::Str(s_ink));
                g.set("stroke", JsonValue::Str(s_stroke));
                g.set("members", JsonValue::Array(members));
                groups.push(g);
            }
        }

        // Compare options list (lightweight for select dropdown)
        let mut hq_compare_groups = Vec::new();
        for sch in &self.haikyuu.schools {
            let sid = sch.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let sname = sch.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let items: Vec<JsonValue> = self
                .haikyuu
                .players
                .iter()
                .filter(|p| p.get("schoolId").and_then(|v| v.as_str()) == Some(sid))
                .map(|p| {
                    let mut x = JsonValue::obj();
                    x.set("id", p.get("id").cloned().unwrap_or(JsonValue::Null));
                    x.set("name", p.get("name").cloned().unwrap_or(JsonValue::Null));
                    x.set("jersey", p.get("jersey").cloned().unwrap_or(JsonValue::Null));
                    x.set(
                        "position",
                        p.get("position").cloned().unwrap_or(JsonValue::Null),
                    );
                    x
                })
                .collect();
            let mut grp = JsonValue::obj();
            grp.set("schoolName", JsonValue::Str(sname.to_string()));
            grp.set("players", JsonValue::Array(items));
            hq_compare_groups.push(grp);
        }

        let mut colors_obj = JsonValue::obj();
        colors_obj.set("bg", JsonValue::Str(bg));
        colors_obj.set("border", JsonValue::Str(border));
        colors_obj.set("ink", JsonValue::Str(ink));
        colors_obj.set("stroke", JsonValue::Str(stroke));
        colors_obj.set("fill", JsonValue::Str(fill));

        let mut phys_rank = JsonValue::obj();
        phys_rank.set("letter", JsonValue::Str(p_letter.to_string()));
        phys_rank.set("label", JsonValue::Str(p_label.to_string()));
        let mut tech_rank = JsonValue::obj();
        tech_rank.set("letter", JsonValue::Str(t_letter.to_string()));
        tech_rank.set("label", JsonValue::Str(t_label.to_string()));

        let mut res = JsonValue::obj();
        res.set("filteredCount", JsonValue::Number(filtered.len() as f64));
        res.set(
            "totalCount",
            JsonValue::Number(self.haikyuu.players.len() as f64),
        );
        res.set("selectedHqPlayerId", JsonValue::Str(final_sel_id.to_string()));
        res.set("compareTargetId", JsonValue::Str(compare_target_id));
        res.set("selected", selected.clone());
        res.set("school", school.clone());
        res.set("schoolColors", colors_obj);
        res.set("schoolAvg", JsonValue::Number(school_avg));
        res.set(
            "schoolRosterLen",
            JsonValue::Number(school_roster_len as f64),
        );
        res.set("schoolOptions", JsonValue::Array(school_options));
        res.set("groups", JsonValue::Array(groups));
        res.set("hqCompareGroups", JsonValue::Array(hq_compare_groups));
        res.set("hasCompare", JsonValue::Bool(cmp_phys.is_some()));
        res.set("compareLabel", JsonValue::Str(cmp_label));
        res.set("compareStroke", JsonValue::Str(cmp_stroke));
        res.set("physTotal", JsonValue::Number(phys_total));
        res.set("techTotal", JsonValue::Number(tech_total));
        res.set("combinedTotal", JsonValue::Number(combined_total));
        res.set("roleFit", JsonValue::Number(role_fit));
        res.set("physRank", phys_rank);
        res.set("techRank", tech_rank);
        res.set("physSvg", JsonValue::Str(phys_svg));
        res.set("techSvg", JsonValue::Str(tech_svg));
        res.set("metrics", self.metrics_json());
        res
    }

    pub fn compute_draft(&self, req: &JsonValue) -> JsonValue {
        let filter_pos = req
            .get("filterPos")
            .and_then(|v| v.as_str())
            .unwrap_or("ALL");
        let sort_by = req
            .get("sortBy")
            .and_then(|v| v.as_str())
            .unwrap_or("weighted");
        let h2h_left = req
            .get("h2hLeftId")
            .and_then(|v| v.as_str())
            .unwrap_or("p-ren");
        let h2h_right = req
            .get("h2hRightId")
            .and_then(|v| v.as_str())
            .unwrap_or("hq-oikawa");

        let mut rows: Vec<(f64, JsonValue)> = Vec::new();
        for p in self.players() {
            let pos = p.get("position").and_then(|v| v.as_str()).unwrap_or("OH");
            if filter_pos != "ALL" && pos != filter_pos {
                continue;
            }
            let pid = p.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let (peer_phys, peer_tech, _) = compute_peer_averages(p);
            let phys_total = sum_stats(&peer_phys);
            let tech_total = sum_stats(&peer_tech);
            let peer_total = round1(phys_total + tech_total);
            let self_phys = p
                .get("selfStats")
                .and_then(|s| s.get("physical"))
                .cloned()
                .unwrap_or_else(JsonValue::obj);
            let self_tech = p
                .get("selfStats")
                .and_then(|s| s.get("technique"))
                .cloned()
                .unwrap_or_else(JsonValue::obj);
            let self_total = sum_stats(&self_phys) + sum_stats(&self_tech);
            let sleeper_delta = round1(peer_total - self_total);
            let weighted = compute_weighted_score(&peer_phys, &peer_tech, pos);
            let team_id = self
                .get_player_team(pid)
                .and_then(|t| t.get("id"))
                .and_then(|v| v.as_str())
                .unwrap_or("");

            let sort_key = match sort_by {
                "peerTotal" => peer_total,
                "physical" => phys_total,
                "technique" => tech_total,
                "sleeper" => sleeper_delta,
                _ => weighted,
            };

            let mut row = JsonValue::obj();
            row.set("id", JsonValue::Str(pid.to_string()));
            row.set("name", p.get("name").cloned().unwrap_or(JsonValue::Null));
            row.set("jersey", p.get("jersey").cloned().unwrap_or(JsonValue::Null));
            row.set("position", JsonValue::Str(pos.to_string()));
            row.set("weighted", JsonValue::Number(weighted));
            row.set("physTotal", JsonValue::Number(phys_total));
            row.set("techTotal", JsonValue::Number(tech_total));
            row.set("peerTotal", JsonValue::Number(peer_total));
            row.set("sleeperDelta", JsonValue::Number(sleeper_delta));
            row.set("teamId", JsonValue::Str(team_id.to_string()));
            rows.push((sort_key, row));
        }

        rows.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
        let pool_rows: Vec<JsonValue> = rows.into_iter().map(|r| r.1).collect();

        let mut teams_out = Vec::new();
        if let Some(teams) = self.state.get("draftTeams").and_then(|v| v.as_array()) {
            for team in teams {
                let (members, agg_phys, agg_tech, has_setter, has_def) =
                    compute_team_aggregates(team, self.players());
                let avg_combined = round1(sum_stats(&agg_phys) + sum_stats(&agg_tech));
                let gap_note = if members.is_empty() {
                    "Assign players to preview team balance."
                } else if !has_setter {
                    "Needs a primary Setter (S)."
                } else if !has_def {
                    "Consider adding serve-receive / Libero coverage."
                } else {
                    "Balanced core with Setter and defense coverage."
                };

                let t_key = team
                    .get("teamKey")
                    .and_then(|v| v.as_str())
                    .unwrap_or("alpha");
                let (t_stroke, t_fill) = self.get_team_palette(t_key);
                let phys_svg = render_hexagon_svg(&HexOptions {
                    axes: &PHYSICAL_AXES,
                    primary_stats: &agg_phys,
                    primary_color: &t_stroke,
                    primary_fill: &t_fill,
                    secondary_stats: None,
                    secondary_color: &t_stroke,
                    secondary_fill: &t_fill,
                    growth_keys: &[],
                    compact: true,
                });
                let tech_svg = render_hexagon_svg(&HexOptions {
                    axes: &TECHNIQUE_AXES,
                    primary_stats: &agg_tech,
                    primary_color: &t_stroke,
                    primary_fill: &t_fill,
                    secondary_stats: None,
                    secondary_color: &t_stroke,
                    secondary_fill: &t_fill,
                    growth_keys: &[],
                    compact: true,
                });

                let member_summaries: Vec<JsonValue> = members
                    .into_iter()
                    .map(|m| {
                        let mut o = JsonValue::obj();
                        o.set("id", m.get("id").cloned().unwrap_or(JsonValue::Null));
                        o.set("name", m.get("name").cloned().unwrap_or(JsonValue::Null));
                        o.set("jersey", m.get("jersey").cloned().unwrap_or(JsonValue::Null));
                        o.set(
                            "position",
                            m.get("position").cloned().unwrap_or(JsonValue::Null),
                        );
                        o
                    })
                    .collect();

                let mut to = JsonValue::obj();
                to.set("id", team.get("id").cloned().unwrap_or(JsonValue::Null));
                to.set("teamKey", JsonValue::Str(t_key.to_string()));
                to.set("name", team.get("name").cloned().unwrap_or(JsonValue::Null));
                to.set(
                    "record",
                    team.get("record").cloned().unwrap_or(JsonValue::Null),
                );
                to.set("memberCount", JsonValue::Number(member_summaries.len() as f64));
                to.set("members", JsonValue::Array(member_summaries));
                to.set("avgCombined", JsonValue::Number(avg_combined));
                to.set("gapNote", JsonValue::Str(gap_note.to_string()));
                to.set("physSvg", JsonValue::Str(phys_svg));
                to.set("techSvg", JsonValue::Str(tech_svg));
                teams_out.push(to);
            }
        }

        // H2H Comparison
        let (l_lbl, l_key, l_phys, l_tech, l_stroke, l_fill) = self.get_entity_stats(h2h_left);
        let (r_lbl, r_key, r_phys, r_tech, mut r_stroke, mut r_fill) =
            self.get_entity_stats(h2h_right);
        if l_key == r_key {
            let fallback_key = if l_key == "bravo" { "charlie" } else { "bravo" };
            let (fs, ff) = self.get_team_palette(fallback_key);
            r_stroke = fs;
            r_fill = ff;
        }
        let h2h_phys_svg = render_hexagon_svg(&HexOptions {
            axes: &PHYSICAL_AXES,
            primary_stats: &l_phys,
            primary_color: &l_stroke,
            primary_fill: &l_fill,
            secondary_stats: Some(&r_phys),
            secondary_color: &r_stroke,
            secondary_fill: &r_fill,
            growth_keys: &[],
            compact: false,
        });
        let h2h_tech_svg = render_hexagon_svg(&HexOptions {
            axes: &TECHNIQUE_AXES,
            primary_stats: &l_tech,
            primary_color: &l_stroke,
            primary_fill: &l_fill,
            secondary_stats: Some(&r_tech),
            secondary_color: &r_stroke,
            secondary_fill: &r_fill,
            growth_keys: &[],
            compact: false,
        });

        let mut hq_groups = Vec::new();
        for sch in &self.haikyuu.schools {
            let sid = sch.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let sname = sch.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let items: Vec<JsonValue> = self
                .haikyuu
                .players
                .iter()
                .filter(|p| p.get("schoolId").and_then(|v| v.as_str()) == Some(sid))
                .map(|p| {
                    let mut x = JsonValue::obj();
                    x.set("id", p.get("id").cloned().unwrap_or(JsonValue::Null));
                    x.set("name", p.get("name").cloned().unwrap_or(JsonValue::Null));
                    x.set("jersey", p.get("jersey").cloned().unwrap_or(JsonValue::Null));
                    x.set(
                        "position",
                        p.get("position").cloned().unwrap_or(JsonValue::Null),
                    );
                    x
                })
                .collect();
            let mut g = JsonValue::obj();
            g.set("schoolName", JsonValue::Str(sname.to_string()));
            g.set("players", JsonValue::Array(items));
            hq_groups.push(g);
        }

        let mut h2h = JsonValue::obj();
        h2h.set("leftLabel", JsonValue::Str(l_lbl));
        h2h.set(
            "leftTotal",
            JsonValue::Number(round1(sum_stats(&l_phys) + sum_stats(&l_tech))),
        );
        h2h.set("leftColor", JsonValue::Str(l_stroke));
        h2h.set("rightLabel", JsonValue::Str(r_lbl));
        h2h.set(
            "rightTotal",
            JsonValue::Number(round1(sum_stats(&r_phys) + sum_stats(&r_tech))),
        );
        h2h.set("rightColor", JsonValue::Str(r_stroke));
        h2h.set("physSvg", JsonValue::Str(h2h_phys_svg));
        h2h.set("techSvg", JsonValue::Str(h2h_tech_svg));

        let mut res = JsonValue::obj();
        res.set("poolRows", JsonValue::Array(pool_rows));
        res.set("teams", JsonValue::Array(teams_out));
        res.set("h2h", h2h);
        res.set("hqGroups", JsonValue::Array(hq_groups));
        res.set("metrics", self.metrics_json());
        res
    }

    pub fn compute_coaching(&self) -> JsonValue {
        let active_id = self
            .state
            .get("activePlayerId")
            .and_then(|v| v.as_str())
            .unwrap_or("p-ren");
        let active = self.get_player(active_id);
        let plan = compute_growth_plan(active, &self.coaching_lib, &self.static_data);
        let mut res = JsonValue::obj();
        res.set("player", active.clone());
        res.set("plan", plan);
        res.set("metrics", self.metrics_json());
        res
    }

    pub fn compute_hexagon(&self, req: &JsonValue) -> JsonValue {
        let phys = req
            .get("physical")
            .cloned()
            .unwrap_or_else(JsonValue::obj);
        let tech = req
            .get("technique")
            .cloned()
            .unwrap_or_else(JsonValue::obj);
        let compact = req.get("compact").and_then(|v| v.as_bool()).unwrap_or(true);
        let (stroke, fill) = self.get_light_palette_accent(self.palette());

        let phys_svg = render_hexagon_svg(&HexOptions {
            axes: &PHYSICAL_AXES,
            primary_stats: &phys,
            primary_color: &stroke,
            primary_fill: &fill,
            secondary_stats: None,
            secondary_color: &stroke,
            secondary_fill: &fill,
            growth_keys: &[],
            compact,
        });
        let tech_svg = render_hexagon_svg(&HexOptions {
            axes: &TECHNIQUE_AXES,
            primary_stats: &tech,
            primary_color: &stroke,
            primary_fill: &fill,
            secondary_stats: None,
            secondary_color: &stroke,
            secondary_fill: &fill,
            growth_keys: &[],
            compact,
        });

        let mut res = JsonValue::obj();
        res.set("physSvg", JsonValue::Str(phys_svg));
        res.set("techSvg", JsonValue::Str(tech_svg));
        res.set("metrics", self.metrics_json());
        res
    }

    pub fn compute_popout(&self, req: &JsonValue) -> JsonValue {
        let pid = req
            .get("playerId")
            .and_then(|v| v.as_str())
            .unwrap_or("p-ren");
        let player = self.get_player(pid);
        let actual_id = player.get("id").and_then(|v| v.as_str()).unwrap_or("p-ren");
        let team = self.get_player_team(actual_id);
        let t_key = team
            .and_then(|t| t.get("teamKey"))
            .and_then(|v| v.as_str());
        let banner_fallback = if let Some(tk) = t_key {
            self.get_team_palette(tk).0
        } else {
            self.get_light_palette_accent(self.palette()).0
        };
        let show_peer = self.can_see_peer_scores(actual_id);
        let (peer_phys, peer_tech, _) = compute_peer_averages(player);
        let (phys, tech) = if show_peer {
            (peer_phys, peer_tech)
        } else {
            (
                player
                    .get("selfStats")
                    .and_then(|s| s.get("physical"))
                    .cloned()
                    .unwrap_or_else(JsonValue::obj),
                player
                    .get("selfStats")
                    .and_then(|s| s.get("technique"))
                    .cloned()
                    .unwrap_or_else(JsonValue::obj),
            )
        };
        let pos = player
            .get("position")
            .and_then(|v| v.as_str())
            .unwrap_or("OH");
        let phys_sum = sum_stats(&phys);
        let tech_sum = sum_stats(&tech);
        let fit = compute_weighted_score(&phys, &tech, pos);
        let shoutouts: Vec<JsonValue> = get_shoutout_counts(player)
            .into_iter()
            .take(3)
            .map(|(tag, count)| {
                let mut o = JsonValue::obj();
                o.set("tag", JsonValue::Str(tag));
                o.set("count", JsonValue::Number(count as f64));
                o
            })
            .collect();
        let active_id = self
            .state
            .get("activePlayerId")
            .and_then(|v| v.as_str())
            .unwrap_or("p-ren");

        let mut res = JsonValue::obj();
        res.set("player", player.clone());
        res.set("team", team.cloned().unwrap_or(JsonValue::Null));
        res.set("bannerFallback", JsonValue::Str(banner_fallback));
        res.set("physSum", JsonValue::Number(phys_sum));
        res.set("techSum", JsonValue::Number(tech_sum));
        res.set("fit", JsonValue::Number(fit));
        res.set("shoutouts", JsonValue::Array(shoutouts));
        res.set("isSelf", JsonValue::Bool(actual_id == active_id));
        res
    }

    // ---------- FINANCE TRACKER ----------

    pub fn finance_summary(&self) -> JsonValue {
        let fin = self.state.get("finance").cloned().unwrap_or_else(JsonValue::obj);
        let clients = fin
            .get("clients")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        let monthly_goal = fin
            .get("monthlyGoal")
            .and_then(|v| v.as_f64())
            .unwrap_or(1800.0);

        let mut collected = 0.0;
        let mut pending = 0.0;
        let mut sessions_done = 0i64;
        for c in &clients {
            let pkg = c.get("package").and_then(|v| v.as_str()).unwrap_or("Single");
            let rate = c.get("rate").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let total_s = c.get("sessionsTotal").and_then(|v| v.as_i64()).unwrap_or(1).max(1);
            let used_s = c.get("sessionsUsed").and_then(|v| v.as_i64()).unwrap_or(0).max(0);
            let paid = c.get("paid").and_then(|v| v.as_bool()).unwrap_or(false);
            let pkg_total = if pkg == "Monthly" {
                rate
            } else {
                rate * (total_s as f64)
            };
            if paid {
                collected += pkg_total;
            } else {
                pending += pkg_total;
            }
            sessions_done += used_s;
        }
        let goal_pct = if monthly_goal > 0.0 {
            ((collected / monthly_goal) * 100.0).min(100.0).round()
        } else {
            0.0
        };

        let mut out = JsonValue::obj();
        out.set("ok", JsonValue::Bool(true));
        out.set("monthlyGoal", JsonValue::Number(monthly_goal));
        out.set("totalCollected", JsonValue::Number(round1(collected)));
        out.set("totalPending", JsonValue::Number(round1(pending)));
        out.set("activeClients", JsonValue::Number(clients.len() as f64));
        out.set("sessionsDelivered", JsonValue::Number(sessions_done as f64));
        out.set("goalPct", JsonValue::Number(goal_pct));
        out.set("clients", JsonValue::Array(clients));
        out
    }

    pub fn finance_add_client(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let name = req
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        if name.is_empty() {
            return Err("Client name is required".to_string());
        }
        let position = req
            .get("position")
            .and_then(|v| v.as_str())
            .unwrap_or("OH")
            .to_string();
        let package = req
            .get("package")
            .and_then(|v| v.as_str())
            .unwrap_or("Single")
            .to_string();
        let rate = req
            .get("rate")
            .and_then(|v| v.as_f64())
            .unwrap_or(65.0)
            .max(0.0);
        let sessions_total = req
            .get("sessionsTotal")
            .and_then(|v| v.as_i64())
            .unwrap_or(match package.as_str() {
                "5-Pack" => 5,
                "10-Pack" => 10,
                "Monthly" => 8,
                _ => 1,
            })
            .max(1);
        let paid = req.get("paid").and_then(|v| v.as_bool()).unwrap_or(false);
        let notes = req
            .get("notes")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();

        let mut c = JsonValue::obj();
        c.set("id", JsonValue::Str(format!("c-{}", now_millis())));
        c.set("name", JsonValue::Str(name));
        c.set("position", JsonValue::Str(position));
        c.set("package", JsonValue::Str(package));
        c.set("rate", JsonValue::Number(rate));
        c.set("sessionsTotal", JsonValue::Number(sessions_total as f64));
        c.set("sessionsUsed", JsonValue::Number(0.0));
        c.set("paid", JsonValue::Bool(paid));
        c.set("notes", JsonValue::Str(notes));

        if let Some(fin) = self.state.get_mut("finance") {
            if let Some(arr) = fin.get_mut("clients").and_then(|v| v.as_array_mut()) {
                arr.insert(0, c);
            }
        }
        self.save()?;
        Ok(self.finance_summary())
    }

    pub fn finance_update_client(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let id = req.get("id").and_then(|v| v.as_str()).unwrap_or("");
        if id.is_empty() {
            return Err("Missing client id".to_string());
        }
        let mut found = false;
        if let Some(fin) = self.state.get_mut("finance") {
            if let Some(arr) = fin.get_mut("clients").and_then(|v| v.as_array_mut()) {
                for c in arr.iter_mut() {
                    if c.get("id").and_then(|v| v.as_str()) == Some(id) {
                        if let Some(action) = req.get("action").and_then(|v| v.as_str()) {
                            match action {
                                "togglePaid" => {
                                    let cur = c.get("paid").and_then(|v| v.as_bool()).unwrap_or(false);
                                    c.set("paid", JsonValue::Bool(!cur));
                                }
                                "incSession" => {
                                    let used = c.get("sessionsUsed").and_then(|v| v.as_i64()).unwrap_or(0);
                                    let tot = c.get("sessionsTotal").and_then(|v| v.as_i64()).unwrap_or(1);
                                    c.set("sessionsUsed", JsonValue::Number((used + 1).min(tot) as f64));
                                }
                                "decSession" => {
                                    let used = c.get("sessionsUsed").and_then(|v| v.as_i64()).unwrap_or(0);
                                    c.set("sessionsUsed", JsonValue::Number((used - 1).max(0) as f64));
                                }
                                _ => {}
                            }
                        }
                        if let Some(paid) = req.get("paid").and_then(|v| v.as_bool()) {
                            c.set("paid", JsonValue::Bool(paid));
                        }
                        if let Some(rate) = req.get("rate").and_then(|v| v.as_f64()) {
                            c.set("rate", JsonValue::Number(rate.max(0.0)));
                        }
                        found = true;
                        break;
                    }
                }
            }
        }
        if !found {
            return Err("Client not found".to_string());
        }
        self.save()?;
        Ok(self.finance_summary())
    }

    pub fn finance_delete_client(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let id = req.get("id").and_then(|v| v.as_str()).unwrap_or("");
        if let Some(fin) = self.state.get_mut("finance") {
            if let Some(arr) = fin.get_mut("clients").and_then(|v| v.as_array_mut()) {
                arr.retain(|c| c.get("id").and_then(|v| v.as_str()) != Some(id));
            }
        }
        self.save()?;
        Ok(self.finance_summary())
    }

    pub fn finance_set_goal(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let goal = req
            .get("monthlyGoal")
            .and_then(|v| v.as_f64())
            .unwrap_or(1800.0)
            .max(100.0);
        if let Some(fin) = self.state.get_mut("finance") {
            fin.set("monthlyGoal", JsonValue::Number(goal));
        }
        self.save()?;
        Ok(self.finance_summary())
    }

    // ---------- CUSTOM PROMPT DRAFT PLANNER ----------

    pub fn draft_plan_with_prompt(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let prompt = req
            .get("customPrompt")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let mode = req
            .get("balanceMode")
            .and_then(|v| v.as_str())
            .unwrap_or("balanced")
            .to_string();

        let lower = prompt.to_lowercase();
        let mut weights: Vec<(&str, f64)> = vec![
            ("power", 1.0),
            ("jumping", 1.0),
            ("stamina", 1.0),
            ("speed", 1.0),
            ("agility", 1.0),
            ("gameSense", 1.0),
            ("serve", 1.0),
            ("reception", 1.0),
            ("dig", 1.0),
            ("setting", 1.0),
            ("spike", 1.0),
            ("block", 1.0),
        ];

        let mut tags: Vec<&str> = Vec::new();
        for (kw, key, label) in [
            ("jump", "jumping", "Jumping"),
            ("vert", "jumping", "Vertical"),
            ("power", "power", "Power"),
            ("speed", "speed", "Speed"),
            ("fast", "speed", "Fast Tempo"),
            ("agil", "agility", "Agility"),
            ("stamina", "stamina", "Stamina"),
            ("iq", "gameSense", "Game IQ"),
            ("sense", "gameSense", "Game Sense"),
            ("serve", "serve", "Serve"),
            ("receiv", "reception", "Serve-Receive"),
            ("pass", "reception", "Passing"),
            ("dig", "dig", "Digging"),
            ("defens", "dig", "Defense"),
            ("set", "setting", "Setting"),
            ("spike", "spike", "Spiking"),
            ("attack", "spike", "Attack"),
            ("offens", "spike", "Offense"),
            ("block", "block", "Blocking"),
        ] {
            if lower.contains(kw) {
                for (k, w) in weights.iter_mut() {
                    if *k == key {
                        *w += 1.4;
                    }
                }
                if !tags.contains(&label) {
                    tags.push(label);
                }
            }
        }

        match mode.as_str() {
            "offense" => {
                for (k, w) in weights.iter_mut() {
                    if matches!(*k, "power" | "jumping" | "spike" | "serve") {
                        *w += 1.2;
                    }
                }
            }
            "defense" => {
                for (k, w) in weights.iter_mut() {
                    if matches!(*k, "reception" | "dig" | "block" | "gameSense") {
                        *w += 1.2;
                    }
                }
            }
            "speed" => {
                for (k, w) in weights.iter_mut() {
                    if matches!(*k, "speed" | "agility" | "stamina" | "setting") {
                        *w += 1.2;
                    }
                }
            }
            _ => {}
        }

        let players = self.players().to_vec();
        let mut scored: Vec<(String, String, f64)> = players
            .iter()
            .map(|p| {
                let id = p.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let pos = p.get("position").and_then(|v| v.as_str()).unwrap_or("OH").to_string();
                let (phys, tech, _) = compute_peer_averages(p);
                let mut total = 0.0;
                for (k, w) in &weights {
                    let val = phys
                        .get(k)
                        .or_else(|| tech.get(k))
                        .and_then(|v| v.as_f64())
                        .unwrap_or(6.0);
                    total += val * *w;
                }
                (id, pos, total)
            })
            .collect();

        scored.sort_by(|a, b| b.2.partial_cmp(&a.2).unwrap_or(std::cmp::Ordering::Equal));
        let mut team_buckets: [Vec<String>; 4] = [Vec::new(), Vec::new(), Vec::new(), Vec::new()];
        let mut placed: HashSet<String> = HashSet::new();

        for role in ["S", "L"] {
            let role_list: Vec<&(String, String, f64)> =
                scored.iter().filter(|x| x.1 == role).collect();
            for (i, item) in role_list.iter().enumerate() {
                let t = i % 4;
                if team_buckets[t].len() < 6 {
                    team_buckets[t].push(item.0.clone());
                    placed.insert(item.0.clone());
                }
            }
        }

        let remaining: Vec<&(String, String, f64)> = scored
            .iter()
            .filter(|x| !placed.contains(&x.0))
            .collect();
        for (i, item) in remaining.iter().enumerate() {
            let row = i / 4;
            let col = if row % 2 == 0 { i % 4 } else { 3 - (i % 4) };
            let mut target = col;
            if team_buckets[target].len() >= 6 {
                if let Some(alt) = (0..4).find(|idx| team_buckets[*idx].len() < 6) {
                    target = alt;
                }
            }
            team_buckets[target].push(item.0.clone());
        }

        if let Some(teams) = self.state.get_mut("draftTeams").and_then(|v| v.as_array_mut()) {
            for (idx, t) in teams.iter_mut().enumerate() {
                if idx < 4 {
                    t.set(
                        "playerIds",
                        JsonValue::Array(
                            team_buckets[idx]
                                .iter()
                                .map(|id| JsonValue::Str(id.clone()))
                                .collect(),
                        ),
                    );
                }
            }
        }

        let focus_desc = if tags.is_empty() {
            format!("{} mode (even across all 12 skills)", mode)
        } else {
            format!("{} mode prioritizing {}", mode, tags.join(", "))
        };
        let summary = format!(
            "Drafted 24 players into 4 teams of 6 using {}. Setters and Liberos distributed evenly before snake-drafting hitters and middles.",
            focus_desc
        );

        let mut dp = JsonValue::obj();
        dp.set("customPrompt", JsonValue::Str(prompt));
        dp.set("balanceMode", JsonValue::Str(mode));
        dp.set("lastPlanSummary", JsonValue::Str(summary.clone()));
        self.state.set("draftPlanner", dp);

        self.save()?;
        let mut out = self.compute_draft(&JsonValue::obj());
        out.set("ok", JsonValue::Bool(true));
        out.set("planSummary", JsonValue::Str(summary));
        out.set("state", self.state.clone());
        Ok(out)
    }

    // ---------- VIDEO ANALYSIS & 100-POINT RUBRIC ----------

    pub fn analysis_bootstrap(&self) -> JsonValue {
        let mut out = JsonValue::obj();
        out.set("ok", JsonValue::Bool(true));
        out.set("rubric", self.analysis.rubric_json());
        out.set("calibration", self.analysis.calibration.clone());
        out.set(
            "history",
            self.state
                .get("analysisHistory")
                .cloned()
                .unwrap_or_else(|| JsonValue::Array(Vec::new())),
        );
        out
    }

    pub fn analysis_run_sample(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let tier = req.get("tier").and_then(|v| v.as_str()).unwrap_or("720p");
        let focus = req.get("focusSkill").and_then(|v| v.as_str()).unwrap_or("all");
        let player_name = req
            .get("playerName")
            .and_then(|v| v.as_str())
            .unwrap_or("Match Reference Player");
        let clip = self
            .analysis
            .sample_clip(tier)
            .ok_or_else(|| "Sample tier not found".to_string())?;
        let mut report = self.analysis.evaluate_pose(&clip, player_name, focus);
        if let Some(u) = clip.get("url") {
            report.set("videoUrl", u.clone());
        }
        report.set("id", JsonValue::Str(format!("an-{}", now_millis())));
        self.record_analysis_report(&report);
        self.save()?;
        Ok(report)
    }

    pub fn analysis_upload(&mut self, req: &JsonValue) -> Result<JsonValue, String> {
        let filename = req
            .get("filename")
            .and_then(|v| v.as_str())
            .unwrap_or("uploaded_clip.mp4");
        let data_b64 = req
            .get("dataBase64")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let focus = req.get("focusSkill").and_then(|v| v.as_str()).unwrap_or("all");
        let player_name = req
            .get("playerName")
            .and_then(|v| v.as_str())
            .unwrap_or("Student");

        if data_b64.is_empty() {
            return Err("Missing video file data".to_string());
        }

        let tmp_path = AnalysisEngine::save_temp_video(filename, data_b64)?;
        let pose_res = AnalysisEngine::run_pose_binary(&tmp_path);
        let _ = fs::remove_file(&tmp_path);
        let pose_data = pose_res?;

        let mut report = self.analysis.evaluate_pose(&pose_data, player_name, focus);
        report.set("id", JsonValue::Str(format!("an-{}", now_millis())));
        self.record_analysis_report(&report);
        self.save()?;
        Ok(report)
    }

    fn record_analysis_report(&mut self, report: &JsonValue) {
        let mut slim = JsonValue::obj();
        for key in ["id", "playerName", "source", "qualityTier", "focusSkill", "overallScore", "grade"] {
            if let Some(v) = report.get(key) {
                slim.set(key, v.clone());
            }
        }
        if let Some(arr) = self
            .state
            .get_mut("analysisHistory")
            .and_then(|v| v.as_array_mut())
        {
            arr.insert(0, slim);
            if arr.len() > 25 {
                arr.truncate(25);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn store_computes_roster_haikyuu_draft_and_metrics() {
        let tmp_file = std::env::temp_dir().join(format!("courtrank_test_{}.json", now_millis()));
        let metrics = Arc::new(Metrics::new());
        let live = Arc::new(LiveHub::new());
        let mut store = AppStore::load(tmp_file.clone(), Arc::clone(&metrics), Arc::clone(&live)).unwrap();

        let roster = store.compute_roster(&JsonValue::obj());
        assert_eq!(roster.get("filteredCount").and_then(|v| v.as_i64()), Some(24));
        assert!(roster.get("physSvg").and_then(|v| v.as_str()).unwrap().contains("<rect "));

        let hq = store.compute_haikyuu(&JsonValue::obj());
        assert_eq!(hq.get("totalCount").and_then(|v| v.as_i64()), Some(151));
        assert!(hq.get("physSvg").and_then(|v| v.as_str()).unwrap().contains("<svg "));

        let draft = store.compute_draft(&JsonValue::obj());
        assert_eq!(draft.get("teams").and_then(|v| v.as_array()).unwrap().len(), 4);

        let sent = store.chat_send(&JsonValue::obj()).unwrap();
        assert_eq!(sent.get("ok").and_then(|v| v.as_bool()), Some(true));

        let rss = metrics.rss_mb();
        assert!(rss > 0.0, "Expected non-zero macOS RSS telemetry");
        let _ = fs::remove_file(tmp_file);
    }
}
