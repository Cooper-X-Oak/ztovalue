import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';

const root = process.cwd();
const profileArg = process.argv.find(value => value.startsWith('--profile='));
const profile = profileArg ? profileArg.split('=')[1] : 'preview';
if (!['preview', 'final'].includes(profile)) throw new Error(`Unsupported profile: ${profile}`);

const manifestPath = path.join(root, 'public', 'assets', 'media', 'product-families', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const reportPath = path.join(root, 'production', 'homepage-product-videos', `${profile}-validation.json`);
const expected = profile === 'preview'
  ? { width: 540, height: 540, fps: 15, frames: 120, maxBytes: 550000 }
  : { width: 960, height: 960, fps: 30, frames: 240, maxBytes: 2500000 };

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function ffprobe(filePath, args) {
  const result = spawnSync('ffprobe', ['-v', 'error', ...args, filePath], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024
  });
  if (result.status !== 0) throw new Error(`ffprobe failed for ${filePath}\n${result.stderr}`);
  return JSON.parse(result.stdout);
}

function decodeFrame(filePath, frameIndex) {
  const result = spawnSync('ffmpeg', [
    '-v', 'error',
    '-i', filePath,
    '-vf', `select=eq(n\\,${frameIndex})`,
    '-frames:v', '1',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgb24',
    'pipe:1'
  ], {
    cwd: root,
    encoding: null,
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024
  });
  if (result.status !== 0) throw new Error(`frame decode failed for ${filePath}\n${result.stderr.toString()}`);
  return result.stdout;
}

function meanAbsoluteDifference(a, b) {
  if (a.length !== b.length) throw new Error(`Frame byte lengths differ: ${a.length} vs ${b.length}`);
  let total = 0;
  for (let index = 0; index < a.length; index += 1) total += Math.abs(a[index] - b[index]);
  return total / a.length;
}

function check(name, pass, detail) {
  return { name, pass: Boolean(pass), detail };
}

const report = {
  version: 1,
  profile,
  generatedAt: new Date().toISOString(),
  expected,
  families: {},
  pass: true
};

for (const [familyName, familyManifest] of Object.entries(manifest.families)) {
  const media = familyManifest[profile];
  if (!media) throw new Error(`Missing ${profile} media for ${familyName}`);
  const filePath = path.join(root, media.path);
  const streams = ffprobe(filePath, [
    '-show_entries', 'stream=index,codec_type,codec_name,width,height,pix_fmt,r_frame_rate,nb_frames:format=duration,size',
    '-of', 'json'
  ]);
  const video = streams.streams.find(stream => stream.codec_type === 'video');
  const audio = streams.streams.filter(stream => stream.codec_type === 'audio');
  const keyframes = ffprobe(filePath, [
    '-select_streams', 'v:0',
    '-skip_frame', 'nokey',
    '-show_frames',
    '-show_entries', 'frame=best_effort_timestamp_time',
    '-of', 'json'
  ]).frames.map(frame => Number(frame.best_effort_timestamp_time));
  const gaps = keyframes.slice(1).map((timestamp, index) => timestamp - keyframes[index]);
  const maxKeyframeGap = gaps.length ? Math.max(...gaps) : 8;
  const firstFrame = decodeFrame(filePath, 0);
  const lastFrame = decodeFrame(filePath, expected.frames - 1);
  const seamMeanAbsoluteDifference = meanAbsoluteDifference(firstFrame, lastFrame);
  const sourceChecks = familyManifest.keyframes.flatMap(keyframe => keyframe.products.map(product => {
    const sourcePath = path.join(root, product.source);
    const actual = sha256(sourcePath);
    return check(`source:${product.source}`, actual === product.sha256, actual);
  }));
  const posterPath = path.join(root, familyManifest.poster.path);
  const posterMetadata = await sharp(posterPath).metadata();
  const checks = [
    check('codec', video.codec_name === 'h264', video.codec_name),
    check('dimensions', video.width === expected.width && video.height === expected.height, `${video.width}x${video.height}`),
    check('pixel-format', video.pix_fmt === 'yuv420p', video.pix_fmt),
    check('frame-rate', video.r_frame_rate === `${expected.fps}/1`, video.r_frame_rate),
    check('frame-count', Number(video.nb_frames) === expected.frames, video.nb_frames),
    check('duration', Math.abs(Number(streams.format.duration) - 8) <= 0.05, streams.format.duration),
    check('silent', audio.length === 0, `${audio.length} audio streams`),
    check('byte-budget', fs.statSync(filePath).size <= expected.maxBytes, `${fs.statSync(filePath).size}/${expected.maxBytes}`),
    check('short-gop', maxKeyframeGap <= 0.55, maxKeyframeGap.toFixed(3)),
    check('loop-seam', seamMeanAbsoluteDifference <= 4.5, seamMeanAbsoluteDifference.toFixed(4)),
    check('five-keyframes', familyManifest.keyframes.length === 5, familyManifest.keyframes.length),
    check('poster-avif', posterMetadata.format === 'heif' && posterMetadata.width === 720 && posterMetadata.height === 720, `${posterMetadata.format} ${posterMetadata.width}x${posterMetadata.height}`),
    check('media-hash', sha256(filePath) === media.sha256, sha256(filePath)),
    ...sourceChecks
  ];
  const familyPass = checks.every(item => item.pass);
  report.families[familyName] = {
    media: media.path,
    bytes: fs.statSync(filePath).size,
    keyframeTimestamps: keyframes,
    maxKeyframeGap,
    seamMeanAbsoluteDifference,
    checks,
    pass: familyPass
  };
  report.pass &&= familyPass;
}

fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
process.stdout.write(`${profile} validation ${report.pass ? 'PASS' : 'FAIL'}: ${reportPath}\n`);
if (!report.pass) process.exitCode = 1;
