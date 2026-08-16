import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const frameCount = 240;
const activeEndFrame = 228;
const sampleWidth = 96;
const sampleHeight = 54;
const background = '#f4f4f4';
const referenceControllerUrl = 'https://www.roke-fittings.ru/local/templates/roke/assets/js/animations.home.js?17452728046430';
const referenceFramesBaseUrl = 'https://www.roke-fittings.ru/upload/images/frames1_avif_new/';
const referenceAuthorityPath = path.join(root, 'public', 'assets', 'hero', 'roke-scroll-motion-authority-v1.json');
const sourceFramesPath = path.join(root, 'public', 'assets', 'upload', 'images', 'zt-hero-fixed-ball-valve-v3');
const frameMapPath = path.join(root, 'public', 'assets', 'hero', 'ztovalve-hero-frame-map-v1.json');

const args = new Set(process.argv.slice(2));
const captureReference = args.has('--capture-reference');
const checkOnly = args.has('--check');

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex').toUpperCase();
}

function frameName(index) {
  return `${String(index + 1).padStart(4, '0')}.avif`;
}

function jsonText(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

async function fetchBuffer(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'Mozilla/5.0 ZTOVALVE motion-authority capture' },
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

async function sampleFrame(buffer) {
  return sharp(buffer)
    .resize(sampleWidth, sampleHeight, { fit: 'fill' })
    .flatten({ background })
    .removeAlpha()
    .raw()
    .toBuffer();
}

function buildMotion(samples) {
  const deltas = new Array(samples.length).fill(0);
  const cumulative = new Array(samples.length).fill(0);

  for (let frame = 1; frame < samples.length; frame += 1) {
    let difference = 0;
    for (let byte = 0; byte < samples[frame].length; byte += 1) {
      difference += Math.abs(samples[frame][byte] - samples[frame - 1][byte]);
    }
    deltas[frame] = difference / samples[frame].length;
    cumulative[frame] = cumulative[frame - 1] + deltas[frame];
  }

  const total = cumulative.at(-1);
  if (!(total > 0)) throw new Error('Motion sequence has no measurable pixel change');

  return {
    deltas: deltas.map((value) => Number(value.toFixed(9))),
    cumulative: cumulative.map((value) => Number((value / total).toFixed(9))),
    total: Number(total.toFixed(9))
  };
}

function sequenceDigest(frameHashes) {
  return sha256(`${frameHashes.map((hash, index) => `${hash.toLowerCase()}  ${frameName(index)}`).join('\n')}\n`);
}

async function captureReferenceAuthority() {
  const controller = await fetchBuffer(referenceControllerUrl);
  const samples = new Array(frameCount);
  const frameHashes = new Array(frameCount);
  const dimensions = new Array(frameCount);
  let cursor = 0;

  async function worker() {
    while (true) {
      const frame = cursor;
      cursor += 1;
      if (frame >= frameCount) return;
      const buffer = await fetchBuffer(`${referenceFramesBaseUrl}${frameName(frame)}`);
      const metadata = await sharp(buffer).metadata();
      samples[frame] = await sampleFrame(buffer);
      frameHashes[frame] = sha256(buffer);
      dimensions[frame] = [metadata.width, metadata.height];
    }
  }

  await Promise.all(Array.from({ length: 8 }, worker));
  const uniqueDimensions = [...new Set(dimensions.map((value) => value.join('x')))];
  if (uniqueDimensions.length !== 1 || uniqueDimensions[0] !== '1920x1080') {
    throw new Error(`ROKE reference dimensions changed: ${uniqueDimensions.join(', ')}`);
  }

  const motion = buildMotion(samples);
  return {
    schema: 'roke-scroll-motion-authority/v1',
    source: {
      homepage: 'https://www.roke-fittings.ru/',
      controllerUrl: referenceControllerUrl,
      controllerSha256: sha256(controller),
      framesBaseUrl: referenceFramesBaseUrl,
      framePattern: '%04d.avif',
      frameCount,
      dimensions: [1920, 1080],
      orderedFrameSha256Digest: sequenceDigest(frameHashes),
      frameSha256: frameHashes
    },
    measurement: {
      algorithm: 'resize-flatten-rgb-mae/v1',
      sampleSize: [sampleWidth, sampleHeight],
      background,
      deltas: motion.deltas,
      cumulative: motion.cumulative,
      totalDelta: motion.total
    },
    restrictions: {
      containsReferencePixels: false,
      permittedUse: 'Derived motion timing authority only'
    }
  };
}

async function readLocalSequence() {
  const samples = [];
  const frameHashes = [];
  for (let frame = 0; frame < frameCount; frame += 1) {
    const file = path.join(sourceFramesPath, frameName(frame));
    if (!fs.existsSync(file)) throw new Error(`Missing local Hero frame: ${file}`);
    const buffer = fs.readFileSync(file);
    samples.push(await sampleFrame(buffer));
    frameHashes.push(sha256(buffer));
  }
  return { samples, frameHashes };
}

function normalizeActiveCurve(cumulative, endFrame) {
  const activeTotal = cumulative[endFrame];
  if (!(activeTotal > 0)) throw new Error(`Active motion through F${endFrame} is empty`);
  return cumulative.slice(0, endFrame + 1).map((value) => value / activeTotal);
}

function compileFrameMap(referenceAuthority, localSequence) {
  if (referenceAuthority.schema !== 'roke-scroll-motion-authority/v1') {
    throw new Error(`Unsupported reference authority: ${referenceAuthority.schema}`);
  }
  if (referenceAuthority.source.frameCount !== frameCount) {
    throw new Error(`Expected ${frameCount} ROKE frames`);
  }

  const holdHashes = localSequence.frameHashes.slice(activeEndFrame);
  if (new Set(holdHashes).size !== 1) {
    throw new Error(`F${activeEndFrame}-F${frameCount - 1} must be an exact pixel hold`);
  }

  const localMotion = buildMotion(localSequence.samples);
  const referenceActive = normalizeActiveCurve(referenceAuthority.measurement.cumulative, activeEndFrame);
  const localActive = normalizeActiveCurve(localMotion.cumulative, activeEndFrame);
  const publicToSource = new Array(frameCount).fill(0);
  let sourceFrame = 0;

  for (let publicFrame = 0; publicFrame <= activeEndFrame; publicFrame += 1) {
    const targetMotion = referenceActive[publicFrame];
    while (
      sourceFrame < activeEndFrame
      && Math.abs(localActive[sourceFrame + 1] - targetMotion) <= Math.abs(localActive[sourceFrame] - targetMotion)
    ) {
      sourceFrame += 1;
    }
    publicToSource[publicFrame] = sourceFrame;
  }

  publicToSource[0] = 0;
  publicToSource[activeEndFrame] = activeEndFrame;
  for (let frame = activeEndFrame + 1; frame < frameCount; frame += 1) publicToSource[frame] = frame;

  const errors = referenceActive.map((value, frame) => Math.abs(localActive[publicToSource[frame]] - value));
  const steps = publicToSource.slice(1).map((value, frame) => value - publicToSource[frame]);
  const meanAbsoluteError = errors.reduce((sum, value) => sum + value, 0) / errors.length;
  const maxAbsoluteError = Math.max(...errors);
  const sourceSequenceSha256 = sequenceDigest(localSequence.frameHashes);
  const referenceAuthoritySha256 = sha256(jsonText(referenceAuthority));

  if (steps.some((value) => value < 0)) throw new Error('Compiled frame map reverses direction');
  if (meanAbsoluteError > 0.005 || maxAbsoluteError > 0.025) {
    throw new Error(`Motion alignment exceeds tolerance: mean=${meanAbsoluteError}, max=${maxAbsoluteError}`);
  }

  return {
    schema: 'hero-frame-map/v1',
    identity: 'ztovalve-roke-perceptual-scroll-v1',
    frameCount,
    activeEndFrame,
    holdRange: [activeEndFrame, frameCount - 1],
    interpolation: 'linear-public-playhead-to-monotonic-source-lut',
    publicToSource,
    inputs: {
      referenceAuthority: '/ztovalue/assets/hero/roke-scroll-motion-authority-v1.json',
      referenceAuthoritySha256,
      sourceFrames: '/ztovalue/assets/upload/images/zt-hero-fixed-ball-valve-v3/',
      sourceSequenceSha256,
      algorithm: 'inverse-normalized-cumulative-motion/v1'
    },
    validation: {
      monotonicNondecreasing: true,
      endpoint: [publicToSource[0], publicToSource.at(-1)],
      duplicateSteps: steps.filter((value) => value === 0).length,
      maxSourceStep: Math.max(...steps),
      meanAbsoluteMotionError: Number(meanAbsoluteError.toFixed(9)),
      maxAbsoluteMotionError: Number(maxAbsoluteError.toFixed(9)),
      thresholds: {
        meanAbsoluteMotionError: 0.005,
        maxAbsoluteMotionError: 0.025
      }
    }
  };
}

async function writeOrCheck(file, content) {
  if (checkOnly) {
    if (!fs.existsSync(file)) throw new Error(`Missing generated authority: ${file}`);
    const actual = fs.readFileSync(file, 'utf8');
    if (actual !== content) throw new Error(`Generated authority is stale: ${file}`);
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

async function main() {
  let referenceAuthority;
  if (captureReference) {
    if (checkOnly) throw new Error('--capture-reference and --check cannot be combined');
    referenceAuthority = await captureReferenceAuthority();
    await writeOrCheck(referenceAuthorityPath, jsonText(referenceAuthority));
  } else {
    if (!fs.existsSync(referenceAuthorityPath)) {
      throw new Error('Reference authority is missing; run with --capture-reference once');
    }
    referenceAuthority = JSON.parse(fs.readFileSync(referenceAuthorityPath, 'utf8'));
  }

  const localSequence = await readLocalSequence();
  const frameMap = compileFrameMap(referenceAuthority, localSequence);
  await writeOrCheck(frameMapPath, jsonText(frameMap));

  console.log(JSON.stringify({
    ok: true,
    mode: checkOnly ? 'check' : captureReference ? 'capture-and-compile' : 'compile',
    referenceAuthority: path.relative(root, referenceAuthorityPath),
    frameMap: path.relative(root, frameMapPath),
    validation: frameMap.validation
  }, null, 2));
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
