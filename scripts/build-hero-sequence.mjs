import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  access,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const controllerDir = path.resolve(root, '..', 'biprender', 'keyshot_professional_controller');
const sourceDir = path.resolve(
  process.argv[2] || process.env.ZTOVALVE_KEYSHOT_FINAL_DIR ||
  path.join(controllerDir, 'output', 'keyshot_commercial_v4_final')
);
const sourceManifest = path.resolve(
  process.env.ZTOVALVE_KEYSHOT_FINAL_MANIFEST ||
  path.join(controllerDir, 'render_manifest_commercial_v4_final.json')
);
const publicDir = path.join(root, 'public');
const heroDir = path.join(publicDir, 'assets', 'hero');
const sequenceName = 'zt-hero-fixed-ball-valve-keyshot-v4';
const sequenceDir = path.join(publicDir, 'assets', 'upload', 'images', sequenceName);
const webBasePath = `/ztovalue/assets/upload/images/${sequenceName}/`;
const frameCount = 240;
const fps = 15;
const width = 1920;
const height = 1080;
const avifQuality = 58;
const workDir = await mkdtemp(path.join(os.tmpdir(), 'ztovalve-keyshot-v4-'));
const stagedSequence = path.join(workDir, sequenceName);
const stagedHero = path.join(workDir, 'hero');

const outputNames = {
  desktopPng: 'ztovalve-hero-keyshot-v4-poster-desktop.png',
  desktopAvif: 'ztovalve-hero-keyshot-v4-poster-desktop.avif',
  mobilePng: 'ztovalve-hero-keyshot-v4-poster-mobile-4x3.png',
  mobileAvif: 'ztovalve-hero-keyshot-v4-poster-mobile-4x3.avif',
  h264: 'ztovalve-hero-keyshot-v4-short-gop.mp4',
  vp9Alpha: 'ztovalve-hero-keyshot-v4-alpha.webm',
  manifest: 'ztovalve-hero-keyshot-v4-asset-manifest.json'
};

