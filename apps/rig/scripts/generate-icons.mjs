import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Both the native tile and the compact browser icon use mark.svg.
const app = fileURLToPath(new URL('../', import.meta.url));
const icons = join(app, 'src-tauri/icons');
const docs = join(app, '../docs/public');
const temp = mkdtempSync(join(tmpdir(), 'rig-icons-'));

function generate(source, output) {
  execFileSync('tauri', ['icon', join(icons, source), '--output', output], {
    cwd: app,
    stdio: 'inherit',
  });
}

try {
  generate('manifest.json', icons);
  for (const ext of ['png', 'icns']) {
    copyFileSync(join(icons, `icon.${ext}`), join(icons, `dev_icon.${ext}`));
  }
  // Keep the face large and legible even at 16px.
  generate('mark.svg', temp);
  copyFileSync(join(temp, 'icon.ico'), join(app, 'src/app/favicon.ico'));
  copyFileSync(join(temp, 'icon.ico'), join(docs, 'favicon.ico'));
  copyFileSync(join(temp, 'icon.png'), join(docs, 'icon.png'));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
