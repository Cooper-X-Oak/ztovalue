# ZTOVALUE Structured Website Delivery

Structured static source for the ZTOVALUE enterprise valve website. The public
site is built from source pages, legacy styling and interaction modules, and a
curated asset bundle.

## Structure

```text
src/
  pages/              Source HTML pages
  styles/legacy/      Reused production CSS, flattened from the old cache path
  scripts/legacy/     Reused production JavaScript modules
  assets-manifest/    Asset mapping and source notes
public/
  assets/             Runtime images, fonts, videos, GLB files, and hero frames
scripts/
  build-site.mjs      Builds dist/
  check-assets.mjs    Validates required delivery assets
  serve-preview.mjs   Local preview server with /ztovalue prefix
```

## Local Verification

```bash
npm install
npm run check:copy
npm run check:localization
npm run check:assets
npm run build
npm run preview
```

Open:

```text
http://127.0.0.1:4179/ztovalue/
```

## Deployment

Cloudflare Pages is the primary deployment target. Connect the GitHub repository
and use these build settings:

```text
Production branch: main
Framework preset: None
Build command: npm run build:cloudflare
Build output directory: dist
Root directory: /
Node.js version: 22
Custom domain: demo.astsoso.com
```

The Cloudflare build rewrites the GitHub project prefix to the domain root, then
checks internal links and the Cloudflare Pages Free limits before deployment.
Run the same build locally with:

```bash
npm run build:cloudflare
npm run preview:cloudflare
```

The existing `npm run build` command remains compatible with the legacy GitHub
Pages URL at `https://cooper-x-oak.github.io/ztovalue/` during migration.

## Localization Sources

The public Chinese site uses ZTOVALVE company material from the local business
archive rather than the historical ROKE identity. Source-to-output provenance is
recorded in `src/assets-manifest/localization-source-map.json`.

The deployment is static. Inquiry forms open a prefilled email draft instead of
posting personal information to a server-side form endpoint. Product documents
under `public/assets/downloads/` are provided for preliminary selection; final
specifications and delivery requirements must be confirmed for each project.
