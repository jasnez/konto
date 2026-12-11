#!/usr/bin/env node
/**
 * Build-output guard for the nonce-based Content-Security-Policy.
 *
 * middleware.ts sends `script-src 'nonce-...' 'strict-dynamic'` on every
 * page. Next.js can only put that nonce on its <script> tags while it
 * renders for a request. A page prerendered at build time has no request,
 * so none of its scripts carry a nonce, the browser blocks all of them and
 * the page never hydrates. app/layout.tsx reads the request headers, which
 * opts every page into per-request rendering; this script fails the build
 * if a page ends up prerendered anyway (for example through
 * `export const dynamic = 'force-static'` or `generateStaticParams`).
 *
 * The unit tests cannot see this and the E2E suite runs against `next dev`,
 * where every page is rendered per request, so the build output is the only
 * place to check it.
 *
 * Usage (after `pnpm build`):
 *   node scripts/check-no-prerendered-pages.mjs [path-to-.next]
 */
import fs from 'node:fs';
import path from 'node:path';

const NEXT_DIR = path.resolve(process.argv[2] ?? '.next');
const MANIFEST_PATH = path.join(NEXT_DIR, 'prerender-manifest.json');
const APP_OUTPUT_DIR = path.join(NEXT_DIR, 'server', 'app');

// Prerendered routes that are not HTML documents, so they carry no scripts
// and need no nonce. Adding a page route here defeats the purpose of the check.
const ALLOWED_PRERENDERED_ROUTES = new Set(['/favicon.ico', '/manifest.webmanifest']);

function fail(message) {
  console.error(`check-no-prerendered-pages: FAIL - ${message}`);
  process.exit(1);
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function findHtmlFiles(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...findHtmlFiles(full));
    } else if (entry.name.endsWith('.html')) {
      found.push(full);
    }
  }
  return found;
}

if (!fs.existsSync(MANIFEST_PATH)) {
  fail(`${MANIFEST_PATH} not found. Run \`pnpm build\` first.`);
}
if (!fs.existsSync(APP_OUTPUT_DIR)) {
  fail(`${APP_OUTPUT_DIR} not found. Run \`pnpm build\` first.`);
}

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
} catch (error) {
  fail(
    `${MANIFEST_PATH} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
  );
}

// An unknown shape must not pass silently: if Next.js renames these keys the
// check has to be rewritten, not skipped.
if (
  !isPlainObject(manifest) ||
  !isPlainObject(manifest.routes) ||
  !isPlainObject(manifest.dynamicRoutes)
) {
  fail(
    `${MANIFEST_PATH} does not have the expected shape (object with "routes" and "dynamicRoutes" objects). ` +
      'Next.js may have changed the manifest format; update this script.',
  );
}

const prerenderedRoutes = Object.keys(manifest.routes).filter(
  (route) => !ALLOWED_PRERENDERED_ROUTES.has(route),
);
const prerenderedDynamicRoutes = Object.keys(manifest.dynamicRoutes);
const htmlFiles = findHtmlFiles(APP_OUTPUT_DIR).map((file) =>
  path.relative(NEXT_DIR, file).split(path.sep).join('/'),
);

const problems = [];
if (prerenderedRoutes.length > 0) {
  problems.push(
    `prerendered routes in prerender-manifest.json: ${prerenderedRoutes.sort().join(', ')}`,
  );
}
if (prerenderedDynamicRoutes.length > 0) {
  problems.push(
    `prerendered dynamic routes in prerender-manifest.json: ${prerenderedDynamicRoutes.sort().join(', ')}`,
  );
}
if (htmlFiles.length > 0) {
  problems.push(`prerendered HTML files under .next/server/app: ${htmlFiles.sort().join(', ')}`);
}

if (problems.length > 0) {
  fail(
    `${problems.join('; ')}. ` +
      'Prerendered pages get no CSP nonce on their <script> tags and do not hydrate. ' +
      'Every page must render per request (see app/layout.tsx and middleware.ts).',
  );
}

const allowedPresent = Object.keys(manifest.routes).sort().join(', ') || 'none';
console.log(
  `check-no-prerendered-pages: OK - no page route is prerendered (static non-HTML routes: ${allowedPresent}).`,
);
