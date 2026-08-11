import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');

function run(script, args = []) {
  const result = spawnSync(process.execPath, [path.join(scriptDir, script), ...args], {
    cwd: root,
    stdio: 'inherit'
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('build-site.mjs');
run('check-links.mjs', ['dist', '/ztovalue/']);
run('build-site.mjs', ['--base-path=/']);
run('validate-cloudflare-pages.mjs', ['dist']);
