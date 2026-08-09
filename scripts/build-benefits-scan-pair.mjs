import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import process from 'node:process';
import sharp from 'sharp';

function fail(message) {
  throw new Error(message);
}

function fileRecord(file) {
  const data = fs.readFileSync(file);
  return {
    file: path.relative(process.cwd(), file),
    bytes: data.length,
    sha256: crypto.createHash('sha256').update(data).digest('hex'),
  };
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith('--') || !value) fail(`Invalid argument near ${key ?? 'end of command'}`);
    result[key.slice(2)] = value;
  }
  return result;
}

function analyzePanel(data, width, height, channels) {
  const threshold = 246;
  const mask = new Uint8Array(width * height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let foreground = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * channels;
      const red = data[offset];
      const green = data[offset + 1];
      const blue = data[offset + 2];
      const alpha = channels === 4 ? data[offset + 3] : 255;
      const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      const isForeground = alpha > 16 && luminance < threshold;
      if (!isForeground) continue;
      mask[y * width + x] = 1;
      foreground += 1;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (maxX < minX || maxY < minY) fail('A generated panel contains no measurable foreground.');

  const bboxWidth = maxX - minX + 1;
  const bboxHeight = maxY - minY + 1;
  let bboxForeground = 0;
  let rowTransitions = 0;
  let rowsWithForeground = 0;
  const profiles = [];

  for (let y = minY; y <= maxY; y += 1) {
    let first = width;
    let last = -1;
    let previous = 0;
    let transitions = 0;
    for (let x = minX; x <= maxX; x += 1) {
      const current = mask[y * width + x];
      bboxForeground += current;
      if (current) {
        first = Math.min(first, x);
        last = Math.max(last, x);
      }
      if (current !== previous) transitions += 1;
      previous = current;
    }
    if (last >= first) {
      rowsWithForeground += 1;
      rowTransitions += transitions;
      profiles.push({ y, first, last });
    }
  }

  return {
    mask,
    bbox: { minX, minY, maxX, maxY, width: bboxWidth, height: bboxHeight },
    center: { x: (minX + maxX) / 2 / width, y: (minY + maxY) / 2 / height },
    normalizedSize: { width: bboxWidth / width, height: bboxHeight / height },
    foregroundRatio: foreground / (width * height),
    bboxInkRatio: bboxForeground / (bboxWidth * bboxHeight),
    transitionsPerForegroundRow: rowTransitions / Math.max(rowsWithForeground, 1),
    profiles,
  };
}

function profileDifference(left, right, width, height) {
  const leftRows = new Map(left.profiles.map((row) => [row.y, row]));
  const rightRows = new Map(right.profiles.map((row) => [row.y, row]));
  let total = 0;
  let count = 0;
  for (let y = 0; y < height; y += 1) {
    const a = leftRows.get(y);
    const b = rightRows.get(y);
    if (!a || !b) continue;
    total += Math.abs(a.first - b.first) / width;
    total += Math.abs(a.last - b.last) / width;
    count += 2;
  }
  return count ? total / count : 1;
}

const args = parseArgs(process.argv.slice(2));
const input = path.resolve(args.input ?? fail('--input is required'));
const photoOutput = path.resolve(args.photo ?? fail('--photo is required'));
const drawingOutput = path.resolve(args.drawing ?? fail('--drawing is required'));
const reportOutput = path.resolve(args.report ?? fail('--report is required'));

if (!fs.existsSync(input)) fail(`Input does not exist: ${input}`);

const metadata = await sharp(input).metadata();
if (!metadata.width || !metadata.height || metadata.width % 2 !== 0) {
  fail(`Expected an even-width diptych, received ${metadata.width}x${metadata.height}`);
}

const halfWidth = metadata.width / 2;
const cropTop = Math.round(metadata.height * (124 / 1536));
const cropHeight = metadata.height - cropTop * 2;
const targetWidth = 848;
const targetHeight = 2134;

const left = sharp(input).extract({ left: 0, top: cropTop, width: halfWidth, height: cropHeight });
const right = sharp(input).extract({ left: halfWidth, top: cropTop, width: halfWidth, height: cropHeight });
const leftRaw = await left.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
const rightRaw = await right.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
const leftAnalysis = analyzePanel(leftRaw.data, leftRaw.info.width, leftRaw.info.height, leftRaw.info.channels);
const rightAnalysis = analyzePanel(rightRaw.data, rightRaw.info.width, rightRaw.info.height, rightRaw.info.channels);

const sizeDelta = {
  width: Math.abs(leftAnalysis.normalizedSize.width - rightAnalysis.normalizedSize.width),
  height: Math.abs(leftAnalysis.normalizedSize.height - rightAnalysis.normalizedSize.height),
};
const centerDelta = {
  x: Math.abs(leftAnalysis.center.x - rightAnalysis.center.x),
  y: Math.abs(leftAnalysis.center.y - rightAnalysis.center.y),
};
const outlineProfileMae = profileDifference(leftAnalysis, rightAnalysis, halfWidth, cropHeight);

const checks = {
  matchingScale: sizeDelta.width <= 0.12 && sizeDelta.height <= 0.12,
  matchingCenter: centerDelta.x <= 0.08 && centerDelta.y <= 0.08,
  matchingOutlineProfile: outlineProfileMae <= 0.12,
  usefulPhotoCoverage: leftAnalysis.normalizedSize.height >= 0.62 && leftAnalysis.normalizedSize.width >= 0.35,
  detailedDrawing: rightAnalysis.bboxInkRatio >= 0.055 && rightAnalysis.transitionsPerForegroundRow >= 4,
};

const passed = Object.values(checks).every(Boolean);
const report = {
  schemaVersion: 1,
  input: path.relative(process.cwd(), input),
  generation: {
    model: args.model ?? 'unspecified',
    referenceMode: args['reference-mode'] ?? 'unspecified',
    references: (args.references ?? '').split('|').filter(Boolean),
  },
  sourceSize: { width: metadata.width, height: metadata.height },
  crop: { top: cropTop, width: halfWidth, height: cropHeight },
  outputSize: { width: targetWidth, height: targetHeight },
  photo: {
    bbox: leftAnalysis.bbox,
    center: leftAnalysis.center,
    normalizedSize: leftAnalysis.normalizedSize,
    foregroundRatio: leftAnalysis.foregroundRatio,
    bboxInkRatio: leftAnalysis.bboxInkRatio,
    transitionsPerForegroundRow: leftAnalysis.transitionsPerForegroundRow,
  },
  drawing: {
    bbox: rightAnalysis.bbox,
    center: rightAnalysis.center,
    normalizedSize: rightAnalysis.normalizedSize,
    foregroundRatio: rightAnalysis.foregroundRatio,
    bboxInkRatio: rightAnalysis.bboxInkRatio,
    transitionsPerForegroundRow: rightAnalysis.transitionsPerForegroundRow,
  },
  alignment: { sizeDelta, centerDelta, outlineProfileMae },
  checks,
  passed,
};

fs.mkdirSync(path.dirname(reportOutput), { recursive: true });
fs.writeFileSync(reportOutput, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
if (!passed) fail(`Generated scan pair failed validation. See ${reportOutput}`);

fs.mkdirSync(path.dirname(photoOutput), { recursive: true });
fs.mkdirSync(path.dirname(drawingOutput), { recursive: true });
await Promise.all([
  left.clone().resize(targetWidth, targetHeight, { fit: 'fill' }).avif({ quality: 78, effort: 7 }).toFile(photoOutput),
  right.clone().resize(targetWidth, targetHeight, { fit: 'fill' }).avif({ quality: 82, effort: 7 }).toFile(drawingOutput),
]);

report.outputs = [
  { ...fileRecord(photoOutput), role: 'orthographic product photo' },
  { ...fileRecord(drawingOutput), role: 'pixel-aligned engineering longitudinal section' },
];
fs.writeFileSync(reportOutput, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

console.log(JSON.stringify({ passed, photoOutput, drawingOutput, reportOutput, checks }, null, 2));
