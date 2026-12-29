//! Markdown helpers and Obsidian-compatible conversion.

use crate::model::Note;
use crate::util::{iso_from_ms, slugify};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

const RESERVED_KEYS: [&str; 4] = ["title", "tags", "updated", "keystone_id"];

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ParsedObsidian {
    pub title: String,
    pub body: String,
    pub tags: Vec<String>,
    pub extra: BTreeMap<String, String>,
    pub keystone_id: Option<String>,
}

/// Escape a single-line YAML scalar. Plain words stay plain; anything risky is quoted.
fn yaml_scalar(value: &str) -> String {
    let needs_quotes = value.is_empty()
        || value.starts_with([' ', '-', '?', ':', ',', '[', ']', '{', '}', '#', '&', '*', '!', '|', '>', '@', '`', '\'', '"'])
        || value.ends_with(' ')
        || value.contains([':', '#', '\n', '\r', '"', '\'', '[', ']', '{', '}'])
        || value == "true"
        || value == "false"
        || value == "null";
    if needs_quotes {
        format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n").replace('\r', ""))
    } else {
        value.to_string()
    }
}

fn unquote(value: &str) -> String {
    let v = value.trim();
    if v.len() >= 2 && v.starts_with('"') && v.ends_with('"') {
        let inner = &v[1..v.len() - 1];
        let mut out = String::new();
        let mut chars = inner.chars();
        while let Some(c) = chars.next() {
            if c == '\\' {
                match chars.next() {
                    Some('n') => out.push('\n'),
                    Some('"') => out.push('"'),
                    Some('\\') => out.push('\\'),
                    Some(other) => {
                        out.push('\\');
                        out.push(other);
                    }
                    None => out.push('\\'),
                }
            } else {
                out.push(c);
            }
        }
        out
    } else if v.len() >= 2 && v.starts_with('\'') && v.ends_with('\'') {
        v[1..v.len() - 1].replace("''", "'")
    } else {
        v.to_string()
    }
}

fn yaml_tags(tags: &[String]) -> String {
    let items: Vec<String> = tags.iter().filter(|t| !t.trim().is_empty()).map(|t| yaml_scalar(t.trim())).collect();
    format!("[{}]", items.join(", "))
}

fn parse_tag_list(raw: &str) -> Vec<String> {
    let v = raw.trim();
    let inner = v.strip_prefix('[').and_then(|x| x.strip_suffix(']')).unwrap_or(v);
    inner
        .split(',')
        .map(|t| unquote(t).trim().trim_start_matches('#').to_string())
        .filter(|t| !t.is_empty())
        .collect()
}

/// Serialise a note to an Obsidian-friendly Markdown file.
pub fn note_to_markdown(note: &Note) -> String {
    let mut out = String::new();
    out.push_str("---\n");
    out.push_str(&format!("title: {}\n", yaml_scalar(&note.title)));
    // Frontmatter tags are the union of explicit tags and inline #tags, so the
    // file is canonical and a parse/serialise round-trip is byte-identical.
    let mut all_tags = note.tags.clone();
    for tag in extract_tags(&note.body) {
        if !all_tags.iter().any(|t| t.eq_ignore_ascii_case(&tag)) {
            all_tags.push(tag);
        }
    }
    out.push_str(&format!("tags: {}\n", yaml_tags(&all_tags)));
    out.push_str(&format!("updated: {}\n", iso_from_ms(note.updated_at)));
    out.push_str(&format!("keystone_id: {}\n", yaml_scalar(&note.id)));
    for (key, value) in &note.extra {
        if RESERVED_KEYS.contains(&key.as_str()) || key.trim().is_empty() {
            continue;
        }
        if value.contains('\n') {
            out.push_str(&format!("{key}:{value}\n"));
        } else {
            out.push_str(&format!("{key}: {}\n", yaml_scalar(value)));
        }
    }
    out.push_str("---\n\n");
    out.push_str(note.body.trim());
    out.push('\n');
    out
}

/// File name (without directory) for a note. Includes a short suffix when asked.
pub fn note_filename(note: &Note, disambiguator: Option<&str>) -> String {
    let base = slugify(&note.title);
    match disambiguator {
        Some(suffix) => format!("{base}-{suffix}.md"),
        None => format!("{base}.md"),
    }
}

