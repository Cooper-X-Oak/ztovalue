import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const legacyRoot = path.resolve(
  process.argv[2] ?? path.join(root, '..', 'github-pages-repo', 'docs')
);
const basePath = '/ztovalue';

const pageOutputRoot = path.join(root, 'src', 'pages');
const styleOutputRoot = path.join(root, 'src', 'styles', 'legacy');
const scriptOutputRoot = path.join(root, 'src', 'scripts', 'legacy');
const manifestOutputRoot = path.join(root, 'src', 'assets-manifest');
const publicAssetRoot = path.join(root, 'public', 'assets');

const pageSkipRoots = new Set([
  'assets',
  'bitrix',
  'engineering',
  'local',
  'upload'
]);

function assertExists(directory) {
  if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) {
    throw new Error(`Missing legacy directory: ${directory}`);
  }
}

function ensureDirectory(directory) {
  fs.mkdirSync(directory, { recursive: true });
}

function copyDirectory(source, destination) {
  if (!fs.existsSync(source)) return;
  ensureDirectory(destination);

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

function walk(directory, visitor) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, visitor);
    } else {
      visitor(fullPath);
    }
  }
}

function transformShared(content) {
  let output = content;

  output = output.replace(
    /(?:\.\.\/)*bitrix\/cache\/css\/s1\/roke\/template_[^"')\s]+?\.css(?:\?[^"')\s]*)?/g,
    `${basePath}/assets/styles/template.css`
  );
  output = output.replace(
    /\/roke-fittings-study\/bitrix\/cache\/css\/s1\/roke\/template_[^"')\s]+?\.css(?:\?[^"')\s]*)?/g,
    `${basePath}/assets/styles/template.css`
  );

  output = output.replace(
    /(?:\.\.\/)*local\/templates\/roke\/assets\/js\/([^"')\s?]+?\.js)(?:\?[^"')\s]*)?/g,
    `${basePath}/assets/scripts/$1`
  );
  output = output.replace(
    /\/roke-fittings-study\/local\/templates\/roke\/assets\/js\/([^"')\s?]+?\.js)(?:\?[^"')\s]*)?/g,
    `${basePath}/assets/scripts/$1`
  );

  output = output.replace(
    /\/roke-fittings-study\/local\/templates\/roke\/assets\/css\/\.\.\/images\//g,
    `${basePath}/assets/template/images/`
  );
  output = output.replace(
    /(?:\.\.\/)*local\/templates\/roke\/assets\/css\/\.\.\/images\//g,
    `${basePath}/assets/template/images/`
  );
  output = output.replace(
    /\/roke-fittings-study\/local\/templates\/roke\/assets\//g,
    `${basePath}/assets/template/`
  );
  output = output.replace(
    /(?:\.\.\/)*local\/templates\/roke\/assets\//g,
    `${basePath}/assets/template/`
  );

  output = output.replace(
    /\/roke-fittings-study\/assets\/ztovalve\/hero\//g,
    `${basePath}/assets/hero/`
  );
  output = output.replace(
    /(?:\.\.\/)*assets\/ztovalve\/hero\//g,
    `${basePath}/assets/hero/`
  );

  output = output.replace(
    /\/roke-fittings-study\/upload\//g,
    `${basePath}/assets/upload/`
  );
  output = output.replace(
    /(?<=[="':(\s])(?:\.\.\/)*upload\//g,
    `${basePath}/assets/upload/`
  );

  output = output.replaceAll('/roke-fittings-study/', `${basePath}/`);
  output = output.replaceAll('/roke-fittings-study', basePath);

  return output;
}

function transformStyle(content) {
  let output = transformShared(content);

  output = output.replace(
    /url\((['"]?)(?:\.\.\/)*images\//g,
    `url($1${basePath}/assets/template/images/`
  );
  output = output.replace(
    /url\((['"]?)(?:\.\.\/)*fonts\//g,
    `url($1${basePath}/assets/template/fonts/`
  );

  return output;
}

function importPages() {
  let count = 0;
  walk(legacyRoot, (file) => {
    if (!file.endsWith('.html')) return;
    const relative = path.relative(legacyRoot, file);
    const firstPart = relative.split(path.sep)[0];
    if (pageSkipRoots.has(firstPart)) return;

    const destination = path.join(pageOutputRoot, relative);
    ensureDirectory(path.dirname(destination));
    const html = transformShared(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(destination, html, 'utf8');
    count += 1;
  });
  return count;
}

function importStyle() {
  const styleRoot = path.join(legacyRoot, 'bitrix', 'cache', 'css', 's1', 'roke');
  const styleFiles = [];
  walk(styleRoot, (file) => {
    if (file.endsWith('.css')) styleFiles.push(file);
  });
  if (styleFiles.length !== 1) {
    throw new Error(`Expected one legacy CSS file, found ${styleFiles.length}`);
  }

  ensureDirectory(styleOutputRoot);
  fs.writeFileSync(
    path.join(styleOutputRoot, 'template.css'),
    transformStyle(fs.readFileSync(styleFiles[0], 'utf8')),
    'utf8'
  );
}

function importScripts() {
  const scriptSourceRoot = path.join(legacyRoot, 'local', 'templates', 'roke', 'assets', 'js');
  ensureDirectory(scriptOutputRoot);
  let count = 0;

  walk(scriptSourceRoot, (source) => {
    if (!source.endsWith('.js')) return;
    const relative = path.relative(scriptSourceRoot, source);
    const destination = path.join(scriptOutputRoot, relative);
    ensureDirectory(path.dirname(destination));
    fs.writeFileSync(destination, transformShared(fs.readFileSync(source, 'utf8')), 'utf8');
    count += 1;
  });

  return count;
}

function importAssets() {
  copyDirectory(path.join(legacyRoot, 'upload'), path.join(publicAssetRoot, 'upload'));
  copyDirectory(
    path.join(legacyRoot, 'local', 'templates', 'roke', 'assets', 'fonts'),
    path.join(publicAssetRoot, 'template', 'fonts')
  );
  copyDirectory(
    path.join(legacyRoot, 'local', 'templates', 'roke', 'assets', 'images'),
    path.join(publicAssetRoot, 'template', 'images')
  );

  ensureDirectory(path.join(publicAssetRoot, 'hero'));
  fs.copyFileSync(
    path.join(legacyRoot, 'assets', 'ztovalve', 'hero', 'fixed-ball-valve-mobile-fallback.png'),
    path.join(publicAssetRoot, 'hero', 'fixed-ball-valve-mobile-fallback.png')
  );

  const optionalFixedValveModel = path.resolve(
    legacyRoot,
    '..',
    '.scratch',
    'assets',
    'ztovalve',
    'hero',
    'fixed-ball-valve.glb'
  );
  if (fs.existsSync(optionalFixedValveModel)) {
    ensureDirectory(path.join(publicAssetRoot, 'models'));
    fs.copyFileSync(
      optionalFixedValveModel,
      path.join(publicAssetRoot, 'models', 'fixed-ball-valve.glb')
    );
  }

  for (const file of [
    'favicon.ico',
    'favicon.png',
    'favicon-16x16.png',
    'favicon-32x32.png'
  ]) {
    fs.copyFileSync(path.join(legacyRoot, file), path.join(root, 'public', file));
  }
}

function writeManifest({ pageCount, scriptCount }) {
  ensureDirectory(manifestOutputRoot);
  const manifest = {
    schemaVersion: 1,
    basePath,
    source: 'github-pages-repo/docs',
    strategy:
      'Structured static source that reuses verified legacy pages, CSS, JS, and public assets while publishing clean dist output.',
    pages: {
      source: 'src/pages',
      count: pageCount
    },
    styles: {
      source: 'src/styles/legacy/template.css',
      output: 'dist/assets/styles/template.css'
    },
    scripts: {
      source: 'src/scripts/legacy',
      output: 'dist/assets/scripts',
      count: scriptCount
    },
    assets: {
      upload: 'public/assets/upload',
      templateFonts: 'public/assets/template/fonts',
      templateImages: 'public/assets/template/images',
      heroFallback: 'public/assets/hero/fixed-ball-valve-mobile-fallback.png',
      optionalModel: 'public/assets/models/fixed-ball-valve.glb'
    },
    excluded: [
      '.scratch',
      'docs/engineering',
      'docs/assets/ztovalve/hero/homepage verification screenshots',
      'docs/assets/ztovalve/hero/v3-* experiment bundles',
      'node_modules',
      'dist'
    ]
  };

  fs.writeFileSync(
    path.join(manifestOutputRoot, 'legacy-source-map.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8'
  );
}

assertExists(legacyRoot);

const pageCount = importPages();
importStyle();
const scriptCount = importScripts();
importAssets();
writeManifest({ pageCount, scriptCount });

console.log(`Imported ${pageCount} pages and ${scriptCount} legacy scripts from ${legacyRoot}.`);
