# Rig

<p align="center">
  <img src="apps/rig/src-tauri/icons/icon.png" alt="Rig" width="112" />
</p>

<p align="center">
  <strong>Your agent skills, in one place.</strong><br />
  A local-first macOS editor for reading, revising, and restoring AI skills.
</p>

<p align="center">
  <a href="https://github.com/builder-mafia/rig/releases/latest">Download for macOS</a>
  ·
  <a href="https://github.com/builder-mafia/rig/actions/workflows/ci.yml">CI</a>
  ·
  <a href="https://github.com/builder-mafia/rig/blob/main/LICENSE">GPL-3.0</a>
</p>

## Working with skills

Rig lists `~/.agents/skills/<name>/SKILL.md` on your Mac. It reads folder names
and file metadata first, then opens the selected document. Nested packages,
symlinks, hidden directories, projects and provider-specific paths are excluded.

- Search your skills by folder name with Command+F.
- Edit the plain text directly. Use the book button to preview Markdown.
- Copy Markdown or the file path, reveal the file in Finder, or open it in
  an installed editor. Share copies an installation prompt for the document.
- Open History to compare an earlier version with the current text side by
  side or in a single column. You can restore or delete a saved version.
- Explore skills searches skills.sh. Review the source, included paths and
  available checks before installing. Rig writes the reviewed package to a
  new directory without running scripts or replacing an existing folder.

## Saving and history

Rig saves after 500 ms of inactivity or 2 seconds of continuous input.
It waits for text composition to finish. Command+S and switching skills
flush pending edits. External changes trigger a conflict before replacement.

The first save in an editing session checkpoints the previous document.
Switching skills, pausing for a minute or editing for ten minutes starts
another session. Rig keeps up to 100 compressed revisions or 20 MiB per
skill in `~/.rig/history`, reusing identical contents. Restoring a version
backs up the current document first and keeps supporting files intact.
Older whole-folder history remains readable.

## Get started

1. Download the signed Apple Silicon build from
   [GitHub Releases](https://github.com/builder-mafia/rig/releases/latest).
2. Open the `.dmg` and drag **Rig** into Applications.
3. Launch Rig. Choose a local skill or open **Explore skills**.
4. Use **Check for updates** to check GitHub Releases for signed updates.

## Development

### Requirements

- macOS
- Node.js 20+
- pnpm 9.6
- Rust stable
- Xcode Command Line Tools

### Run locally

```sh
pnpm install

# Tauri desktop app at localhost:3000
pnpm dev:app

# Website and docs at localhost:3001
pnpm dev:doc
```

### Verify changes

```sh
pnpm --filter @allin/ui build
pnpm --filter @allin/utils build
pnpm --filter desktop-app check-ts
pnpm --filter desktop-app test
pnpm --filter desktop-app lint
pnpm --filter docs build
cargo test --manifest-path apps/rig/src-tauri/Cargo.toml
```

Pull requests and pushes to `main` run the same web and Rust checks in GitHub
Actions. Vercel deploys the website after changes reach `main`.

## Releases

Tagged releases are built for Apple Silicon, signed with a Developer ID
certificate, notarized by Apple, and published with Tauri updater artifacts.
Versions use the Korea Standard Time release date in `YY.MDD.R` format; for
example, `v26.804.1` is the first release made on August 4, 2026.
See [the release guide](.github/RELEASE.md) for the required secrets and version
workflow.

## License

Rig is licensed under [GPL-3.0](LICENSE).
