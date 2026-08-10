import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';

const root = process.cwd();
const promptFile = path.join(root, 'production', 'homepage-product-videos', 'image2-prompts.json');
const outputRoot = path.join(root, 'production', 'homepage-product-videos', 'image2-backgrounds');
const generator = path.join(os.homedir(), '.codex', 'skills', 'image-2', 'scripts', 'generate-image.ps1');
const configuration = JSON.parse(fs.readFileSync(promptFile, 'utf8'));

fs.mkdirSync(outputRoot, { recursive: true });

async function convertToWebp(inputPath, outputPath) {
  const temporaryPath = `${outputPath}.tmp.webp`;
  await sharp(inputPath).webp({ quality: 90, effort: 5 }).toFile(temporaryPath);
  fs.renameSync(temporaryPath, outputPath);
}

function isWebp(filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).size < 12) return false;
  const header = Buffer.alloc(12);
  const descriptor = fs.openSync(filePath, 'r');
  fs.readSync(descriptor, header, 0, 12, 0);
  fs.closeSync(descriptor);
  return header.subarray(0, 4).toString('ascii') === 'RIFF' && header.subarray(8, 12).toString('ascii') === 'WEBP';
}

async function runPlate(plate) {
  const requestedName = `${plate.id}.png`;
  const outputName = `${plate.id}.webp`;
  const outputPath = path.join(outputRoot, outputName);

  const normalizeGeneratedOutput = async () => {
    const candidates = fs.readdirSync(outputRoot)
      .filter(name => name.startsWith(plate.id) && !name.endsWith('.tmp.webp') && name !== outputName)
      .map(name => ({ name, mtimeMs: fs.statSync(path.join(outputRoot, name)).mtimeMs }))
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    if (candidates.length === 0) return false;
    await convertToWebp(path.join(outputRoot, candidates[0].name), outputPath);
    return isWebp(outputPath);
  };

  if (isWebp(outputPath)) {
    process.stdout.write(`reuse ${plate.id}\n`);
    return;
  }
  if (fs.existsSync(outputPath)) {
    await convertToWebp(outputPath, outputPath);
    process.stdout.write(`convert ${plate.id}\n`);
    return;
  }
  if (await normalizeGeneratedOutput()) {
    process.stdout.write(`normalize ${plate.id}\n`);
    return;
  }

  await new Promise((resolve, reject) => {
    const args = [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', generator,
      '-Prompt', plate.prompt,
      '-OutputDirectory', outputRoot,
      '-OutputName', requestedName,
      '-Size', '1024x1024',
      '-Quality', 'low',
      '-Format', 'png',
      '-Count', '1'
    ];
    const child = spawn('powershell.exe', args, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk.toString(); });
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', reject);
    child.on('close', async code => {
      if (code !== 0) {
        reject(new Error(`${plate.id} failed (${code})\n${stderr || stdout}`));
        return;
      }
      if (!isWebp(outputPath) && !(await normalizeGeneratedOutput())) {
        reject(new Error(`${plate.id} did not create ${outputPath}\n${stdout}\n${stderr}`));
        return;
      }
      process.stdout.write(`generated ${plate.id}\n`);
      resolve();
    });
  });
}

const queue = [...configuration.plates];
const workerCount = Math.min(2, queue.length);

await Promise.all(Array.from({ length: workerCount }, async () => {
  while (queue.length > 0) {
    const plate = queue.shift();
    await runPlate(plate);
  }
}));

process.stdout.write(`ready ${configuration.plates.length} image-2 plates in ${outputRoot}\n`);
