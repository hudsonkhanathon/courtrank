use std::collections::HashMap;

use crate::haikyuu::HaikyuuIndex;
use crate::hexagon::AxisMeta;
use crate::json::JsonValue;

pub const PHYSICAL_AXES: [AxisMeta; 6] = [
    AxisMeta { key: "power", label: "Power" },
    AxisMeta { key: "jumping", label: "Jumping" },
    AxisMeta { key: "stamina", label: "Stamina" },
    AxisMeta { key: "speed", label: "Speed" },
    AxisMeta { key: "agility", label: "Agility" },
    AxisMeta { key: "gameSense", label: "Game Sense" },
];

pub const TECHNIQUE_AXES: [AxisMeta; 6] = [
    AxisMeta { key: "serve", label: "Serve" },
    AxisMeta { key: "reception", label: "Reception" },
    AxisMeta { key: "dig", label: "Dig" },
    AxisMeta { key: "setting", label: "Setting" },
    AxisMeta { key: "spike", label: "Spike" },
    AxisMeta { key: "block", label: "Block" },
];

pub fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

pub fn sum_stats(stat_block: &JsonValue) -> f64 {
    let mut total = 0.0;
    if let Some(entries) = stat_block.as_object() {
        for (_, v) in entries {
            total += v.as_f64().unwrap_or(0.0);
        }
    }
    round1(total)
}

pub fn position_weight(pos: &str, key: &str) -> f64 {
    match pos {
        "S" => match key {
            "power" => 0.5,
            "jumping" => 0.7,
            "stamina" => 1.1,
            "speed" => 1.1,
            "agility" => 1.2,
            "gameSense" => 1.5,
            "serve" => 1.1,
            "reception" => 0.4,
            "dig" => 1.0,
            "setting" => 1.8,
            "spike" => 0.6,
            "block" => 0.9,
            _ => 1.0,
        },
        "OPP" => match key {
            "power" => 1.4,
            "jumping" => 1.3,
            "stamina" => 1.0,
            "speed" => 0.9,
            "agility" => 0.9,
            "gameSense" => 1.0,
            "serve" => 1.2,
            "reception" => 0.7,
            "dig" => 0.9,
            "setting" => 0.8,
            "spike" => 1.6,
            "block" => 1.2,
            _ => 1.0,
        },
        "MB" => match key {
            "power" => 1.1,
            "jumping" => 1.5,
            "stamina" => 1.0,
            "speed" => 1.1,
            "agility" => 1.0,
            "gameSense" => 1.1,
            "serve" => 0.9,
            "reception" => 0.3,
            "dig" => 0.6,
            "setting" => 0.4,
            "spike" => 1.4,
            "block" => 1.8,
            _ => 1.0,
        },
        "L" => match key {
            "power" => 0.3,
            "jumping" => 0.4,
            "stamina" => 1.2,
            "speed" => 1.5,
            "agility" => 1.6,
            "gameSense" => 1.4,
            "serve" => 0.7,
            "reception" => 1.9,
            "dig" => 1.9,
            "setting" => 1.1,
            "spike" => 0.2,
            "block" => 0.1,
            _ => 1.0,
        },
        _ => match key {
            "power" => 1.1,
            "jumping" => 1.1,
            "stamina" => 1.1,
            "speed" => 1.0,
            "agility" => 1.0,
            "gameSense" => 1.1,
            "serve" => 1.0,
            "reception" => 1.4,
            "dig" => 1.1,
            "setting" => 0.6,
            "spike" => 1.4,
            "block" => 0.9,
            _ => 1.0,
        },
    }
}

pub fn compute_peer_averages(player: &JsonValue) -> (JsonValue, JsonValue, usize) {
    let ratings = player.get("peerRatings").and_then(|v| v.as_array());
    let self_phys = player
        .get("selfStats")
        .and_then(|s| s.get("physical"))
        .cloned()
        .unwrap_or_else(JsonValue::obj);
    let self_tech = player
        .get("selfStats")
        .and_then(|s| s.get("technique"))
        .cloned()
        .unwrap_or_else(JsonValue::obj);

    let Some(list) = ratings else {
        return (self_phys, self_tech, 0);
    };
    if list.is_empty() {
        return (self_phys, self_tech, 0);
    }

    let count = list.len();
    let mut phys = JsonValue::obj();
    for ax in &PHYSICAL_AXES {
        let mut sum = 0.0;
        for r in list {
            sum += r
                .get("physical")
                .and_then(|p| p.get(ax.key))
                .and_then(|v| v.as_f64())
                .unwrap_or(5.0);
        }
        phys.set(ax.key, JsonValue::Number(round1(sum / count as f64)));
    }

    let mut tech = JsonValue::obj();
    for ax in &TECHNIQUE_AXES {
        let mut sum = 0.0;
        for r in list {
            sum += r
                .get("technique")
                .and_then(|t| t.get(ax.key))
                .and_then(|v| v.as_f64())
                .unwrap_or(5.0);
        }
        tech.set(ax.key, JsonValue::Number(round1(sum / count as f64)));
    }

    (phys, tech, count)
}

