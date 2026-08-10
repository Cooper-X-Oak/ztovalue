import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';

const root = process.cwd();
const assetMapPath = path.join(root, 'production', 'homepage-product-videos', 'asset-map.json');
const map = JSON.parse(fs.readFileSync(assetMapPath, 'utf8'));
const modeArg = process.argv.find(value => value.startsWith('--mode='));
const requestedMode = modeArg ? modeArg.split('=')[1] : 'all';
const allowedModes = new Set(['keyframes', 'preview', 'final', 'all']);

if (!allowedModes.has(requestedMode)) {
  throw new Error(`Unsupported mode: ${requestedMode}`);
}

const outputRoot = path.join(root, 'public', 'assets', 'media', 'product-families');
const scratchRoot = path.join(root, '.scratch', 'product-family-videos');
const manifestPath = path.join(outputRoot, 'manifest.json');

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function verifyInside(parent, child) {
  const relative = path.relative(parent, child);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing path outside ${parent}: ${child}`);
  }
}

function easeInOut(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

async function removeConnectedWhite(sourcePath) {
  const source = sharp(sourcePath).ensureAlpha();
  const { data, info } = await source.raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const pixelCount = width * height;
  const background = new Uint8Array(pixelCount);
  const queued = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  let head = 0;
  let tail = 0;

  function nearWhite(index) {
    const offset = index * channels;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= 230 && max - min <= 24;
  }

  function enqueue(index) {
    if (queued[index] || !nearWhite(index)) return;
    queued[index] = 1;
    queue[tail++] = index;
  }

  for (let x = 0; x < width; x += 1) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }

  while (head < tail) {
    const index = queue[head++];
    background[index] = 1;
    const x = index % width;
    const y = Math.floor(index / width);
    if (x > 0) enqueue(index - 1);
    if (x + 1 < width) enqueue(index + 1);
    if (y > 0) enqueue(index - width);
    if (y + 1 < height) enqueue(index + width);
  }

  const rgba = Buffer.alloc(pixelCount * 4);
  const alpha = Buffer.alloc(pixelCount);
  for (let index = 0; index < pixelCount; index += 1) {
    const sourceOffset = index * channels;
    const targetOffset = index * 4;
    rgba[targetOffset] = data[sourceOffset];
    rgba[targetOffset + 1] = data[sourceOffset + 1];
    rgba[targetOffset + 2] = data[sourceOffset + 2];
    rgba[targetOffset + 3] = 255;
    alpha[index] = background[index] ? 0 : 255;
  }

  const featheredAlpha = await sharp(alpha, { raw: { width, height, channels: 1 } })
    .blur(0.7)
    .raw()
    .toBuffer();
  for (let index = 0; index < pixelCount; index += 1) {
    rgba[index * 4 + 3] = featheredAlpha[index];
  }

  return sharp(rgba, { raw: { width, height, channels: 4 } })
    .trim({ background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();
}

async function prepareProduct(product) {
  const sourcePath = path.join(root, product.source);
  if (!fs.existsSync(sourcePath)) throw new Error(`Missing product source: ${product.source}`);
  const actualHash = sha256(sourcePath);
  if (actualHash !== product.sha256) {
    throw new Error(`Source hash changed for ${product.source}: ${actualHash}`);
  }

  const cutout = await removeConnectedWhite(sourcePath);
  const resized = await sharp(cutout)
    .resize({ width: product.width, withoutEnlargement: false })
    .rotate(product.rotation || 0, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const metadata = await sharp(resized).metadata();
  const maxX = map.canvas - metadata.width;
  const maxY = map.canvas - metadata.height;
  const left = Math.max(0, Math.min(maxX, product.x));
  const top = Math.max(0, Math.min(maxY, product.y));
  const shadow = await sharp(resized)
    .tint({ r: 8, g: 13, b: 20 })
    .modulate({ brightness: 0.45, saturation: 0.4 })
    .blur(9)
    .png()
    .toBuffer();

  return {
    product: { input: resized, left, top, blend: 'over' },
    shadow: {
      input: shadow,
      left: Math.max(0, Math.min(maxX, left + 12)),
      top: Math.max(0, Math.min(maxY, top + 18)),
      blend: 'over'
    }
  };
}

async function buildKeyframe(familyName, shot) {
  const backgroundPath = path.join(root, shot.background);
  if (!fs.existsSync(backgroundPath)) throw new Error(`Missing image-2 background: ${shot.background}`);
  const familyRoot = path.join(outputRoot, familyName);
  const keyframeRoot = path.join(familyRoot, 'keyframes');
  fs.mkdirSync(keyframeRoot, { recursive: true });
  const outputPath = path.join(keyframeRoot, `${shot.id}.webp`);
  const layers = await Promise.all(shot.products.map(prepareProduct));
  const composites = layers.flatMap(layer => [layer.shadow, layer.product]);

  await sharp(backgroundPath)
    .resize(map.canvas, map.canvas, { fit: 'cover', position: 'centre' })
    .composite(composites)
    .webp({ quality: 88, effort: 5 })
    .toFile(outputPath);

  return {
    id: shot.id,
    path: path.relative(root, outputPath).replaceAll('\\', '/'),
    sha256: sha256(outputPath),
    bytes: fs.statSync(outputPath).size,
    background: shot.background,
    products: shot.products.map(product => ({ source: product.source, sha256: product.sha256 }))
  };
}

async function transformedFrame(inputPath, size, progress, direction) {
  const scale = 1.018 + 0.026 * progress;
  const scaled = Math.ceil(size * scale);
  const travel = scaled - size;
  const horizontalBias = direction % 2 === 0 ? 0.32 : 0.68;
  const verticalBias = direction % 3 === 0 ? 0.42 : 0.55;
  const left = Math.round(travel * horizontalBias);
  const top = Math.round(travel * verticalBias);
  return sharp(inputPath)
    .resize(scaled, scaled, { fit: 'fill' })
    .extract({ left, top, width: size, height: size })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
}

async function renderFrame(currentPath, nextPath, outputPath, options) {
  const { size, localProgress, shotIndex, frameInSegment, framesPerSegment } = options;
  const current = await transformedFrame(currentPath, size, localProgress, shotIndex);
  const crossStart = 0.7;
  let mix = 0;
  if (localProgress >= crossStart) {
    const lastProgress = (framesPerSegment - 1) / framesPerSegment;
    mix = easeInOut((localProgress - crossStart) / (lastProgress - crossStart));
  }

  let pipeline = sharp(current.data, { raw: current.info });
  if (mix > 0) {
    const next = await transformedFrame(nextPath, size, 0, shotIndex + 1);
    const nextWithOpacity = await sharp(next.data, { raw: next.info })
      .linear([1, 1, 1, mix], [0, 0, 0, 0])
      .raw()
      .toBuffer();
    pipeline = pipeline.composite([{
      input: nextWithOpacity,
      raw: next.info,
      left: 0,
      top: 0,
      blend: 'over',
      premultiplied: false
    }]);
  }

  await pipeline
    .removeAlpha()
    .jpeg({ quality: size <= 540 ? 78 : 86, chromaSubsampling: '4:2:0' })
    .toFile(outputPath);

  if (frameInSegment === framesPerSegment - 1 && mix < 0.999) {
    throw new Error(`Loop crossfade did not converge: ${mix}`);
  }
}

function runFfmpeg(args) {
  const result = spawnSync('ffmpeg', args, { cwd: root, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed\n${result.stderr || result.stdout}`);
  }
}

