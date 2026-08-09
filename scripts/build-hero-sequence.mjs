import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const sourceDir = path.resolve(process.argv[2] || path.join(root, '..', 'biprender', 'keyshot_assembly_animation'));
const outputDir = path.resolve(
  process.argv[3] || path.join(root, 'public', 'assets', 'upload', 'images', 'zt-hero-fixed-ball-valve')
);
const frameCount = 240;
const canvasWidth = 1920;
const canvasHeight = 1080;
const sourcePattern = path.join(sourceDir, 'anim_frame_%04d.png');
const workDir = await mkdtemp(path.join(os.tmpdir(), 'zt-hero-sequence-'));
const interpolatedDir = path.join(workDir, 'interpolated');
const encodedDir = path.join(workDir, 'encoded');

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) {
    throw new Error(`${command} failed\n${result.stdout || ''}\n${result.stderr || ''}`.trim());
  }
}

async function mapLimit(items, limit, callback) {
  let cursor = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      await callback(items[index], index);
    }
  }));
}

async function sha256(filePath) {
  return createHash('sha256').update(await readFile(filePath)).digest('hex');
}

try {
  await mkdir(interpolatedDir, { recursive: true });
  await mkdir(encodedDir, { recursive: true });

  run('ffmpeg', [
    '-y',
    '-hide_banner',
    '-loglevel', 'warning',
    '-framerate', '3600/239',
    '-start_number', '0',
    '-i', sourcePattern,
    '-filter_complex',
    '[0:v]tpad=stop_mode=clone:stop_duration=0.2,format=rgba,split=2[c0][a0];' +
      '[c0]format=yuv444p,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1[c1];' +
      '[a0]alphaextract,format=gray,minterpolate=fps=60:mi_mode=blend[a1];' +
      '[c1][a1]alphamerge,format=rgba[out]',
    '-map', '[out]',
    '-frames:v', String(frameCount),
    path.join(interpolatedDir, '%04d.png')
  ]);

  const interpolated = (await readdir(interpolatedDir))
    .filter((name) => /^\d{4}\.png$/.test(name))
    .sort();
  if (interpolated.length !== frameCount) {
    throw new Error(`Expected ${frameCount} interpolated frames, found ${interpolated.length}`);
  }

  await mapLimit(interpolated, 4, async (name, index) => {
    const progress = index / (frameCount - 1);
    const maxWidth = Math.round(canvasWidth * (0.50 + 0.06 * progress));
    const maxHeight = Math.round(canvasHeight * (0.62 + 0.10 * progress));
    const trimmed = await sharp(path.join(interpolatedDir, name))
      .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 12, margin: 24 })
      .png()
      .toBuffer({ resolveWithObject: true });
    const scale = Math.min(maxWidth / trimmed.info.width, maxHeight / trimmed.info.height);
    const width = Math.max(1, Math.round(trimmed.info.width * scale));
    const height = Math.max(1, Math.round(trimmed.info.height * scale));
    const content = await sharp(trimmed.data)
      .resize(width, height, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    const outputName = `${String(index + 1).padStart(4, '0')}.avif`;

    await sharp({
      create: {
        width: canvasWidth,
        height: canvasHeight,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      }
    })
      .composite([{
        input: content,
        left: Math.round((canvasWidth - width) / 2),
        top: Math.round((canvasHeight - height) / 2)
      }])
      .avif({ quality: 50, effort: 6, chromaSubsampling: '4:4:4', bitdepth: 8 })
      .toFile(path.join(encodedDir, outputName));
  });

  const encoded = (await readdir(encodedDir)).filter((name) => /^\d{4}\.avif$/.test(name)).sort();
  if (encoded.length !== frameCount) {
    throw new Error(`Expected ${frameCount} encoded frames, found ${encoded.length}`);
  }

  let totalBytes = 0;
  const hashes = new Set();
  for (const name of encoded) {
    const filePath = path.join(encodedDir, name);
    const metadata = await sharp(filePath).metadata();
    if (metadata.width !== canvasWidth || metadata.height !== canvasHeight || !metadata.hasAlpha) {
      throw new Error(`${name} is not a ${canvasWidth}x${canvasHeight} AVIF with alpha`);
    }
    const data = await readFile(filePath);
    totalBytes += data.length;
    hashes.add(await sha256(filePath));
  }
  if (hashes.size !== frameCount) {
    throw new Error(`Expected ${frameCount} unique frames, found ${hashes.size}`);
  }

  await mkdir(outputDir, { recursive: true });
  for (const name of encoded) {
    await copyFile(path.join(encodedDir, name), path.join(outputDir, name));
  }

  console.log(JSON.stringify({
    sourceDir,
    outputDir,
    frameCount,
    uniqueFrames: hashes.size,
    width: canvasWidth,
    height: canvasHeight,
    hasAlpha: true,
    totalBytes
  }, null, 2));
} finally {
  await rm(workDir, { recursive: true, force: true });
}
