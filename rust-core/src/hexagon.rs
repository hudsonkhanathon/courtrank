use std::f64::consts::PI;
use std::fmt::Write;

use crate::json::JsonValue;

pub struct AxisMeta {
    pub key: &'static str,
    pub label: &'static str,
}

pub struct HexOptions<'a> {
    pub axes: &'a [AxisMeta],
    pub primary_stats: &'a JsonValue,
    pub primary_color: &'a str,
    pub primary_fill: &'a str,
    pub secondary_stats: Option<&'a JsonValue>,
    pub secondary_color: &'a str,
    pub secondary_fill: &'a str,
    pub growth_keys: &'a [String],
    pub compact: bool,
}

#[derive(Copy, Clone)]
struct Point {
    x: f64,
    y: f64,
    angle: f64,
}

fn polar_point(cx: f64, cy: f64, radius: f64, index: usize, total: usize) -> Point {
    let angle = (-PI / 2.0) + ((index as f64) * (2.0 * PI)) / (total as f64);
    Point {
        x: cx + radius * angle.cos(),
        y: cy + radius * angle.sin(),
        angle,
    }
}

fn points_string(pts: &[Point]) -> String {
    let mut s = String::with_capacity(pts.len() * 14);
    for (i, pt) in pts.iter().enumerate() {
        if i > 0 {
            s.push(' ');
        }
        let _ = write!(s, "{:.1},{:.1}", pt.x, pt.y);
    }
    s
}

pub fn format_score(num: f64) -> String {
    let n = (num * 10.0).round() / 10.0;
    if (n - n.trunc()).abs() < 1e-6 {
        format!("{}", n.round() as i64)
    } else {
        format!("{:.1}", n)
    }
}

pub fn get_encouraging_rank(total_out_of_60: f64) -> (&'static str, &'static str) {
    if total_out_of_60 >= 51.0 {
        ("S", "Top Tier")
    } else if total_out_of_60 >= 45.0 {
        ("A", "All-Around")
    } else if total_out_of_60 >= 38.0 {
        ("B+", "Strong Core")
    } else if total_out_of_60 >= 30.0 {
        ("B", "Steady")
    } else {
        ("R", "Developing")
    }
}

pub fn escape_xml(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            c => out.push(c),
        }
    }
    out
}