function probe(filePath) {
  const result = spawnSync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_frames:format=duration,size,bit_rate',
    '-of', 'json',
    filePath
  ], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error(`ffprobe failed for ${filePath}\n${result.stderr}`);
  return JSON.parse(result.stdout);
}

async function renderVideo(familyName, family, profile) {
  const familyRoot = path.join(outputRoot, familyName);
  const keyframeRoot = path.join(familyRoot, 'keyframes');
  const frameRoot = path.join(scratchRoot, familyName, profile.name);
  verifyInside(scratchRoot, frameRoot);
  fs.rmSync(frameRoot, { recursive: true, force: true });
  fs.mkdirSync(frameRoot, { recursive: true });

  const framesPerSegment = Math.round(profile.fps * 1.6);
  const totalFrames = framesPerSegment * family.shots.length;
  const tasks = [];
  for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
    const shotIndex = Math.floor(frameIndex / framesPerSegment);
    const frameInSegment = frameIndex % framesPerSegment;
    const localProgress = frameInSegment / framesPerSegment;
    const currentShot = family.shots[shotIndex];
    const nextShot = family.shots[(shotIndex + 1) % family.shots.length];
    const currentPath = path.join(keyframeRoot, `${currentShot.id}.webp`);
    const nextPath = path.join(keyframeRoot, `${nextShot.id}.webp`);
    const outputPath = path.join(frameRoot, `${String(frameIndex).padStart(4, '0')}.jpg`);
    tasks.push({ currentPath, nextPath, outputPath, options: { ...profile, localProgress, shotIndex, frameInSegment, framesPerSegment } });
  }

  const concurrency = 4;
  for (let index = 0; index < tasks.length; index += concurrency) {
    await Promise.all(tasks.slice(index, index + concurrency).map(task => renderFrame(task.currentPath, task.nextPath, task.outputPath, task.options)));
  }

  // Guarantee a byte-identical media loop boundary before video compression.
  fs.copyFileSync(
    path.join(frameRoot, '0000.jpg'),
    path.join(frameRoot, `${String(totalFrames - 1).padStart(4, '0')}.jpg`)
  );

  fs.mkdirSync(familyRoot, { recursive: true });
  const outputPath = path.join(familyRoot, `ztovalue-${familyName}-family${profile.name === 'preview' ? '-preview' : ''}.mp4`);
  runFfmpeg([
    '-y',
    '-framerate', String(profile.fps),
    '-i', path.join(frameRoot, '%04d.jpg'),
    '-an',
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', String(profile.crf),
    '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p',
    '-pix_fmt', 'yuv420p',
    '-color_range', 'tv',
    '-movflags', '+faststart',
    '-g', String(Math.max(8, Math.round(profile.fps / 2))),
    '-keyint_min', String(Math.max(8, Math.round(profile.fps / 2))),
    '-sc_threshold', '0',
    '-force_key_frames', `expr:eq(n,0)+eq(n,${totalFrames - 1})`,
    '-r', String(profile.fps),
    outputPath
  ]);

  return {
    path: path.relative(root, outputPath).replaceAll('\\', '/'),
    sha256: sha256(outputPath),
    bytes: fs.statSync(outputPath).size,
    probe: probe(outputPath)
  };
}