pub fn compute_weighted_score(phys: &JsonValue, tech: &JsonValue, pos: &str) -> f64 {
    let mut weighted_sum = 0.0;
    let mut weight_total = 0.0;

    for ax in &PHYSICAL_AXES {
        let w = position_weight(pos, ax.key);
        let val = phys.get(ax.key).and_then(|v| v.as_f64()).unwrap_or(5.0);
        weighted_sum += val * w;
        weight_total += w;
    }
    for ax in &TECHNIQUE_AXES {
        let w = position_weight(pos, ax.key);
        let val = tech.get(ax.key).and_then(|v| v.as_f64()).unwrap_or(5.0);
        weighted_sum += val * w;
        weight_total += w;
    }

    if weight_total > 0.0 {
        round1(weighted_sum / weight_total)
    } else {
        5.0
    }
}

pub fn get_shoutout_counts(player: &JsonValue) -> Vec<(String, usize)> {
    let mut counts: HashMap<String, usize> = HashMap::new();
    if let Some(ratings) = player.get("peerRatings").and_then(|v| v.as_array()) {
        for r in ratings {
            if let Some(tags) = r.get("shoutouts").and_then(|v| v.as_array()) {
                for t in tags {
                    if let Some(tag_str) = t.as_str() {
                        *counts.entry(tag_str.to_string()).or_insert(0) += 1;
                    }
                }
            }
        }
    }
    let mut list: Vec<(String, usize)> = counts.into_iter().collect();
    list.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    list
}

pub fn find_closest_haikyuu_match(
    phys: &JsonValue,
    tech: &JsonValue,
    hq: &HaikyuuIndex,
) -> JsonValue {
    let mut best: Option<&JsonValue> = None;
    let mut best_dist = f64::INFINITY;

    for ch in &hq.players {
        let mut sq_diff = 0.0;
        for ax in &PHYSICAL_AXES {
            let p_val = phys.get(ax.key).and_then(|v| v.as_f64()).unwrap_or(5.0);
            let c_val = ch
                .get("physical")
                .and_then(|p| p.get(ax.key))
                .and_then(|v| v.as_f64())
                .unwrap_or(5.0);
            let d = p_val - c_val;
            sq_diff += d * d;
        }
        for ax in &TECHNIQUE_AXES {
            let t_val = tech.get(ax.key).and_then(|v| v.as_f64()).unwrap_or(5.0);
            let c_val = ch
                .get("technique")
                .and_then(|t| t.get(ax.key))
                .and_then(|v| v.as_f64())
                .unwrap_or(5.0);
            let d = t_val - c_val;
            sq_diff += d * d;
        }
        let dist = (sq_diff / 12.0).sqrt();
        if dist < best_dist {
            best_dist = dist;
            best = Some(ch);
        }
    }

    let match_pct = ((100.0 - best_dist * 10.0).round() as i64).clamp(58, 99);
    let mut out = JsonValue::obj();
    if let Some(ch) = best {
        let school_id = ch
            .get("schoolId")
            .and_then(|v| v.as_str())
            .unwrap_or("karasuno");
        let school_name = hq
            .get_school(school_id)
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let jersey = ch.get("jersey").and_then(|v| v.as_i64()).unwrap_or(0);
        let mut char_obj = JsonValue::obj();
        char_obj.set("id", ch.get("id").cloned().unwrap_or(JsonValue::Null));
        char_obj.set("name", ch.get("name").cloned().unwrap_or(JsonValue::Null));
        char_obj.set("schoolId", JsonValue::Str(school_id.to_string()));
        char_obj.set("school", JsonValue::Str(format!("{} #{}", school_name, jersey)));
        char_obj.set(
            "position",
            ch.get("position").cloned().unwrap_or(JsonValue::Null),
        );
        char_obj.set(
            "tagline",
            ch.get("tagline").cloned().unwrap_or(JsonValue::Null),
        );
        char_obj.set(
            "physical",
            ch.get("physical").cloned().unwrap_or_else(JsonValue::obj),
        );
        char_obj.set(
            "technique",
            ch.get("technique").cloned().unwrap_or_else(JsonValue::obj),
        );
        out.set("character", char_obj);
    }
    out.set("similarityPct", JsonValue::Number(match_pct as f64));
    out
}

