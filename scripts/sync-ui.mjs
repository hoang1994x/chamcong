// Đồng bộ nguồn UI dùng chung (packages/ui) sang 2 FE.
// Nguồn chuẩn: packages/ui/src/components/ui/*.tsx  (+ packages/ui/theme.css)
// Chạy: node scripts/sync-ui.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'packages/ui/src/components/ui');
const targets = ['frontend', 'frontend-request']
  .map((d) => path.join(root, d, 'src/components/ui'))
  .filter((t) => fs.existsSync(path.join(t, '..', '..', '..', 'components.json')));

for (const t of targets) {
  fs.mkdirSync(t, { recursive: true });
  let n = 0;
  for (const f of fs.readdirSync(src)) {
    if (!f.endsWith('.tsx') && !f.endsWith('.ts')) continue;
    fs.copyFileSync(path.join(src, f), path.join(t, f));
    n += 1;
  }
  console.log(`synced ${n} files -> ${path.relative(root, t)}`);
}