fs.mkdirSync(outputRoot, { recursive: true });
fs.mkdirSync(scratchRoot, { recursive: true });

const manifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  : { version: 1, generatedAt: null, families: {} };

for (const [familyName, family] of Object.entries(map.families)) {
  manifest.families[familyName] ||= {};
  if (requestedMode === 'keyframes' || requestedMode === 'all') {
    const keyframes = [];
    for (const shot of family.shots) keyframes.push(await buildKeyframe(familyName, shot));
    manifest.families[familyName].keyframes = keyframes;
    const posterShot = family.shots.find(shot => shot.id === family.posterShot);
    const posterSource = path.join(outputRoot, familyName, 'keyframes', `${posterShot.id}.webp`);
    const posterPath = path.join(outputRoot, familyName, 'poster.avif');
    await sharp(posterSource).resize(720, 720).avif({ quality: 52, effort: 6 }).toFile(posterPath);
    manifest.families[familyName].poster = {
      path: path.relative(root, posterPath).replaceAll('\\', '/'),
      sha256: sha256(posterPath),
      bytes: fs.statSync(posterPath).size
    };
  }

  if (requestedMode === 'preview' || requestedMode === 'all') {
    manifest.families[familyName].preview = await renderVideo(familyName, family, { name: 'preview', size: 540, fps: 15, crf: 27 });
  }

  if (requestedMode === 'final' || requestedMode === 'all') {
    manifest.families[familyName].final = await renderVideo(familyName, family, { name: 'final', size: 960, fps: 30, crf: 23 });
  }
}

manifest.generatedAt = new Date().toISOString();
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
process.stdout.write(`${requestedMode} complete: ${manifestPath}\n`);
