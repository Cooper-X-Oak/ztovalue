import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(scriptDir, '..');
const workspaceRoot = path.resolve(siteRoot, '..');
const controllerDir = path.join(workspaceRoot, 'biprender', 'keyshot_professional_controller');
const manifestPath = path.resolve(
  process.argv[2] || process.env.ZTOVALVE_KEYSHOT_ALPHA_MANIFEST ||
  path.join(controllerDir, 'render_manifest_commercial_v4_alpha_canary.json')
);
const outputPath = path.join(
  workspaceRoot,
  '.scratch',
  'ztovalve-hero-240-goal',
  'commercial-alpha-canary-validation-v4.json'
);
const minimumMargin = 24;

const sha256 = async (filePath) => createHash('sha256').update(await readFile(filePath)).digest('hex').toUpperCase();
const manifest = JSON.parse((await readFile(manifestPath, 'utf8')).replace(/^\uFEFF/, ''));
const failures = [];

if (manifest.status !== 'complete') failures.push(`manifest status is ${manifest.status}`);
if (manifest.mode !== 'preview') failures.push(`manifest mode is ${manifest.mode}`);
if (manifest.frames?.length !== 1 || manifest.frames?.[0]?.frame !== 239) failures.push('canary must contain only frame 239');
const render = manifest.render || manifest.controls?.render || {};
if (render.width !== 1920 || render.height !== 1080 || render.alphaChannel !== true) {
  failures.push('render contract is not 1920x1080 with alpha enabled');
}

const frame = manifest.frames?.[0];
if (!frame?.path) failures.push('rendered canary path is missing');
let evidence = null;
if (frame?.path) {
  const actualHash = await sha256(frame.path);
  if (actualHash !== String(frame.sha256 || '').toUpperCase()) failures.push('canary hash differs from KeyShot manifest');
  const metadata = await sharp(frame.path).metadata();
  if (metadata.format !== 'png' || metadata.width !== 1920 || metadata.height !== 1080 || !metadata.hasAlpha) {
    failures.push('canary is not a 1920x1080 RGBA PNG');
  }
  const { data, info } = await sharp(frame.path).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;
  let visiblePixels = 0;
  const border = { top: 0, right: 0, bottom: 0, left: 0 };
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[y * info.width + x] <= 15) continue;
      visiblePixels += 1;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      if (y === 0) border.top += 1;
      if (x === info.width - 1) border.right += 1;
      if (y === info.height - 1) border.bottom += 1;
      if (x === 0) border.left += 1;
    }
  }
  const margins = {
    left: minX,
    top: minY,
    right: info.width - 1 - maxX,
    bottom: info.height - 1 - maxY
  };
  const corners = [data[0], data[info.width - 1], data[(info.height - 1) * info.width], data[data.length - 1]];
  const visibleRatio = visiblePixels / data.length;
  if (corners.some((value) => value !== 0)) failures.push('one or more canvas corners are not fully transparent');
  if (Object.values(margins).some((value) => value < minimumMargin)) failures.push(`transparent content margin is below ${minimumMargin}px`);
  if (visibleRatio < 0.01 || visibleRatio > 0.70) failures.push(`visible alpha occupancy is implausible: ${visibleRatio}`);
  evidence = {
    file: frame.path,
    bytes: (await readFile(frame.path)).length,
    sha256: actualHash,
    metadata: { format: metadata.format, width: metadata.width, height: metadata.height, channels: metadata.channels, hasAlpha: metadata.hasAlpha },
    alphaThreshold: 15,
    bbox: [minX, minY, maxX, maxY],
    margins,
    border,
    corners,
    visiblePixels,
    visibleRatio
  };
}

const result = {
  schema: 'ztovalve-keyshot-alpha-canary-validation/v1',
  checkedAt: new Date().toISOString(),
  status: failures.length ? 'failed' : 'passed',
  manifestPath,
  manifestSha256: await sha256(manifestPath),
  jobId: manifest.jobId,
  renderer: `KeyShot ${(manifest.keyshotVersion || []).join('.')}`,
  controlsSha256: manifest.controlsSha256 || null,
  rigSha256: manifest.rigSha256 || null,
  sourceBipSha256: manifest.sourceBipSha256 || null,
  minimumMargin,
  evidence,
  failures
};
await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(result, null, 2));
if (failures.length) process.exitCode = 1;
