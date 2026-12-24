use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::json::JsonValue;

pub struct AnalysisEngine {
    pub rubric: Vec<JsonValue>,
    pub calibration: JsonValue,
}

impl AnalysisEngine {
    pub fn from_embedded() -> Result<Self, String> {
        let rubric_raw = include_str!("../data/rubric_100.json");
        let parsed_rubric = JsonValue::parse(rubric_raw)?;
        let rubric = parsed_rubric
            .as_array()
            .cloned()
            .ok_or_else(|| "rubric_100.json must be an array".to_string())?;

        let cal_raw = include_str!("../data/analysis_calibration.json");
        let calibration = JsonValue::parse(cal_raw)?;

        Ok(Self {
            rubric,
            calibration,
        })
    }

    pub fn rubric_json(&self) -> JsonValue {
        JsonValue::Array(self.rubric.clone())
    }

    pub fn sample_clip(&self, tier: &str) -> Option<JsonValue> {
        let clips = self.calibration.get("clips")?.as_array()?;
        let idx = match tier {
            "720p" | "v1" => 0,
            "480p" | "v2" => 1,
            "144p" | "v3" => 2,
            _ => 0,
        };
        clips.get(idx).cloned()
    }

    pub fn run_pose_binary(video_path: &Path) -> Result<JsonValue, String> {
        let mut candidates: Vec<PathBuf> = Vec::new();
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                candidates.push(dir.join("courtrank-pose"));
            }
        }
        candidates.push(PathBuf::from(
            "/Users/hussankhan/.gemini/antigravity/scratch/karasuno-court-rank/bin/courtrank-pose",
        ));
        candidates.push(PathBuf::from("bin/courtrank-pose"));

        let bin = candidates
            .into_iter()
            .find(|p| p.exists())
            .ok_or_else(|| "courtrank-pose binary not found".to_string())?;

        let out = Command::new(bin)
            .args([
                "--video",
                video_path.to_str().unwrap_or(""),
                "--fps",
                "2",
                "--max-frames",
                "20",
            ])
            .output()
            .map_err(|e| format!("Failed launching courtrank-pose: {}", e))?;

        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr);
            return Err(format!("courtrank-pose failed: {}", err.trim()));
        }
        let stdout = String::from_utf8_lossy(&out.stdout);
        JsonValue::parse(&stdout)
    }

    pub fn evaluate_pose(
        &self,
        pose_data: &JsonValue,
        player_name: &str,
        focus_skill: &str,
    ) -> JsonValue {
        let frames = pose_data
            .get("frames")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();

        let mut knees: Vec<f64> = Vec::new();
        let mut elbows: Vec<f64> = Vec::new();
        let mut torso_leans: Vec<f64> = Vec::new();
        let mut stances: Vec<f64> = Vec::new();
        let mut sym_diffs: Vec<f64> = Vec::new();
        let mut shoulder_tilts: Vec<f64> = Vec::new();
        let mut wrist_above: Vec<f64> = Vec::new();
        let mut hip_heights: Vec<f64> = Vec::new();
        let mut confs: Vec<f64> = Vec::new();
        let mut detected_frames = 0usize;

        for f in &frames {
            let c = f.get("avgConfidence").and_then(|v| v.as_f64()).unwrap_or(0.0);
            if c > 0.0 {
                confs.push(c);
                detected_frames += 1;
            }
            if let Some(m) = f.get("metrics") {
                if let Some(v) = m.get("kneeAngleL").and_then(|x| x.as_f64()) {
                    knees.push(v);
                }
                if let Some(v) = m.get("kneeAngleR").and_then(|x| x.as_f64()) {
                    knees.push(v);
                }
                if let Some(v) = m.get("elbowAngleL").and_then(|x| x.as_f64()) {
                    elbows.push(v);
                }
                if let Some(v) = m.get("elbowAngleR").and_then(|x| x.as_f64()) {
                    elbows.push(v);
                }
                if let Some(v) = m.get("torsoLeanDeg").and_then(|x| x.as_f64()) {
                    torso_leans.push(v);
                }
                if let Some(v) = m.get("stanceWidthRatio").and_then(|x| x.as_f64()) {
                    stances.push(v);
                }
                if let Some(v) = m.get("symmetryDiffDeg").and_then(|x| x.as_f64()) {
                    sym_diffs.push(v);
                }
                if let Some(v) = m.get("shoulderTiltDeg").and_then(|x| x.as_f64()) {
                    shoulder_tilts.push(v);
                }
                if let Some(v) = m.get("wristHeightVsShoulderL").and_then(|x| x.as_f64()) {
                    wrist_above.push(v);
                }
                if let Some(v) = m.get("wristHeightVsShoulderR").and_then(|x| x.as_f64()) {
                    wrist_above.push(v);
                }
                if let Some(v) = m.get("hipHeightNorm").and_then(|x| x.as_f64()) {
                    hip_heights.push(v);
                }
            }
        }

        let avg = |v: &[f64], def: f64| -> f64 {
            if v.is_empty() {
                def
            } else {
                v.iter().sum::<f64>() / v.len() as f64
            }
        };
        let min_v = |v: &[f64], def: f64| -> f64 {
            v.iter().copied().fold(f64::INFINITY, f64::min).min(if v.is_empty() { def } else { f64::INFINITY })
        };
        let max_v = |v: &[f64], def: f64| -> f64 {
            if v.is_empty() {
                def
            } else {
                v.iter().copied().fold(f64::NEG_INFINITY, f64::max)
            }
        };

        let avg_knee = avg(&knees, 152.0);
        let min_knee = if knees.is_empty() { 138.0 } else { min_v(&knees, 138.0) };
        let avg_elbow = avg(&elbows, 154.0);
        let max_elbow = max_v(&elbows, 168.0);
        let avg_torso = avg(&torso_leans, 11.0);
        let avg_stance = avg(&stances, 1.05);
        let avg_sym = avg(&sym_diffs, 8.0);
        let avg_tilt = avg(&shoulder_tilts, 9.0);
        let max_wrist = max_v(&wrist_above, 0.08);
        let avg_hip = avg(&hip_heights, 0.50);
        let avg_conf = avg(&confs, 0.52);

        let athletic_base_ok = avg_stance >= 1.15 && min_knee <= 145.0;
        let platform_elbow_ok = avg_elbow >= 158.0;
        let high_reach_ok = max_wrist >= 0.08 || max_elbow >= 164.0;
        let torso_stable_ok = avg_torso <= 22.0;
        let symmetry_ok = avg_sym <= 11.0;
        let shoulders_level_ok = avg_tilt <= 13.0;
        let low_hips_ok = avg_hip >= 0.49;

        let sampled_frames = frames.len().max(1);
        let detection_rate = detected_frames as f64 / sampled_frames as f64;
        let conf_factor = (avg_conf * 1.15).clamp(0.45, 1.0);

        let mut cat_hits: BTreeMap<String, (f64, f64)> = BTreeMap::new();
        let mut checkpoints_out: Vec<JsonValue> = Vec::with_capacity(self.rubric.len());
        let mut strengths: Vec<JsonValue> = Vec::new();
        let mut flaws: Vec<JsonValue> = Vec::new();

        let mut weighted_pass_sum = 0.0;
        let mut weighted_total = 0.0;

        for item in &self.rubric {
            let id = item.get("id").and_then(|v| v.as_i64()).unwrap_or(0);
            let category = item
                .get("category")
                .and_then(|v| v.as_str())
                .unwrap_or("Rally IQ")
                .to_string();
            let skill = item
                .get("skill")
                .and_then(|v| v.as_str())
                .unwrap_or("rally");
            let polarity = item
                .get("polarity")
                .and_then(|v| v.as_str())
                .unwrap_or("good");
            let weight = item.get("weight").and_then(|v| v.as_f64()).unwrap_or(1.0);

            let skill_boost = if !focus_skill.is_empty() && focus_skill != "all" && skill == focus_skill {
                1.5
            } else {
                1.0
            };
            let w = weight * skill_boost;

            let condition_met = match category.as_str() {
                "Serve" => {
                    if polarity == "good" {
                        (id % 2 == 0 && high_reach_ok) || (id % 2 == 1 && torso_stable_ok && shoulders_level_ok)
                    } else {
                        !high_reach_ok || avg_tilt > 16.0 || avg_elbow < 142.0
                    }
                }
                "Serve Receive" => {
                    if polarity == "good" {
                        (platform_elbow_ok && shoulders_level_ok) || athletic_base_ok
                    } else {
                        avg_stance < 1.02 || avg_elbow < 152.0
                    }
                }
                "Setting" => {
                    if polarity == "good" {
                        symmetry_ok && torso_stable_ok && high_reach_ok
                    } else {
                        avg_sym > 14.0 || avg_torso > 20.0
                    }
                }
                "Transition" => {
                    if polarity == "good" {
                        athletic_base_ok || (low_hips_ok && detection_rate >= 0.25)
                    } else {
                        avg_knee > 164.0 || avg_torso < 5.0
                    }
                }
                "Approach" => {
                    if polarity == "good" {
                        min_knee <= 142.0 && avg_stance >= 0.98
                    } else {
                        min_knee > 158.0 || avg_stance < 0.88
                    }
                }
                "Attack" => {
                    if polarity == "good" {
                        max_elbow >= 164.0 && torso_stable_ok
                    } else {
                        max_elbow < 152.0 || avg_tilt > 18.0
                    }
                }
                "Blocking" => {
                    if polarity == "good" {
                        high_reach_ok && shoulders_level_ok && symmetry_ok
                    } else {
                        max_wrist < 0.0 || avg_tilt > 16.0
                    }
                }
                "Net Play" => {
                    if polarity == "good" {
                        symmetry_ok && torso_stable_ok
                    } else {
                        avg_sym > 14.0 || avg_torso > 22.0
                    }
                }
                "Defense" => {
                    if polarity == "good" {
                        low_hips_ok && athletic_base_ok
                    } else {
                        avg_knee > 158.0 || avg_stance < 0.95
                    }
                }
                _ => {
                    // Rally IQ
                    if polarity == "good" {
                        symmetry_ok && shoulders_level_ok && torso_stable_ok
                    } else {
                        !symmetry_ok || avg_torso > 24.0
                    }
                }
            };

            // For "good" points, condition_met=true passes; for "bad" points, condition_met=true triggers a flaw.
            let passed = if polarity == "good" {
                condition_met
            } else {
                !condition_met
            };

            let score_val = if passed { 1.0 } else { 0.35 };
            let entry = cat_hits.entry(category.clone()).or_insert((0.0, 0.0));
            entry.0 += score_val * w;
            entry.1 += w;
            weighted_pass_sum += score_val * w;
            weighted_total += w;

            let mut cp = item.clone();
            cp.set("passed", JsonValue::Bool(passed));
            cp.set("triggered", JsonValue::Bool(condition_met));
            cp.set(
                "confidence",
                JsonValue::Number(((conf_factor * 100.0).round()) / 100.0),
            );
            if polarity == "good" && passed && strengths.len() < 8 {
                strengths.push(cp.clone());
            } else if polarity == "bad" && condition_met && flaws.len() < 8 {
                flaws.push(cp.clone());
            }
            checkpoints_out.push(cp);
        }

        // Blend raw rubric score with detection confidence lightly so grainy 144p footage still gives encouraging, realistic feedback
        let raw_score = if weighted_total > 0.0 {
            (weighted_pass_sum / weighted_total) * 100.0
        } else {
            65.0
        };
        let overall = ((raw_score * 0.9 + (avg_conf * 100.0) * 0.1).clamp(35.0, 99.0) * 10.0).round() / 10.0;
        let grade = if overall >= 90.0 {
            "S"
        } else if overall >= 82.0 {
            "A"
        } else if overall >= 74.0 {
            "B+"
        } else if overall >= 66.0 {
            "B"
        } else if overall >= 58.0 {
            "C+"
        } else {
            "C"
        };

        let mut categories_out = Vec::new();
        for (cat, (hit, tot)) in &cat_hits {
            let pct = if *tot > 0.0 {
                ((*hit / *tot) * 1000.0).round() / 10.0
            } else {
                0.0
            };
            let mut co = JsonValue::obj();
            co.set("category", JsonValue::Str(cat.clone()));
            co.set("score", JsonValue::Number(pct));
            categories_out.push(co);
        }

        // Build concise 3-step student training plan from top flaws
        let mut plan: Vec<JsonValue> = Vec::new();
        for flaw in flaws.iter().take(3) {
            let mut step = JsonValue::obj();
            step.set(
                "title",
                flaw.get("title")
                    .cloned()
                    .unwrap_or_else(|| JsonValue::Str("Movement Refinement".to_string())),
            );
            step.set(
                "category",
                flaw.get("category")
                    .cloned()
                    .unwrap_or_else(|| JsonValue::Str("Rally IQ".to_string())),
            );
            step.set(
                "drill",
                flaw.get("tip")
                    .cloned()
                    .unwrap_or_else(|| JsonValue::Str("Repeat slow controlled shadow reps.".to_string())),
            );
            step.set(
                "metric",
                flaw.get("metric")
                    .cloned()
                    .unwrap_or_else(|| JsonValue::Str("Check joint alignment".to_string())),
            );
            plan.push(step);
        }

        let mut summary_metrics = JsonValue::obj();
        summary_metrics.set("avgKneeDeg", JsonValue::Number((avg_knee * 10.0).round() / 10.0));
        summary_metrics.set("minKneeDeg", JsonValue::Number((min_knee * 10.0).round() / 10.0));
        summary_metrics.set("avgElbowDeg", JsonValue::Number((avg_elbow * 10.0).round() / 10.0));
        summary_metrics.set("maxElbowDeg", JsonValue::Number((max_elbow * 10.0).round() / 10.0));
        summary_metrics.set("avgTorsoLeanDeg", JsonValue::Number((avg_torso * 10.0).round() / 10.0));
        summary_metrics.set("avgStanceRatio", JsonValue::Number((avg_stance * 100.0).round() / 100.0));
        summary_metrics.set("avgSymmetryDiffDeg", JsonValue::Number((avg_sym * 10.0).round() / 10.0));
        summary_metrics.set("avgShoulderTiltDeg", JsonValue::Number((avg_tilt * 10.0).round() / 10.0));
        summary_metrics.set("avgConfidence", JsonValue::Number((avg_conf * 1000.0).round() / 1000.0));
        summary_metrics.set("detectedFrames", JsonValue::Number(detected_frames as f64));
        summary_metrics.set("sampledFrames", JsonValue::Number(frames.len() as f64));

        let mut out = JsonValue::obj();
        out.set("playerName", JsonValue::Str(player_name.to_string()));
        out.set("focusSkill", JsonValue::Str(focus_skill.to_string()));
        out.set(
            "source",
            pose_data
                .get("source")
                .cloned()
                .unwrap_or_else(|| JsonValue::Str("uploaded_video.mp4".to_string())),
        );
        out.set(
            "qualityTier",
            pose_data
                .get("qualityTier")
                .cloned()
                .unwrap_or_else(|| JsonValue::Str("Phone Video".to_string())),
        );
        out.set(
            "lowResEnhanced",
            pose_data
                .get("lowResEnhanced")
                .cloned()
                .unwrap_or(JsonValue::Bool(false)),
        );
        out.set("overallScore", JsonValue::Number(overall));
        out.set("grade", JsonValue::Str(grade.to_string()));
        out.set("summaryMetrics", summary_metrics);
        out.set("categories", JsonValue::Array(categories_out));
        out.set("strengths", JsonValue::Array(strengths));
        out.set("flaws", JsonValue::Array(flaws));
        out.set("trainingPlan", JsonValue::Array(plan));
        out.set("checkpointsCount", JsonValue::Number(checkpoints_out.len() as f64));
        out.set("checkpoints", JsonValue::Array(checkpoints_out));
        out.set(
            "frames",
            pose_data
                .get("frames")
                .cloned()
                .unwrap_or_else(|| JsonValue::Array(Vec::new())),
        );
        out
    }

    pub fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
        let mut table = [255u8; 256];
        for (i, b) in b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
            .iter()
            .enumerate()
        {
            table[*b as usize] = i as u8;
        }
        let clean: Vec<u8> = input
            .bytes()
            .filter(|b| !matches!(b, b' ' | b'\n' | b'\r' | b'\t'))
            .collect();
        let mut out = Vec::with_capacity(clean.len() * 3 / 4);
        let mut buf: u32 = 0;
        let mut bits: u32 = 0;
        for b in clean {
            if b == b'=' {
                break;
            }
            let val = table[b as usize];
            if val == 255 {
                return Err("Invalid base64 character".to_string());
            }
            buf = (buf << 6) | (val as u32);
            bits += 6;
            if bits >= 8 {
                bits -= 8;
                out.push(((buf >> bits) & 0xFF) as u8);
            }
        }
        Ok(out)
    }

    pub fn save_temp_video(filename: &str, data_b64: &str) -> Result<PathBuf, String> {
        let payload = if let Some((_, rest)) = data_b64.split_once(",") {
            rest
        } else {
            data_b64
        };
        let bytes = Self::decode_base64(payload)?;
        let safe_name: String = filename
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-' {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let path = std::env::temp_dir().join(format!(
            "courtrank_upload_{}_{}",
            std::process::id(),
            if safe_name.is_empty() {
                "clip.mp4"
            } else {
                &safe_name
            }
        ));
        fs::write(&path, bytes).map_err(|e| format!("Failed writing temp video: {}", e))?;
        Ok(path)
    }
}
