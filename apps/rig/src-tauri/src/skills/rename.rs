use super::{
    editor::{conflict, Document},
    error, hash, validate_name, Library, Result,
};
use std::fs;

fn renamed_markdown(text: &str, name: &str) -> Result<String> {
    let (bom, body) = text
        .strip_prefix('\u{feff}')
        .map_or(("", text), |body| ("\u{feff}", body));
    let newline = if body.contains("\r\n") { "\r\n" } else { "\n" };
    if body.lines().next().map(str::trim_end) != Some("---") {
        return Ok(format!(
            "{bom}---{newline}name: {name}{newline}---{newline}{newline}{body}"
        ));
    }
    let invalid = || error("frontmatter", "Invalid SKILL.md metadata");
    let mut lines = body.split_inclusive('\n');
    let start = lines.next().ok_or_else(invalid)?.len();
    let mut pos = start;
    let mut range = None;
    for line in lines {
        if line.trim_end() == "---" {
            let mut output = text.to_owned();
            let (from, to) = range.unwrap_or((start, start));
            output.replace_range(
                bom.len() + from..bom.len() + to,
                &format!("name: {name}{newline}"),
            );
            return Ok(output);
        }
        if let Some(value) = line.strip_prefix("name:") {
            if range.is_some() || value.trim().starts_with(['|', '>']) {
                return Err(invalid());
            }
            range = Some((pos, pos + line.len()));
        }
        pos += line.len();
    }
    Err(invalid())
}

impl Library {
    pub(super) fn rename(&self, name: &str, new: &str, expected: &str) -> Result<Document> {
        validate_name(new)?;
        if new.chars().count() > 64
            || new.split('-').any(|s| {
                s.is_empty() || !s.chars().all(|c| c.is_alphanumeric() && !c.is_uppercase())
            })
        {
            return Err(error("invalidPath", "Invalid skill name"));
        }
        let mut edits = self.writes.lock().map_err(|_| error("io", "Write lock"))?;
        let mut doc = self.read(name)?;
        if doc.receipt.revision != expected {
            return Err(conflict());
        }
        let current = self.root.join(name);
        let next = self.root.join(new);
        super::files::vacant(&next)?;
        let updated = renamed_markdown(&doc.content, new)?;
        let prior = self.history(name)?.bucket;
        let target = self.history.join(hash(
            next.parent()
                .ok_or_else(conflict)?
                .canonicalize()?
                .join(new)
                .join("SKILL.md")
                .to_string_lossy()
                .as_bytes(),
        ));
        let has_history = prior.try_exists()?;
        super::files::vacant(&target)?;
        fs::rename(&current, &next)?;
        if has_history {
            if let Err(e) = fs::rename(&prior, &target) {
                fs::rename(&next, &current)?;
                return Err(e.into());
            }
        }
        doc.path = next.join("SKILL.md");
        match Self::replace_checked(&doc, &updated, || self.file(new)) {
            Ok(receipt) => {
                edits.remove(name);
                doc.content = updated;
                doc.receipt = receipt;
                Ok(doc)
            }
            Err(cause) => {
                if has_history {
                    fs::rename(target, prior)?
                }
                fs::rename(next, current)?;
                Err(cause)
            }
        }
    }
}
