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

### Current production

The public production entry is:

```text
https://ztovalve.astsoso.com/
```

As of 2026-08-12 it is served by the Cloudflare Worker `demo-ztovalve` with
static assets. It is not a Cloudflare Pages project. The legacy GitHub Pages URL
is an outdated compatibility copy and must not be used as the delivery entry.

The root-path candidate is built and checked with:

```bash
npm run build:cloudflare
npm run check:cloudflare
npm run preview:cloudflare
```

The build excludes the disabled historical route `roked/8.html` and the obsolete
unreferenced Hero directory `assets/upload/images/zt-hero-fixed-ball-valve/`.

Updating the current public site means deploying the validated `dist/` package
to the existing Worker. Creating a Cloudflare Pages demo or migrating the custom
domain is a separate operation and requires explicit authorization.

### Future Cloudflare Pages demos

New enterprise demo sites default to Cloudflare Pages with Wrangler Direct
Upload unless automatic Git deployment is explicitly requested. Typical build
settings are:

```text
Production branch: main
Framework preset: None
Build command: npm run build:cloudflare
Build output directory: dist
Root directory: /
Node.js version: 22
Custom domain: bind only after the Pages project and pages.dev URL pass validation
```

The Cloudflare build rewrites the historical `/ztovalue/` prefix to the domain
root, checks internal links, excludes retired outputs, and enforces the Pages
file-count and single-file limits. The existing `npm run build` command remains
available only for local compatibility checks against the historical subpath.

### Handoff facts

- Authority root: this repository; `dist/` is generated and must not be edited.
- Production platform: Cloudflare Worker `demo-ztovalve`.
- Production hostname: `ztovalve.astsoso.com`.
- Current source branch: `main`; record the exact commit and dirty worktree at handoff.
- Pages migration: create and validate a new Pages project first; do not remove or
  replace the Worker route, DNS, or custom domain without explicit approval.
- Acceptance: verify DNS, TLS, non-placeholder homepage content, one script, one
  representative image or video, one internal route, and browser-visible behavior.

## Localization Sources

The public Chinese site uses ZTOVALVE company material from the local business
archive rather than the historical ROKE identity. Source-to-output provenance is
recorded in `src/assets-manifest/localization-source-map.json`.

The deployment is static. Inquiry forms open a prefilled email draft instead of
posting personal information to a server-side form endpoint. Product documents
under `public/assets/downloads/` are provided for preliminary selection; final
specifications and delivery requirements must be confirmed for each project.

## Hero media authority

The active website Hero remains the versioned 240-frame sequence at:

```text
public/assets/upload/images/zt-hero-fixed-ball-valve-v2/
```

KeyShot V4 is an independent production candidate and is not active. Its motion
and camera baseline has a complete 240-frame low-cost headless preview, but the
final material and lighting master remains blocked until both conditions hold:

1. a production OpenAssetIO manager integrates the OpenUSD and OpenTimelineIO
   publish package and grants render authorization; the test BAL manager is not
   sufficient; and
2. higher-sample representative KeyShot frames pass visual review for material
   separation, lighting hierarchy, noise, framing, and source-BIP fidelity.

Do not point website HTML, posters, video, or manifests to KeyShot V4 until the
final 240-frame render, media QA, browser validation, and explicit visual
approval all pass against the same immutable dependency hashes.
