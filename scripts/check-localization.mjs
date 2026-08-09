import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const sourceRoots = [
  path.join(root, 'src', 'pages'),
  path.join(root, 'src', 'scripts', 'legacy', 'animations.aboutc1bc.js'),
  path.join(root, 'src', 'scripts', 'legacy', 'script81c6.js')
];
const forbidden = [
  /ROKE/i,
  /BHS\s*Rus/i,
  /roke-fittings\.ru/i,
  /\+7\s*495/,
  /俄罗斯·莫斯科/,
  /科学大道/
];

function collect(target) {
  if (!fs.existsSync(target)) return [];
  const stat = fs.statSync(target);
  if (stat.isFile()) return [target];
  return fs.readdirSync(target, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(target, entry.name);
    return entry.isDirectory() ? collect(child) : [child];
  });
}

const files = sourceRoots.flatMap(collect).filter((file) => /\.(?:html|js)$/.test(file));
const failures = [];

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  for (const pattern of forbidden) {
    if (pattern.test(text)) failures.push(`${path.relative(root, file)} contains ${pattern}`);
  }
  const isHtmlDocument = file.endsWith('.html') && /<!doctype\s+html|<html[\s>]/i.test(text);
  if (isHtmlDocument && !/<html[^>]+lang="zh-CN"/i.test(text)) {
    failures.push(`${path.relative(root, file)} does not declare lang="zh-CN"`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(`Localization check OK: ${files.length} source files contain no legacy ROKE identity.`);
