//! Small dependency-free helpers shared by the core.

pub const MINUTE_MS: u64 = 60_000;
pub const HOUR_MS: u64 = 3_600_000;
pub const DAY_MS: u64 = 86_400_000;

pub fn hex_encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out
}

pub fn hex_decode(input: &str) -> Result<Vec<u8>, String> {
    let bytes = input.as_bytes();
    if bytes.len() % 2 != 0 {
        return Err("hex string must have an even length".into());
    }
    let val = |c: u8| -> Result<u8, String> {
        match c {
            b'0'..=b'9' => Ok(c - b'0'),
            b'a'..=b'f' => Ok(c - b'a' + 10),
            b'A'..=b'F' => Ok(c - b'A' + 10),
            _ => Err("invalid hex digit".into()),
        }
    };
    let mut out = Vec::with_capacity(bytes.len() / 2);
    for pair in bytes.chunks(2) {
        out.push((val(pair[0])? << 4) | val(pair[1])?);
    }
    Ok(out)
}

/// Make a safe file-name / id fragment from arbitrary text.
pub fn slugify(input: &str) -> String {
    let mut out = String::new();
    let mut dash = false;
    for ch in input.chars() {
        if ch.is_ascii_alphanumeric() {
            if dash && !out.is_empty() {
                out.push('-');
            }
            dash = false;
            out.push(ch.to_ascii_lowercase());
        } else if ch.is_alphabetic() {
            // Preserve non-Latin scripts instead of dropping them.
            if dash && !out.is_empty() {
                out.push('-');
            }
            dash = false;
            out.push(ch);
        } else {
            dash = true;
        }
        if out.len() >= 64 {
            break;
        }
    }
    while out.ends_with('-') {
        out.pop();
    }
    if out.is_empty() {
        "untitled".to_string()
    } else {
        out
    }
}

/// Human-readable duration for a scheduling interval.
pub fn format_interval(ms: u64) -> String {
    let minutes = ms / MINUTE_MS;
    if minutes < 1 {
        return "<1m".into();
    }
    if minutes < 60 {
        return format!("{minutes}m");
    }
    let hours = minutes / 60;
    if hours < 24 {
        let rem = minutes % 60;
        return if rem == 0 { format!("{hours}h") } else { format!("{hours}h {rem}m") };
    }
    let days = hours / 24;
    if days < 30 {
        return format!("{days}d");
    }
    if days < 365 {
        let months = days as f64 / 30.0;
        return format!("{months:.1}mo");
    }
    format!("{:.1}y", days as f64 / 365.0)
}

fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

fn date_parts(ms: u64) -> (i64, u32, u32, u32, u32, u32) {
    let total_secs = ms / 1000;
    let days = (total_secs / 86_400) as i64;
    let secs = total_secs % 86_400;
    let (y, m, d) = civil_from_days(days);
    (y, m, d, (secs / 3600) as u32, ((secs % 3600) / 60) as u32, (secs % 60) as u32)
}

/// UTC timestamp in ISO-8601 form, used in Obsidian frontmatter.
pub fn iso_from_ms(ms: u64) -> String {
    let (y, m, d, hh, mm, ss) = date_parts(ms);
    format!("{y:04}-{m:02}-{d:02}T{hh:02}:{mm:02}:{ss:02}Z")
}

/// Local calendar date (`YYYY-MM-DD`).
/// `tz_offset_minutes` follows JavaScript `Date.getTimezoneOffset()`:
/// minutes to add to local time to get UTC (e.g. UTC+1 → -60).
pub fn local_date_key(ms: u64, tz_offset_minutes: i32) -> String {
    let local = ms as i64 - tz_offset_minutes as i64 * 60_000;
    let local = if local < 0 { 0 } else { local as u64 };
    let (y, m, d, ..) = date_parts(local);
    format!("{y:04}-{m:02}-{d:02}")
}

/// Remove simple HTML tags from imported Anki fields.
pub fn strip_basic_html(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    let mut chars = input.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '<' {
            let mut look = chars.clone();
            if let Some(next) = look.next() {
                if next == '/' || next.is_ascii_alphabetic() || next == '!' {
                    // Check that a closing '>' exists to avoid eating maths like "x < 3".
                    if chars.clone().any(|x| x == '>') {
                        in_tag = true;
                        let lower: String = std::iter::once(next).chain(look.take(8)).collect::<String>().to_lowercase();
                        if lower.starts_with("br") || lower.starts_with("/p") || lower.starts_with("/div") {
                            out.push('\n');
                        }
                        continue;
                    }
                }
            }
        }
        if in_tag {
            if c == '>' {
                in_tag = false;
            }
            continue;
        }
        out.push(c);
    }
    let decoded = out
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'");
    decoded.trim().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugify_is_safe() {
        assert_eq!(slugify("Cell biology — active recall!"), "cell-biology-active-recall");
        assert_eq!(slugify("   "), "untitled");
        assert_eq!(slugify("Cambridge National in IT"), "cambridge-national-in-it");
    }

    #[test]
    fn iso_and_local_date() {
        assert_eq!(iso_from_ms(0), "1970-01-01T00:00:00Z");
        // 2026-12-21T16:00:00Z
        assert_eq!(iso_from_ms(1_797_868_800_000), "2026-12-21T16:00:00Z");
        assert_eq!(local_date_key(1_797_868_800_000, 0), "2026-12-21");
        assert_eq!(local_date_key(1_797_868_800_000, -60), "2026-12-21");
        // 23:30 UTC is next day in UTC+1
        assert_eq!(local_date_key(1_797_895_800_000, -60), "2026-12-22");
    }

    #[test]
    fn interval_labels() {
        assert_eq!(format_interval(30_000), "<1m");
        assert_eq!(format_interval(10 * MINUTE_MS), "10m");
        assert_eq!(format_interval(2 * HOUR_MS + 5 * MINUTE_MS), "2h 5m");
        assert_eq!(format_interval(4 * DAY_MS), "4d");
        assert_eq!(format_interval(75 * DAY_MS), "2.5mo");
    }

    #[test]
    fn html_is_stripped_safely() {
        assert_eq!(strip_basic_html("<div>Water<br>H<sub>2</sub>O</div>"), "Water\nH2O");
        assert_eq!(strip_basic_html("x < 3 and y &gt; 2"), "x < 3 and y > 2");
    }

    #[test]
    fn hex_roundtrip() {
        let data = [0u8, 15, 16, 255];
        assert_eq!(hex_decode(&hex_encode(&data)).unwrap(), data);
        assert!(hex_decode("zz").is_err());
    }
}
