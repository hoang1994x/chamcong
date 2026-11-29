import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const replacements = [
  {
    file: 'node_modules/node-zklib/zklibtcp.js',
    patterns: ['const timeout = 10000'],
    replacement: 'const timeout = this.timeout || 10000',
  },
  {
    file: 'node_modules/node-zklib/zklibudp.js',
    patterns: ['const timeout = 10000', 'const timeout = 3000'],
    replacement: 'const timeout = this.timeout || 3000',
  },
];

for (const entry of replacements) {
  const filePath = resolve(entry.file);

  if (!existsSync(filePath)) {
    console.warn(`[patch-node-zklib-timeout] Skipped missing file: ${entry.file}`);
    continue;
  }

  const content = readFileSync(filePath, 'utf8');

  if (content.includes(entry.replacement)) {
    console.log(`[patch-node-zklib-timeout] Already patched: ${entry.file}`);
    continue;
  }

  const pattern = entry.patterns.find((candidate) => content.includes(candidate));

  if (!pattern) {
    throw new Error(`Patch marker not found in ${entry.file}`);
  }

  writeFileSync(
    filePath,
    content.replace(pattern, entry.replacement),
    'utf8',
  );
  console.log(`[patch-node-zklib-timeout] Patched: ${entry.file}`);
}