/// Parse an Obsidian / plain Markdown file into note fields.
pub fn parse_obsidian_file(path: &str, content: &str) -> ParsedObsidian {
    let normalized = content.replace("\r\n", "\n").replace('\r', "\n");
    let mut title: Option<String> = None;
    let mut keystone_id: Option<String> = None;
    let mut tags: Vec<String> = Vec::new();
    let mut extra: BTreeMap<String, String> = BTreeMap::new();
    let mut body = normalized.as_str();

    if let Some(after_open) = normalized.strip_prefix("---\n") {
        if let Some(end_idx) = after_open.find("\n---\n").or_else(|| {
            if after_open.ends_with("\n---") {
                Some(after_open.len() - 4)
            } else {
                None
            }
        }) {
            let front = &after_open[..end_idx];
            body = &after_open[end_idx + 5..];
            let mut current_key: Option<String> = None;
            for line in front.lines() {
                if line.starts_with(' ') || line.starts_with('\t') {
                    // Indented YAML (nested list or map) belongs to the previous key.
                    if let Some(key) = &current_key {
                        if !RESERVED_KEYS.contains(&key.as_str()) {
                            let entry = extra.entry(key.clone()).or_default();
                            entry.push('\n');
                            entry.push_str(line);
                        }
                    }
                    continue;
                }
                if let Some(rest) = line.strip_prefix("- ") {
                    // Top-level YAML list item following `tags:`.
                    if current_key.as_deref() == Some("tags") {
                        let tag = unquote(rest).trim().trim_start_matches('#').to_string();
                        if !tag.is_empty() {
                            tags.push(tag);
                        }
                    } else if let Some(key) = &current_key {
                        extra.entry(key.clone()).or_default().push_str(&format!("\n- {}", rest.trim()));
                    }
                    continue;
                }
                if let Some((raw_key, raw_val)) = line.split_once(':') {
                    let key = raw_key.trim().to_string();
                    let val = raw_val.trim();
                    current_key = Some(key.clone());
                    match key.as_str() {
                        "title" => {
                            if !val.is_empty() {
                                title = Some(unquote(val));
                            }
                        }
                        "keystone_id" => {
                            if !val.is_empty() {
                                keystone_id = Some(unquote(val));
                            }
                        }
                        "tags" => {
                            if !val.is_empty() {
                                tags.extend(parse_tag_list(val));
                            }
                        }
                        "updated" => {}
                        _ => {
                            if !key.is_empty() {
                                extra.insert(key, unquote(val));
                            }
                        }
                    }
                }
            }
        }
    }

    // If no title in frontmatter, use the first H1 and remove it from the body.
    let mut body_lines: Vec<&str> = body.lines().collect();
    if title.is_none() {
        if let Some(pos) = body_lines.iter().position(|l| !l.trim().is_empty()) {
            let line = body_lines[pos].trim();
            if let Some(h1) = line.strip_prefix("# ") {
                title = Some(h1.trim().trim_end_matches('#').trim().to_string());
                body_lines.remove(pos);
            }
        }
    }
    let title = title.filter(|t| !t.trim().is_empty()).unwrap_or_else(|| {
        let file = path.rsplit('/').next().unwrap_or(path);
        let stem = file.strip_suffix(".md").unwrap_or(file).replace(['-', '_'], " ");
        let stem = stem.trim();
        if stem.is_empty() {
            "Untitled".into()
        } else {
            let mut chars = stem.chars();
            match chars.next() {
                Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
                None => "Untitled".into(),
            }
        }
    });

    let body = body_lines.join("\n").trim().to_string();
    let mut inline_tags = extract_tags(&body);
    let mut all_tags = Vec::new();
    for tag in tags.drain(..).chain(inline_tags.drain(..)) {
        let clean = tag.trim().trim_start_matches('#').to_string();
        if !clean.is_empty() && !all_tags.iter().any(|t: &String| t.eq_ignore_ascii_case(&clean)) {
            all_tags.push(clean);
        }
    }

    ParsedObsidian { title, body, tags: all_tags, extra, keystone_id }
}

/// Extract inline `#tags`. Skips headings and fenced code blocks.
pub fn extract_tags(text: &str) -> Vec<String> {
    let mut tags: Vec<String> = Vec::new();
    let mut in_fence = false;
    for line in text.lines() {
        let trimmed = line.trim_start();
        if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence {
            continue;
        }
        let chars: Vec<(usize, char)> = line.char_indices().collect();
        let mut i = 0;
        while i < chars.len() {
            let (byte_idx, ch) = chars[i];
            let prev_ok = if i == 0 {
                true
            } else {
                let prev = chars[i - 1].1;
                prev.is_whitespace() || matches!(prev, '(' | '[' | ',' | ';')
            };
            if ch == '#' && prev_ok {
                // Do not treat Markdown headings (##, or "# ") as tags.
                let next_is_alpha = chars.get(i + 1).map(|(_, c)| c.is_alphabetic()).unwrap_or(false);
                if next_is_alpha {
                    let mut end = byte_idx + 1;
                    let mut j = i + 1;
                    while j < chars.len() {
                        let (b, c) = chars[j];
                        if c.is_alphanumeric() || matches!(c, '_' | '-' | '/') {
                            end = b + c.len_utf8();
                            j += 1;
                        } else {
                            break;
                        }
                    }
                    let tag = line[byte_idx + 1..end].trim_end_matches(['/', '-']).to_lowercase();
                    if !tag.is_empty() && tag.len() <= 48 && !tags.contains(&tag) {
                        tags.push(tag);
                    }
                    i = j;
                    continue;
                }
            }
            i += 1;
        }
    }
    tags
}

