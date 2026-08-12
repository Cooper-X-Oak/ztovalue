import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distRoot = path.join(root, 'dist');
const publicRoot = path.join(root, 'public');
const pagesRoot = path.join(root, 'src', 'pages');
const stylesRoot = path.join(root, 'src', 'styles', 'legacy');
const scriptsRoot = path.join(root, 'src', 'scripts', 'legacy');
const sourceBasePath = '/ztovalue/';
const textExtensions = new Set(['.css', '.html', '.js', '.json', '.webmanifest', '.xml']);
const excludedPublicPaths = new Set([
  'assets/upload/images/zt-hero-fixed-ball-valve'
]);
const excludedPagePaths = new Set([
  'roked/8.html'
]);

function readOption(name) {
  const inline = process.argv.find((argument) => argument.startsWith(`${name}=`));
  if (inline) return inline.slice(name.length + 1);

  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function normalizeBasePath(value) {
  if (!value.startsWith('/') || /[?#]/.test(value)) {
    throw new Error(`Base path must be an absolute URL path: ${value}`);
  }
  if (value === '/') return value;
  return `${value.replace(/\/+$/, '')}/`;
}

const deploymentBasePath = normalizeBasePath(
  readOption('--base-path') ?? process.env.SITE_BASE_PATH ?? sourceBasePath
);

function assertInside(parent, child) {
  const relative = path.relative(parent, child);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing to write outside ${parent}: ${child}`);
  }
}

function copyDirectory(source, destination, relativeRoot = '') {
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    const relativePath = path.posix.join(relativeRoot.replaceAll('\\', '/'), entry.name);
    if (source === publicRoot || from.startsWith(`${publicRoot}${path.sep}`)) {
      if (excludedPublicPaths.has(relativePath)) continue;
    }

    if (entry.isDirectory()) {
      copyDirectory(from, to, relativePath);
      continue;
    }

    fs.copyFileSync(from, to);
  }
}

function copyPages(source, destination, relativeRoot = '') {
  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    const relativePath = path.posix.join(relativeRoot.replaceAll('\\', '/'), entry.name);

    if (entry.isDirectory()) {
      copyPages(from, to, relativePath);
      continue;
    }

    if (!entry.name.endsWith('.html')) continue;
    if (excludedPagePaths.has(relativePath)) continue;
    fs.copyFileSync(from, to);
  }
}

function rewriteBasePaths(directory, from, to) {
  let rewrittenFiles = 0;

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      rewrittenFiles += rewriteBasePaths(target, from, to);
      continue;
    }
    if (!textExtensions.has(path.extname(entry.name).toLowerCase())) continue;

    const content = fs.readFileSync(target, 'utf8');
    if (!content.includes(from)) continue;
    fs.writeFileSync(target, content.replaceAll(from, to), 'utf8');
    rewrittenFiles += 1;
  }

  return rewrittenFiles;
}

assertInside(root, distRoot);
fs.rmSync(distRoot, { recursive: true, force: true });
fs.mkdirSync(distRoot, { recursive: true });

copyDirectory(publicRoot, distRoot);
copyPages(pagesRoot, distRoot);
copyDirectory(stylesRoot, path.join(distRoot, 'assets', 'styles'));
copyDirectory(scriptsRoot, path.join(distRoot, 'assets', 'scripts'));

fs.writeFileSync(path.join(distRoot, '.nojekyll'), '\n', 'utf8');

const rewrittenFiles = deploymentBasePath === sourceBasePath
  ? 0
  : rewriteBasePaths(distRoot, sourceBasePath, deploymentBasePath);

console.log(
  `Built static site to dist/ with base path ${deploymentBasePath}` +
  (rewrittenFiles ? ` (${rewrittenFiles} files rewritten).` : '.')
);
