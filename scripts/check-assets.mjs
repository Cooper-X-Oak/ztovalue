import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const maxFileSize = 100 * 1024 * 1024;

function fail(message) {
  throw new Error(message);
}

function requireFile(relativePath) {
  const file = path.join(root, relativePath);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    fail(`Missing required file: ${relativePath}`);
  }
  const size = fs.statSync(file).size;
  if (size === 0) fail(`Empty required file: ${relativePath}`);
  if (size >= maxFileSize) fail(`File exceeds GitHub 100 MB limit: ${relativePath}`);
  return file;
}

function walkFiles(directory) {
  const files = [];
  if (!fs.existsSync(directory)) return files;

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

const heroSequencePath = path.join('public', 'assets', 'upload', 'images', 'zt-hero-fixed-ball-valve-v3');
const heroDir = path.join(root, heroSequencePath);
const heroFrames = fs.readdirSync(heroDir).filter((name) => name.endsWith('.avif')).sort();
if (heroFrames.length !== 240) {
  fail(`Expected 240 hero frames, found ${heroFrames.length}`);
}

for (let frame = 1; frame <= 240; frame += 1) {
  const expected = `${String(frame).padStart(4, '0')}.avif`;
  if (heroFrames[frame - 1] !== expected) fail(`Missing hero frame ${expected}`);
  requireFile(path.join(heroSequencePath, expected));
}

const motionAuthorityFile = requireFile('public/assets/hero/roke-scroll-motion-authority-v1.json');
const frameMapFile = requireFile('public/assets/hero/ztovalve-hero-frame-map-v1.json');
const motionAuthority = JSON.parse(fs.readFileSync(motionAuthorityFile, 'utf8'));
const frameMapAuthority = JSON.parse(fs.readFileSync(frameMapFile, 'utf8'));

if (motionAuthority.schema !== 'roke-scroll-motion-authority/v1') {
  fail('Invalid ROKE scroll-motion authority schema');
}
if (frameMapAuthority.schema !== 'hero-frame-map/v1' || frameMapAuthority.frameCount !== 240) {
  fail('Invalid Hero frame-map authority schema');
}
if (!Array.isArray(frameMapAuthority.publicToSource) || frameMapAuthority.publicToSource.length !== 240) {
  fail('Hero frame-map must contain 240 entries');
}
for (let frame = 0; frame < frameMapAuthority.publicToSource.length; frame += 1) {
  const sourceFrame = frameMapAuthority.publicToSource[frame];
  if (!Number.isInteger(sourceFrame) || sourceFrame < 0 || sourceFrame >= 240) {
    fail(`Invalid Hero frame-map entry at F${frame}`);
  }
  if (frame > 0 && sourceFrame < frameMapAuthority.publicToSource[frame - 1]) {
    fail(`Hero frame-map reverses direction at F${frame}`);
  }
}
if (
  frameMapAuthority.publicToSource[0] !== 0
  || frameMapAuthority.publicToSource[228] !== 228
  || frameMapAuthority.publicToSource[239] !== 239
) {
  fail('Hero frame-map endpoints do not match the approved F0/F228/F239 contract');
}

requireFile('public/assets/hero/fixed-ball-valve-mobile-fallback.png');
requireFile('public/assets/hero/ztovalve-hero-roke-ball-valve-v1-poster.png');
requireFile('public/assets/hero/ztovalve-hero-roke-ball-valve-v1-poster.avif');
requireFile('public/assets/hero/ztovalve-hero-roke-ball-valve-v1-manifest.json');
requireFile('public/assets/hero/ztovalve-hero-poster-desktop.png');
requireFile('public/assets/hero/ztovalve-hero-poster-mobile-4x3.png');
requireFile('public/assets/hero/ztovalve-hero-poster-desktop.avif');
requireFile('public/assets/hero/ztovalve-hero-poster-mobile-4x3.avif');
requireFile('public/assets/hero/ztovalve-hero-240-short-gop.mp4');
requireFile('public/assets/hero/ztovalve-hero-240-alpha.webm');
requireFile('public/assets/hero/ztovalve-hero-240-asset-manifest.json');
requireFile('public/assets/upload/iblock/7b2/1lomd3e7eftm83ocnj3iyqy2978cz7to.glb');
requireFile('public/assets/upload/iblock/4da/0q73zvtq6ngmvx87pgsco61m30gd9q2r.glb');
requireFile('src/styles/legacy/template.css');
requireFile('src/scripts/legacy/animations.homefbd5.js');
requireFile('src/scripts/legacy/script81c6.js');
requireFile('src/pages/index.html');
requireFile('src/pages/catalog/index.html');

for (const asset of [
  'public/assets/downloads/ztovalve-product-catalog-2023.pdf',
  'public/assets/downloads/ztovalve-vacuum-valves-2025.pdf',
  'public/assets/downloads/ztovalve-fixed-ball-valve-10k-150lb.pdf',
  'public/assets/downloads/ztovalve-flange-ball-valve-10k-150lb.pdf',
  'public/assets/downloads/ztovalve-high-platform-ball-valve-pn16.pdf',
  'public/assets/downloads/ztovalve-threaded-check-valve.pdf',
  'public/assets/downloads/ztovalve-flange-dimensions.pdf',
  'public/assets/upload/ztovalve/factory-valve-inspection-2024.webp',
  'public/assets/upload/ztovalve/factory-valve-assembly-2024.webp',
  'public/assets/upload/ztovalve/factory-valve-production-2024.webp',
  'public/assets/upload/ztovalve/silent-product-video-captions.zh-CN.vtt',
  'public/assets/upload/ztovalve/optimized/flange-valve-family-image2-2026.webp',
  'public/assets/upload/ztovalve/optimized/threaded-valve-family-image2-2026.webp',
  'public/assets/upload/ztovalve/optimized/factory-workshop-wide-2024.webp',
  'public/assets/upload/ztovalve/optimized/factory-valve-lineup-2024.webp',
  'public/assets/upload/ztovalve/optimized/factory-assembly-floor-2024.webp'
]) {
  requireFile(asset);
}

const forbiddenParts = [
  `${path.sep}docs${path.sep}engineering${path.sep}`,
  `${path.sep}v3-blender-preview-entry${path.sep}`,
  `${path.sep}v3-closeup-asset-inspection${path.sep}`,
  `${path.sep}v3-low-cost-preview-bundle${path.sep}`
];

const deliveryRoots = [path.join(root, 'src'), path.join(root, 'public')];
for (const file of deliveryRoots.flatMap(walkFiles)) {
  const stat = fs.statSync(file);
  if (stat.size === 0 && !file.endsWith(`${path.sep}.nojekyll`)) {
    fail(`Zero-byte file found: ${path.relative(root, file)}`);
  }
  if (stat.size >= maxFileSize) {
    fail(`File exceeds GitHub 100 MB limit: ${path.relative(root, file)}`);
  }
  if (forbiddenParts.some((part) => file.includes(part))) {
    fail(`Forbidden legacy/experiment file found: ${path.relative(root, file)}`);
  }
}

console.log('Asset check OK: delivery source, pages, hero frames, GLB files, and size limits pass.');
