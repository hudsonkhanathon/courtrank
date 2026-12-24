use std::collections::HashMap;

use crate::json::JsonValue;

pub struct HaikyuuIndex {
    pub schools: Vec<JsonValue>,
    pub players: Vec<JsonValue>,
    school_map: HashMap<String, usize>,
    player_map: HashMap<String, usize>,
}

impl HaikyuuIndex {
    pub fn from_embedded() -> Result<Self, String> {
        let raw = include_str!("../data/haikyuu.json");
        let parsed = JsonValue::parse(raw)?;
        let schools = parsed
            .get("schools")
            .and_then(|v| v.as_array())
            .cloned()
            .ok_or_else(|| "Missing haikyuu schools".to_string())?;
        let players = parsed
            .get("players")
            .and_then(|v| v.as_array())
            .cloned()
            .ok_or_else(|| "Missing haikyuu players".to_string())?;

        let mut school_map = HashMap::new();
        for (idx, s) in schools.iter().enumerate() {
            if let Some(id) = s.get("id").and_then(|v| v.as_str()) {
                school_map.insert(id.to_string(), idx);
            }
        }
        let mut player_map = HashMap::new();
        for (idx, p) in players.iter().enumerate() {
            if let Some(id) = p.get("id").and_then(|v| v.as_str()) {
                player_map.insert(id.to_string(), idx);
            }
        }
        Ok(Self {
            schools,
            players,
            school_map,
            player_map,
        })
    }

    pub fn get_school(&self, id: &str) -> &JsonValue {
        let idx = self.school_map.get(id).copied().unwrap_or(0);
        &self.schools[idx]
    }

    pub fn get_player(&self, id: &str) -> &JsonValue {
        let idx = self.player_map.get(id).copied().unwrap_or(0);
        &self.players[idx]
    }

    pub fn get_school_palette(
        &self,
        school_id: &str,
        theme: &str,
    ) -> (String, String, String, String, String) {
        let school = self.get_school(school_id);
        let key = if theme == "dark" { "dark" } else { "light" };
        let c = school.get("colors").and_then(|v| v.get(key));
        let get_str = |field: &str, fallback: &str| -> String {
            c.and_then(|obj| obj.get(field))
                .and_then(|v| v.as_str())
                .unwrap_or(fallback)
                .to_string()
        };
        (
            get_str("bg", "#FFF1E8"),
            get_str("border", "#F7C7A9"),
            get_str("ink", "#C95117"),
            get_str("stroke", "#E56324"),
            get_str("fill", "rgba(229, 99, 36, 0.16)"),
        )
    }

    pub fn filter_players(&self, school_id: &str, pos: &str, query: &str) -> Vec<&JsonValue> {
        let q = query.trim().to_lowercase();
        self.players
            .iter()
            .filter(|p| {
                let p_school = p.get("schoolId").and_then(|v| v.as_str()).unwrap_or("");
                let p_pos = p.get("position").and_then(|v| v.as_str()).unwrap_or("");
                let school_match = school_id == "ALL" || p_school == school_id;
                let pos_match = pos == "ALL" || p_pos == pos;
                if !school_match || !pos_match {
                    return false;
                }
                if q.is_empty() {
                    return true;
                }
                let p_name = p
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_lowercase();
                let s_name = self
                    .get_school(p_school)
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_lowercase();
                let jersey = p
                    .get("jersey")
                    .and_then(|v| v.as_i64())
                    .map(|j| j.to_string())
                    .unwrap_or_default();
                p_name.contains(&q)
                    || s_name.contains(&q)
                    || jersey.contains(&q)
                    || p_pos.to_lowercase().contains(&q)
            })
            .collect()
    }

    pub fn school_roster_stats(&self, school_id: &str) -> (usize, f64) {
        let roster: Vec<&JsonValue> = self
            .players
            .iter()
            .filter(|p| p.get("schoolId").and_then(|v| v.as_str()) == Some(school_id))
            .collect();
        if roster.is_empty() {
            return (0, 0.0);
        }
        let mut sum = 0.0;
        for p in &roster {
            if let Some(phys) = p.get("physical") {
                sum += crate::stats::sum_stats(phys);
            }
            if let Some(tech) = p.get("technique") {
                sum += crate::stats::sum_stats(tech);
            }
        }
        let avg = ((sum / roster.len() as f64) * 10.0).round() / 10.0;
        (roster.len(), avg)
    }
}