const sourceFrame = (frame) => path.join(sourceDir, `frame_${String(frame).padStart(4, '0')}.png`);
const outputFrame = (frame) => path.join(stagedSequence, `${String(frame + 1).padStart(4, '0')}.avif`);

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) {
    throw new Error(`${command} failed\n${result.stdout || ''}\n${result.stderr || ''}`.trim());
  }
  return result.stdout;
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function sha256(filePath) {
  return createHash('sha256').update(await readFile(filePath)).digest('hex').toUpperCase();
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

function readProbe(filePath) {
  return JSON.parse(run('ffprobe', [
    '-v', 'error',
    '-count_frames',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_read_frames:stream_tags=alpha_mode',
    '-of', 'json',
    filePath
  ])).streams?.[0];
}

async function validateRenderManifest(frames) {
  if (!(await exists(sourceManifest))) {
    throw new Error(`Final KeyShot manifest is missing: ${sourceManifest}`);
  }
  const manifest = JSON.parse((await readFile(sourceManifest, 'utf8')).replace(/^\uFEFF/, ''));
  if (manifest.status !== 'complete' || manifest.mode !== 'final') {
    throw new Error('Final KeyShot manifest must have status=complete and mode=final');
  }
  if (manifest.selectedFrameCount !== frameCount || manifest.frames?.length !== frameCount) {
    throw new Error(`Final KeyShot manifest must contain ${frameCount} completed frame entries`);
  }
  const render = manifest.render || manifest.controls?.render || {};
  if (render.width !== width || render.height !== height || render.alphaChannel !== true || render.imageFormat !== 'png') {
    throw new Error('Final KeyShot manifest is not 1920x1080 transparent PNG output');
  }
  for (let frame = 0; frame < frameCount; frame += 1) {
    const entry = manifest.frames[frame];
    const expectedPath = path.resolve(frames[frame]);
    if (entry.frame !== frame || entry.rendered !== true || path.resolve(entry.path) !== expectedPath) {
      throw new Error(`Final KeyShot manifest entry ${frame} does not match ${expectedPath}`);
    }
    if ((await sha256(expectedPath)) !== String(entry.sha256 || '').toUpperCase()) {
      throw new Error(`Final KeyShot manifest hash mismatch at frame ${frame}`);
    }
  }
  return manifest;
}

async function validatePngFrames(frames) {
  const inputNames = (await readdir(sourceDir)).filter((name) => /^frame_\d{4}\.png$/i.test(name)).sort();
  if (inputNames.length !== frameCount) {
    throw new Error(`Expected exactly ${frameCount} final KeyShot PNG frames, found ${inputNames.length}`);
  }
  let transparentFrames = 0;
  for (let frame = 0; frame < frameCount; frame += 1) {
    const filePath = frames[frame];
    const expectedName = `frame_${String(frame).padStart(4, '0')}.png`;
    if (inputNames[frame] !== expectedName) throw new Error(`Missing final KeyShot frame ${expectedName}`);
    const metadata = await sharp(filePath).metadata();
    if (metadata.format !== 'png' || metadata.width !== width || metadata.height !== height || !metadata.hasAlpha) {
      throw new Error(`${expectedName} is not a ${width}x${height} PNG with an alpha channel`);
    }
    const alpha = await sharp(filePath).extractChannel('alpha').stats();
    const channel = alpha.channels[0];
    if (channel.min >= 255 || channel.max <= 0) {
      throw new Error(`${expectedName} does not contain usable transparent and visible pixels`);
    }
    transparentFrames += 1;
  }
  return transparentFrames;
}

async function publishFile(stagedPath, destinationPath) {
  const temporaryPath = `${destinationPath}.${process.pid}.tmp`;
  await copyFile(stagedPath, temporaryPath);
  await rename(temporaryPath, destinationPath);
}

try {
  await mkdir(stagedSequence, { recursive: true });
  await mkdir(stagedHero, { recursive: true });
  if (await exists(sequenceDir)) {
    throw new Error(`Refusing to overwrite existing versioned sequence: ${sequenceDir}`);
  }

  const frames = Array.from({ length: frameCount }, (_, frame) => sourceFrame(frame));
  for (const frame of frames) {
    if (!(await exists(frame))) throw new Error(`Missing final KeyShot frame: ${frame}`);
  }
  const renderManifest = await validateRenderManifest(frames);
  const transparentFrames = await validatePngFrames(frames);

  await mapLimit(frames, 2, async (filePath, frame) => {
    await sharp(filePath, { sequentialRead: true })
      .avif({ quality: avifQuality, effort: 6, chromaSubsampling: '4:4:4', bitdepth: 8 })
      .toFile(outputFrame(frame));
  });

  const encodedNames = (await readdir(stagedSequence)).filter((name) => /^\d{4}\.avif$/i.test(name)).sort();
  if (encodedNames.length !== frameCount) throw new Error(`Expected ${frameCount} AVIF frames, found ${encodedNames.length}`);
  let totalBytes = 0;
  const uniqueHashes = new Set();
  for (const name of encodedNames) {
    const filePath = path.join(stagedSequence, name);
    const metadata = await sharp(filePath).metadata();
    if (metadata.width !== width || metadata.height !== height || !metadata.hasAlpha) {
      throw new Error(`${name} is not a ${width}x${height} AVIF with alpha`);
    }
    totalBytes += (await stat(filePath)).size;
    uniqueHashes.add(await sha256(filePath));
  }

  const finalFrame = frames.at(-1);
  const desktopPng = path.join(stagedHero, outputNames.desktopPng);
  const desktopAvif = path.join(stagedHero, outputNames.desktopAvif);
  const mobilePng = path.join(stagedHero, outputNames.mobilePng);
  const mobileAvif = path.join(stagedHero, outputNames.mobileAvif);
  await copyFile(finalFrame, desktopPng);
  await sharp(finalFrame).avif({ quality: 70, effort: 6, chromaSubsampling: '4:4:4' }).toFile(desktopAvif);
  const mobileBuffer = await sharp(finalFrame)
    .resize(1440, 1080, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await writeFile(mobilePng, mobileBuffer);
  await sharp(mobileBuffer).avif({ quality: 70, effort: 6, chromaSubsampling: '4:4:4' }).toFile(mobileAvif);

  const h264Path = path.join(stagedHero, outputNames.h264);
  run('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'warning',
    '-framerate', String(fps), '-start_number', '0', '-i', path.join(sourceDir, 'frame_%04d.png'),
    '-f', 'lavfi', '-i', `color=c=#F4F4F4:s=${width}x${height}:r=${fps}`,
    '-filter_complex', '[1:v][0:v]overlay=shortest=1:format=auto,format=yuv420p[v]',
    '-map', '[v]', '-frames:v', String(frameCount),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
    '-g', String(fps), '-keyint_min', String(fps), '-sc_threshold', '0',
    '-movflags', '+faststart', h264Path
  ]);

  const vp9Path = path.join(stagedHero, outputNames.vp9Alpha);
  run('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'warning',
    '-framerate', String(fps), '-start_number', '0', '-i', path.join(sourceDir, 'frame_%04d.png'),
    '-frames:v', String(frameCount), '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '28',
    '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', '-g', String(fps), vp9Path
  ]);

  const h264Probe = readProbe(h264Path);
  const vp9Probe = readProbe(vp9Path);
  for (const [label, probe, codec] of [['H.264', h264Probe, 'h264'], ['VP9', vp9Probe, 'vp9']]) {
    if (!probe || probe.codec_name !== codec || probe.width !== width || probe.height !== height || Number(probe.nb_read_frames) !== frameCount) {
      throw new Error(`${label} probe did not confirm ${frameCount} ${width}x${height} frames`);
    }
  }

  const packageManifest = {
    schema: 'ztovalve-hero-web-package/v2',
    source: {
      renderer: 'KeyShot',
      keyshotVersion: renderManifest.keyshotVersion,
      renderManifest: sourceManifest.replaceAll('\\', '/'),
      renderManifestSha256: await sha256(sourceManifest),
      controlsSha256: renderManifest.controlsSha256 || null,
      rigSha256: renderManifest.rigSha256 || null,
      sourceBipSha256: renderManifest.sourceBipSha256 || null
    },
    frameCount,
    fps,
    durationSeconds: frameCount / fps,
    sequence: {
      basePath: webBasePath,
      pattern: '%04d.avif',
      width,
      height,
      hasAlpha: true,
      count: frameCount,
      transparentFrames,
      uniqueFrames: uniqueHashes.size,
      totalBytes,
      compositionPolicy: 'direct encode only; no trim, resize, interpolation, or per-frame reframing',
      approvedHoldRanges: [[1, 33], [113, 122], [229, 240]]
    },
    posters: {
      desktop: `/ztovalue/assets/hero/${outputNames.desktopAvif}`,
      desktopFallback: `/ztovalue/assets/hero/${outputNames.desktopPng}`,
      mobile4x3: `/ztovalue/assets/hero/${outputNames.mobileAvif}`,
      mobile4x3Fallback: `/ztovalue/assets/hero/${outputNames.mobilePng}`
    },
    video: {
      h264: { path: `/ztovalue/assets/hero/${outputNames.h264}`, width, height, fps, frames: frameCount, gopFrames: fps, background: '#F4F4F4' },
      vp9Alpha: { path: `/ztovalue/assets/hero/${outputNames.vp9Alpha}`, width, height, fps, frames: frameCount, alphaMode: true }
    },
    responsive: { desktopMotionMinWidth: 992, mobile: 'static 4:3 poster', reducedMotion: 'static poster' },
    promotionStatus: 'staged-not-active'
  };
  const stagedManifest = path.join(stagedHero, outputNames.manifest);
  await writeFile(stagedManifest, `${JSON.stringify(packageManifest, null, 2)}\n`, 'utf8');

  await mkdir(path.dirname(sequenceDir), { recursive: true });
  await mkdir(heroDir, { recursive: true });
  await rename(stagedSequence, sequenceDir);
  for (const name of Object.values(outputNames)) {
    await publishFile(path.join(stagedHero, name), path.join(heroDir, name));
  }

  console.log(JSON.stringify({
    status: 'staged-not-active',
    sourceDir,
    sequenceDir,
    manifest: path.join(heroDir, outputNames.manifest),
    frameCount,
    transparentFrames,
    uniqueFrames: uniqueHashes.size,
    totalBytes
  }, null, 2));
} finally {
  await rm(workDir, { recursive: true, force: true });
}