pub fn compute_growth_plan(
    player: &JsonValue,
    coaching_lib: &JsonValue,
    static_data: &JsonValue,
) -> JsonValue {
    let (peer_phys, peer_tech, peer_count) = compute_peer_averages(player);
    let pos = player
        .get("position")
        .and_then(|v| v.as_str())
        .unwrap_or("OH");

    let mut all_axes: Vec<JsonValue> = Vec::new();
    if let Some(pa) = static_data.get("physicalAxes").and_then(|v| v.as_array()) {
        for item in pa {
            all_axes.push(item.clone());
        }
    }
    if let Some(ta) = static_data.get("techniqueAxes").and_then(|v| v.as_array()) {
        for item in ta {
            all_axes.push(item.clone());
        }
    }

    let mut records: Vec<(f64, f64, f64, JsonValue)> = Vec::new();
    for ax in all_axes {
        let key = ax
            .get("key")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let is_phys = PHYSICAL_AXES.iter().any(|p| p.key == key);
        let group = if is_phys { "physical" } else { "technique" };
        let self_val = player
            .get("selfStats")
            .and_then(|s| s.get(group))
            .and_then(|g| g.get(&key))
            .and_then(|v| v.as_f64())
            .unwrap_or(5.0);
        let peer_block = if is_phys { &peer_phys } else { &peer_tech };
        let peer_val = peer_block
            .get(&key)
            .and_then(|v| v.as_f64())
            .unwrap_or(self_val);
        let weight = position_weight(pos, &key);
        let delta = round1(peer_val - self_val);
        let growth_priority = (10.0 - peer_val) * (0.65 + weight * 0.35);

        let mut item = JsonValue::obj();
        item.set("axis", ax);
        item.set("group", JsonValue::Str(group.to_string()));
        item.set("selfVal", JsonValue::Number(self_val));
        item.set("peerVal", JsonValue::Number(peer_val));
        item.set("delta", JsonValue::Number(delta));
        item.set("weight", JsonValue::Number(weight));
        item.set("growthPriority", JsonValue::Number(growth_priority));
        item.set(
            "coaching",
            coaching_lib.get(&key).cloned().unwrap_or_else(JsonValue::obj),
        );
        records.push((growth_priority, delta, peer_val, item));
    }

    let all_stats: Vec<JsonValue> = records.iter().map(|r| r.3.clone()).collect();

    let mut by_growth = records.clone();
    by_growth.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
    let growth_zones: Vec<JsonValue> = by_growth.into_iter().take(3).map(|r| r.3).collect();

    let mut hidden: Vec<(f64, JsonValue)> = records
        .iter()
        .filter(|r| r.1 >= 0.7)
        .map(|r| (r.1, r.3.clone()))
        .collect();
    hidden.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
    let hidden_wings: Vec<JsonValue> = hidden.into_iter().map(|r| r.1).collect();

    let mut by_strength = records;
    by_strength.sort_by(|a, b| b.2.partial_cmp(&a.2).unwrap_or(std::cmp::Ordering::Equal));
    let top_strengths: Vec<JsonValue> = by_strength.into_iter().take(3).map(|r| r.3).collect();

    let mut peer_obj = JsonValue::obj();
    peer_obj.set("physical", peer_phys);
    peer_obj.set("technique", peer_tech);
    peer_obj.set("count", JsonValue::Number(peer_count as f64));

    let mut plan = JsonValue::obj();
    plan.set("peer", peer_obj);
    plan.set("growthZones", JsonValue::Array(growth_zones));
    plan.set("hiddenWings", JsonValue::Array(hidden_wings));
    plan.set("topStrengths", JsonValue::Array(top_strengths));
    plan.set("allStats", JsonValue::Array(all_stats));
    plan
}