pub fn render_hexagon_svg(opts: &HexOptions) -> String {
    let width: f64 = if opts.compact { 380.0 } else { 450.0 };
    let height: f64 = if opts.compact { 316.0 } else { 356.0 };
    let cx = width / 2.0;
    let cy = height / 2.0 + 2.0;
    let max_r: f64 = if opts.compact { 84.0 } else { 104.0 };

    let mut svg = String::with_capacity(3200);
    let _ = write!(
        svg,
        "<svg class=\"eyecatch-hex-svg\" viewBox=\"0 0 {} {}\" role=\"img\" aria-label=\"1 to 10 skill hexagon\">",
        width as i32, height as i32
    );

    let rings = [2.0_f64, 4.0, 6.0, 8.0, 10.0];
    for &r_val in &rings {
        let r = (r_val / 10.0) * max_r;
        let pts: Vec<Point> = (0..6).map(|idx| polar_point(cx, cy, r, idx, 6)).collect();
        let is_outer = (r_val - 10.0).abs() < 1e-6;
        let stroke = if is_outer {
            "var(--hex-ring-outer)"
        } else {
            "var(--hex-ring-inner)"
        };
        let fill = if is_outer {
            "var(--hex-outer-fill)"
        } else {
            "none"
        };
        let _ = write!(
            svg,
            "<polygon points=\"{}\" fill=\"{}\" stroke=\"{}\" stroke-width=\"{}\" />",
            points_string(&pts),
            fill,
            stroke,
            if is_outer { "1.2" } else { "1" }
        );
    }

    for idx in 0..6 {
        let outer = polar_point(cx, cy, max_r, idx, 6);
        let _ = write!(
            svg,
            "<line x1=\"{}\" y1=\"{}\" x2=\"{:.1}\" y2=\"{:.1}\" stroke=\"var(--hex-ring-inner)\" stroke-width=\"1\" />",
            cx, cy, outer.x, outer.y
        );
    }

    for &r_val in &rings {
        let y = cy - (r_val / 10.0) * max_r + 3.0;
        let _ = write!(
            svg,
            "<text x=\"{:.1}\" y=\"{:.1}\" fill=\"var(--hex-tick)\" font-size=\"10\" font-weight=\"500\" font-family=\"-apple-system, BlinkMacSystemFont, sans-serif\">{}</text>",
            cx + 5.0,
            y,
            r_val as i32
        );
    }

    if let Some(sec) = opts.secondary_stats {
        let sec_pts: Vec<Point> = opts
            .axes
            .iter()
            .enumerate()
            .map(|(idx, ax)| {
                let v = sec
                    .get(ax.key)
                    .and_then(|x| x.as_f64())
                    .unwrap_or(0.0)
                    .clamp(0.0, 10.0);
                polar_point(cx, cy, (v / 10.0) * max_r, idx, 6)
            })
            .collect();
        let _ = write!(
            svg,
            "<polygon points=\"{}\" fill=\"{}\" stroke=\"{}\" stroke-width=\"2\" stroke-dasharray=\"4 3\" stroke-linejoin=\"miter\" />",
            points_string(&sec_pts),
            escape_xml(opts.secondary_fill),
            escape_xml(opts.secondary_color)
        );
        for pt in &sec_pts {
            let _ = write!(
                svg,
                "<rect x=\"{:.1}\" y=\"{:.1}\" width=\"5\" height=\"5\" fill=\"{}\" />",
                pt.x - 2.5,
                pt.y - 2.5,
                escape_xml(opts.secondary_color)
            );
        }
    }

    let pri_pts: Vec<Point> = opts
        .axes
        .iter()
        .enumerate()
        .map(|(idx, ax)| {
            let v = opts
                .primary_stats
                .get(ax.key)
                .and_then(|x| x.as_f64())
                .unwrap_or(0.0)
                .clamp(0.0, 10.0);
            polar_point(cx, cy, (v / 10.0) * max_r, idx, 6)
        })
        .collect();

    let _ = write!(
        svg,
        "<polygon points=\"{}\" fill=\"{}\" stroke=\"{}\" stroke-width=\"2.25\" stroke-linejoin=\"miter\" />",
        points_string(&pri_pts),
        escape_xml(opts.primary_fill),
        escape_xml(opts.primary_color)
    );

    for (idx, pt) in pri_pts.iter().enumerate() {
        let is_growth = opts.growth_keys.iter().any(|k| k == opts.axes[idx].key);
        let dot_fill = if is_growth {
            "var(--accent-sky)"
        } else {
            opts.primary_color
        };
        let _ = write!(
            svg,
            "<rect x=\"{:.1}\" y=\"{:.1}\" width=\"6\" height=\"6\" fill=\"{}\" stroke=\"var(--bg-card)\" stroke-width=\"1.25\" />",
            pt.x - 3.0,
            pt.y - 3.0,
            escape_xml(dot_fill)
        );
    }

    let label_offset: f64 = if opts.compact { 22.0 } else { 27.0 };
    let label_fs = if opts.compact { "12" } else { "13" };
    let score_fs = if opts.compact { "12.5" } else { "13.5" };

    for (idx, ax) in opts.axes.iter().enumerate() {
        let pt = polar_point(cx, cy, max_r + label_offset, idx, 6);
        let val = opts
            .primary_stats
            .get(ax.key)
            .and_then(|x| x.as_f64())
            .unwrap_or(0.0);
        let sec_val = opts
            .secondary_stats
            .and_then(|sec| sec.get(ax.key).and_then(|x| x.as_f64()));
        let is_growth = opts.growth_keys.iter().any(|k| k == ax.key);

        let anchor = if pt.angle.cos() > 0.25 {
            "start"
        } else if pt.angle.cos() < -0.25 {
            "end"
        } else {
            "middle"
        };

        let y_shift: f64 = if idx == 0 {
            -6.0
        } else if idx == 3 {
            8.0
        } else {
            0.0
        };

        let label_color = if is_growth {
            "var(--accent-sky)"
        } else {
            "var(--text-primary)"
        };
        let score_color = if is_growth {
            "var(--accent-sky)".to_string()
        } else {
            escape_xml(opts.primary_color)
        };

        let mut sec_badge = String::new();
        if let Some(sv) = sec_val {
            let _ = write!(
                sec_badge,
                " <tspan fill=\"{}\" font-size=\"11.5\" font-weight=\"500\">/ {}</tspan>",
                escape_xml(opts.secondary_color),
                format_score(sv)
            );
        }

        let _ = write!(
            svg,
            "<g class=\"hex-vertex-label\"><text x=\"{:.1}\" y=\"{:.1}\" text-anchor=\"{}\" fill=\"{}\" font-size=\"{}\" font-weight=\"600\" font-family=\"-apple-system, BlinkMacSystemFont, sans-serif\">{}</text><text x=\"{:.1}\" y=\"{:.1}\" text-anchor=\"{}\" fill=\"{}\" font-size=\"{}\" font-weight=\"600\" font-family=\"-apple-system, BlinkMacSystemFont, sans-serif\">{}{}</text></g>",
            pt.x,
            pt.y + y_shift - 4.0,
            anchor,
            label_color,
            label_fs,
            escape_xml(ax.label),
            pt.x,
            pt.y + y_shift + 13.0,
            anchor,
            score_color,
            score_fs,
            format_score(val),
            sec_badge
        );
    }

    svg.push_str("</svg>");
    svg
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::stats::PHYSICAL_AXES;

    #[test]
    fn renders_square_vertices_without_circles() {
        let mut stats = JsonValue::obj();
        for ax in &PHYSICAL_AXES {
            stats.set(ax.key, JsonValue::Number(8.0));
        }
        let svg = render_hexagon_svg(&HexOptions {
            axes: &PHYSICAL_AXES,
            primary_stats: &stats,
            primary_color: "#E56324",
            primary_fill: "rgba(229,99,36,0.16)",
            secondary_stats: None,
            secondary_color: "#0D9488",
            secondary_fill: "rgba(13,148,136,0.15)",
            growth_keys: &[],
            compact: false,
        });
        assert!(svg.contains("<rect "));
        assert!(!svg.contains("<circle"));
        assert!(!svg.to_lowercase().contains("gradient"));
        assert!(svg.contains("stroke-linejoin=\"miter\""));
    }
}
