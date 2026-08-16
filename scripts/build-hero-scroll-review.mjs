import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';

const root = process.cwd();
const frameCount = 240;
const panelWidth = 640;
const panelHeight = 360;
const background = '#f4f4f4';
const reviewRoot = path.join(root, '.grok', 'verify-artifacts', 'ztovalue-roke-scroll-v1');
const framesRoot = path.join(reviewRoot, 'three-way-frames');
const frameMapFile = path.join(root, 'public', 'assets', 'hero', 'ztovalve-hero-frame-map-v1.json');
const referenceFile = path.join(root, 'public', 'assets', 'hero', 'roke-scroll-motion-authority-v1.json');
const localFrames = path.join(root, 'public', 'assets', 'upload', 'images', 'zt-hero-fixed-ball-valve-v3');
const contactFrames = [0, 39, 79, 119, 153, 181, 210, 228, 239];

function frameName(index) {
  return `${String(index + 1).padStart(4, '0')}.avif`;
}

async function fetchBuffer(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'Mozilla/5.0 ZTOVALVE internal motion review' },
        signal: AbortSignal.timeout(30_000)
      });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
  throw new Error(`Failed to fetch ${url}: ${lastError?.message}`);
}

async function renderPanel(buffer) {
  return sharp(buffer)
    .resize(panelWidth, panelHeight, { fit: 'fill' })
    .flatten({ background })
    .removeAlpha()
    .png()
    .toBuffer();
}

function labelSvg(publicFrame, mappedFrame) {
  const labels = [
    `ROKE OFFICIAL | public F${publicFrame}`,
    `CURRENT LINEAR | source F${publicFrame}`,
    `NEW MAPPED | source F${mappedFrame}`
  ];
  return Buffer.from(`
    <svg width="1920" height="360" xmlns="http://www.w3.org/2000/svg">
      ${labels.map((label, index) => `
        <rect x="${index * panelWidth}" y="0" width="${panelWidth}" height="34" fill="rgba(20,24,28,.78)" />
        <text x="${index * panelWidth + 16}" y="23" fill="white" font-family="Arial, sans-serif" font-size="15" font-weight="700">${label}</text>
      `).join('')}
    </svg>
  `);
}

async function renderFrame(publicFrame, frameMap, referenceBaseUrl) {
  const mappedFrame = frameMap[publicFrame];
  const [reference, linear, mapped] = await Promise.all([
    fetchBuffer(`${referenceBaseUrl}${frameName(publicFrame)}`).then(renderPanel),
    renderPanel(fs.readFileSync(path.join(localFrames, frameName(publicFrame)))),
    renderPanel(fs.readFileSync(path.join(localFrames, frameName(mappedFrame))))
  ]);

  const output = path.join(framesRoot, `review-${String(publicFrame + 1).padStart(4, '0')}.png`);
  await sharp({
    create: { width: panelWidth * 3, height: panelHeight, channels: 3, background }
  })
    .composite([
      { input: reference, left: 0, top: 0 },
      { input: linear, left: panelWidth, top: 0 },
      { input: mapped, left: panelWidth * 2, top: 0 },
      { input: labelSvg(publicFrame, mappedFrame), left: 0, top: 0 }
    ])
    .png()
    .toFile(output);
  return output;
}

async function buildContactSheet(renderedFrames) {
  const tileWidth = 960;
  const tileHeight = 180;
  const columns = 2;
  const rows = Math.ceil(contactFrames.length / columns);
  const inputs = [];

  for (let index = 0; index < contactFrames.length; index += 1) {
    const frame = contactFrames[index];
    const tile = await sharp(renderedFrames[frame])
      .resize(tileWidth, tileHeight, { fit: 'fill' })
      .png()
      .toBuffer();
    inputs.push({
      input: tile,
      left: (index % columns) * tileWidth,
      top: Math.floor(index / columns) * tileHeight
    });
  }

  const output = path.join(reviewRoot, 'three-way-scroll-contact-sheet.png');
  await sharp({
    create: { width: columns * tileWidth, height: rows * tileHeight, channels: 3, background }
  }).composite(inputs).png().toFile(output);
  return output;
}

function encodeReview() {
  const output = path.join(reviewRoot, 'three-way-scroll-review.mp4');
  const result = spawnSync('ffmpeg', [
    '-y',
    '-hide_banner',
    '-loglevel', 'error',
    '-framerate', '20',
    '-i', path.join(framesRoot, 'review-%04d.png'),
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '20',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    output
  ], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${result.stderr || result.stdout}`);
  return output;
}

async function main() {
  const frameMapAuthority = JSON.parse(fs.readFileSync(frameMapFile, 'utf8'));
  const referenceAuthority = JSON.parse(fs.readFileSync(referenceFile, 'utf8'));
  if (frameMapAuthority.schema !== 'hero-frame-map/v1') throw new Error('Invalid frame-map authority');
  if (referenceAuthority.schema !== 'roke-scroll-motion-authority/v1') throw new Error('Invalid ROKE authority');

  fs.mkdirSync(framesRoot, { recursive: true });
  const renderedFrames = new Array(frameCount);
  let cursor = 0;
  async function worker() {
    while (true) {
      const frame = cursor;
      cursor += 1;
      if (frame >= frameCount) return;
      renderedFrames[frame] = await renderFrame(
        frame,
        frameMapAuthority.publicToSource,
        referenceAuthority.source.framesBaseUrl
      );
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));

  const contactSheet = await buildContactSheet(renderedFrames);
  const video = encodeReview();
  const report = {
    schema: 'ztovalve-three-way-scroll-review/v1',
    publicFrames: frameCount,
    fps: 20,
    durationSeconds: 12,
    panels: ['ROKE official', 'ZTOVALVE current linear', 'ZTOVALVE perceptual mapped'],
    referencePixelsPublished: false,
    frameMapValidation: frameMapAuthority.validation,
    contactFrames,
    contactSheet,
    video
  };
  fs.writeFileSync(path.join(reviewRoot, 'three-way-scroll-review.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
