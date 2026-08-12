import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? 'dist');
const maxFiles = 20_000;
const maxFileBytes = 25 * 1024 * 1024;
const textExtensions = new Set(['.css', '.html', '.js', '.json', '.webmanifest', '.xml']);
const files = [];
const staleBasePathFiles = [];
const forbiddenOutputPaths = [
  'roked/8.html',
  'assets/upload/images/zt-hero-fixed-ball-valve'
];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else {
      files.push(fullPath);
    }
  }
}

if (!fs.existsSync(path.join(root, 'index.html'))) {
  throw new Error(`Cloudflare Pages output is missing ${path.join(root, 'index.html')}`);
}

walk(root);

for (const file of files) {
  if (!textExtensions.has(path.extname(file).toLowerCase())) continue;
  if (fs.readFileSync(file, 'utf8').includes('/ztovalue/')) {
    staleBasePathFiles.push(path.relative(root, file).replaceAll('\\', '/'));
  }
}

const largest = files
  .map((file) => ({ file, bytes: fs.statSync(file).size }))
  .sort((a, b) => b.bytes - a.bytes)[0];
const oversized = files
  .map((file) => ({ file, bytes: fs.statSync(file).size }))
  .filter(({ bytes }) => bytes > maxFileBytes)
  .map(({ file, bytes }) => ({
    path: path.relative(root, file).replaceAll('\\', '/'),
    bytes
  }));

const result = {
  root,
  files: files.length,
  maxFiles,
  largestFile: largest ? path.relative(root, largest.file).replaceAll('\\', '/') : null,
  largestFileBytes: largest?.bytes ?? 0,
  maxFileBytes,
  staleBasePathFiles,
  oversized,
  forbiddenOutputPaths: forbiddenOutputPaths.filter((relativePath) =>
    fs.existsSync(path.join(root, ...relativePath.split('/')))
  )
};

if (
  files.length > maxFiles ||
  staleBasePathFiles.length ||
  oversized.length ||
  result.forbiddenOutputPaths.length
) {
  console.error(JSON.stringify(result, null, 2));
  process.exit(1);
}

console.log(JSON.stringify(result, null, 2));