/// Extract `[[wikilink]]` targets (without alias or heading anchor).
pub fn extract_wikilinks(text: &str) -> Vec<String> {
    let mut links: Vec<String> = Vec::new();
    let mut in_fence = false;
    for line in text.lines() {
        let trimmed = line.trim_start();
        if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence {
            continue;
        }
        let bytes = line.as_bytes();
        let mut i = 0;
        while i + 1 < bytes.len() {
            if bytes[i] == b'[' && bytes[i + 1] == b'[' {
                if let Some(rel_end) = line[i + 2..].find("]]" ) {
                    let inner = &line[i + 2..i + 2 + rel_end];
                    let target = inner.split('|').next().unwrap_or("").split('#').next().unwrap_or("").trim();
                    if !target.is_empty() && !links.iter().any(|l: &String| l.eq_ignore_ascii_case(target)) {
                        links.push(target.to_string());
                    }
                    i = i + 2 + rel_end + 2;
                    continue;
                }
            }
            i += 1;
        }
    }
    links
}

/// Case-insensitive title match helper used for backlinks.
pub fn link_matches_title(link: &str, title: &str) -> bool {
    link.trim().eq_ignore_ascii_case(title.trim())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rev::Rev;
    use crate::model::Note;

    fn sample_note() -> Note {
        Note {
            id: "note-abc".into(),
            title: "Cell biology: active recall".into(),
            body: "Mitochondria make **ATP**.\n\nSee [[Photosynthesis]] and [[Respiration|breathing]].\n\n#biology #paper-1".into(),
            folder: "biology".into(),
            tags: vec!["biology".into(), "unit-map".into()],
            extra: BTreeMap::from([("aliases".into(), "Cells".into())]),
            created_at: 1000,
            updated_at: 1_700_000_000_000,
            rev: Rev { wall_ms: 1, counter: 0, device_id: "t".into() },
            deleted: false,
        }
    }

    #[test]
    fn roundtrip_preserves_note() {
        let note = sample_note();
        let md = note_to_markdown(&note);
        let parsed = parse_obsidian_file("biology/cell-biology-active-recall.md", &md);
        assert_eq!(parsed.title, note.title);
        assert_eq!(parsed.body, note.body);
        assert_eq!(parsed.keystone_id.as_deref(), Some("note-abc"));
        assert!(parsed.tags.contains(&"unit-map".to_string()));
        assert!(parsed.tags.contains(&"paper-1".to_string()));
        assert_eq!(parsed.extra.get("aliases").map(String::as_str), Some("Cells"));
        // Serialising the parsed result again is byte-identical.
        let mut again = note.clone();
        again.title = parsed.title;
        again.body = parsed.body;
        again.tags = parsed.tags;
        again.extra = parsed.extra;
        assert_eq!(note_to_markdown(&again), md);
    }

    #[test]
    fn parses_plain_markdown_with_h1() {
        let parsed = parse_obsidian_file("vault/My Note.md", "# My Note\n\nSome text with #tag-one and a [[Link]].\n");
        assert_eq!(parsed.title, "My Note");
        assert_eq!(parsed.body, "Some text with #tag-one and a [[Link]].");
        assert_eq!(parsed.tags, vec!["tag-one".to_string()]);
        assert!(parsed.keystone_id.is_none());
    }

    #[test]
    fn title_falls_back_to_filename() {
        let parsed = parse_obsidian_file("folder/revise_this-topic.md", "Just body.\n");
        assert_eq!(parsed.title, "Revise this topic");
        assert_eq!(parsed.body, "Just body.");
    }

    #[test]
    fn extracts_links_and_ignores_headings_and_code() {
        let text = "# Heading\n## Sub\n[[Target One]] [[Target Two|alias]] [[Target One]] ![[Embed]] [[Page#Section]]\n```\n#not-a-tag [[Nope]]\n```\nReal #tag and (bracketed #other).";
        assert_eq!(extract_wikilinks(text), vec!["Target One", "Target Two", "Embed", "Page"]);
        let tags = extract_tags(text);
        assert_eq!(tags, vec!["tag", "other"]);
    }

    #[test]
    fn yaml_special_characters_roundtrip() {
        let mut note = sample_note();
        note.title = "Ratio: \"shared\" #1".into();
        note.extra.insert("cssclasses".into(), "\n  - wide\n  - exam".into());
        let md = note_to_markdown(&note);
        let parsed = parse_obsidian_file("x.md", &md);
        assert_eq!(parsed.title, "Ratio: \"shared\" #1");
        assert_eq!(parsed.body, note.body);
        assert_eq!(parsed.extra.get("cssclasses").unwrap().trim(), "- wide\n  - exam");
    }
}