pub fn auto_balance_draft(players: &[JsonValue], draft_teams: &mut [JsonValue]) {
    for team in draft_teams.iter_mut() {
        team.set("playerIds", JsonValue::Array(Vec::new()));
    }
    if draft_teams.is_empty() {
        return;
    }

    let mut ranked: Vec<(f64, String)> = players
        .iter()
        .map(|p| {
            let (phys, tech, _) = compute_peer_averages(p);
            let total = sum_stats(&phys) + sum_stats(&tech);
            let id = p.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
            (total, id)
        })
        .collect();

    ranked.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));

    let num_teams = draft_teams.len();
    for (idx, (_, pid)) in ranked.into_iter().enumerate() {
        let round = idx / num_teams;
        let offset = idx % num_teams;
        let team_idx = if round % 2 == 0 {
            offset
        } else {
            num_teams - 1 - offset
        };
        if let Some(arr) = draft_teams[team_idx]
            .get_mut("playerIds")
            .and_then(|v| v.as_array_mut())
        {
            arr.push(JsonValue::Str(pid));
        }
    }
}

pub fn compute_team_aggregates<'a>(
    team: &JsonValue,
    players: &'a [JsonValue],
) -> (Vec<&'a JsonValue>, JsonValue, JsonValue, bool, bool) {
    let mut members: Vec<&'a JsonValue> = Vec::new();
    if let Some(ids) = team.get("playerIds").and_then(|v| v.as_array()) {
        for id_val in ids {
            if let Some(pid) = id_val.as_str() {
                if let Some(p) = players
                    .iter()
                    .find(|x| x.get("id").and_then(|v| v.as_str()) == Some(pid))
                {
                    members.push(p);
                }
            }
        }
    }

    let mut phys = JsonValue::obj();
    let mut tech = JsonValue::obj();

    for ax in &PHYSICAL_AXES {
        if members.is_empty() {
            phys.set(ax.key, JsonValue::Number(0.0));
        } else {
            let mut sum = 0.0;
            for m in &members {
                let (m_phys, _, _) = compute_peer_averages(m);
                sum += m_phys.get(ax.key).and_then(|v| v.as_f64()).unwrap_or(5.0);
            }
            phys.set(ax.key, JsonValue::Number(round1(sum / members.len() as f64)));
        }
    }

    for ax in &TECHNIQUE_AXES {
        if members.is_empty() {
            tech.set(ax.key, JsonValue::Number(0.0));
        } else {
            let mut sum = 0.0;
            for m in &members {
                let (_, m_tech, _) = compute_peer_averages(m);
                sum += m_tech.get(ax.key).and_then(|v| v.as_f64()).unwrap_or(5.0);
            }
            tech.set(ax.key, JsonValue::Number(round1(sum / members.len() as f64)));
        }
    }

    let has_setter = members
        .iter()
        .any(|m| m.get("position").and_then(|v| v.as_str()) == Some("S"));
    let has_def = members.iter().any(|m| {
        matches!(
            m.get("position").and_then(|v| v.as_str()),
            Some("L") | Some("OH")
        )
    });

    (members, phys, tech, has_setter, has_def)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_weighted_score_and_ranks() {
        let mut phys = JsonValue::obj();
        let mut tech = JsonValue::obj();
        for ax in &PHYSICAL_AXES {
            phys.set(ax.key, JsonValue::Number(8.0));
        }
        for ax in &TECHNIQUE_AXES {
            tech.set(ax.key, JsonValue::Number(8.0));
        }
        assert_eq!(sum_stats(&phys), 48.0);
        assert_eq!(compute_weighted_score(&phys, &tech, "OH"), 8.0);
    }

    #[test]
    fn balances_24_players_into_4_teams_of_6() {
        let raw = include_str!("../data/default_league.json");
        let parsed = JsonValue::parse(raw).unwrap();
        let players = parsed
            .get("defaultState")
            .unwrap()
            .get("players")
            .unwrap()
            .as_array()
            .unwrap()
            .clone();
        let mut teams = parsed
            .get("defaultState")
            .unwrap()
            .get("draftTeams")
            .unwrap()
            .as_array()
            .unwrap()
            .clone();
        assert_eq!(players.len(), 24);
        assert_eq!(teams.len(), 4);
        auto_balance_draft(&players, &mut teams);
        for t in &teams {
            assert_eq!(t.get("playerIds").unwrap().as_array().unwrap().len(), 6);
        }
    }
}
