import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const DIST = join(ROOT, "dist/public");

test("vercel.json publishes a static CDN build with no serverless runtime", async () => {
  const config = JSON.parse(await readFile(join(ROOT, "vercel.json"), "utf8"));
  assert.equal(config.framework, null);
  assert.equal(config.buildCommand, "npm run build:static");
  assert.equal(config.outputDirectory, "dist/public");
  assert.equal(config.installCommand, "npm ci");
  assert.equal(config.cleanUrls, true);
  assert.equal(config.trailingSlash, false);
  assert.equal(config.rewrites, undefined);
  assert.equal(config.functions, undefined);
  assert.ok(Array.isArray(config.headers) && config.headers.length > 0);
  assert.ok(
    config.redirects?.some(
      (rule) =>
        rule.destination === "https://shopstrmarkets.com/:path*" &&
        rule.has?.some(
          (condition) =>
            condition.type === "host" &&
            condition.value === "www.shopstrmarkets.com",
        ),
    ),
    "www must redirect to the apex host",
  );
  const serialized = JSON.stringify(config);
  assert.doesNotMatch(serialized, /index\.html/);
  assert.doesNotMatch(serialized, /\/api\//);
});

test("package.json pins the Vercel Node.js build to 22.x and keeps the static scripts", async () => {
  const pkg = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.engines.node, "22.x");
  assert.equal(pkg.scripts.build, "npm run build:static");
  assert.equal(
    pkg.scripts["build:static"],
    "vite build && node scripts/generate-static-html.mjs",
  );
  assert.equal(pkg.scripts.start, "NODE_ENV=production node server/serve-export.mjs");
});

test("Replit stays on the existing static publish path", async () => {
  const replit = await readFile(join(ROOT, ".replit"), "utf8");
  assert.match(replit, /deploymentTarget = "static"/);
  assert.match(replit, /build = \["npm", "run", "build:static"\]/);
  assert.match(replit, /publicDir = "dist\/public"/);
  assert.match(replit, /nodejs-20/);
});

test("static export includes SEO files and a noindex 404 page", async () => {
  const homepage = await readFile(join(DIST, "index.html"), "utf8");
  assert.match(homepage, /<link rel="canonical" href="https:\/\/shopstrmarkets.com\/"/);
  assert.match(homepage, /application\/ld\+json/);
  assert.match(homepage, /property="og:title"/);

  for (const file of [
    "sitemap.xml",
    "robots.txt",
    "llms.txt",
    "index.md",
    "404.html",
    ".well-known/nostr.json",
  ]) {
    const body = await readFile(join(DIST, file), "utf8");
    assert.ok(body.trim().length > 0, `${file} must be present in the static export`);
  }

  const notFound = await readFile(join(DIST, "404.html"), "utf8");
  assert.match(notFound, /<title>404 Not Found \| Shopstr Markets<\/title>/);
  assert.match(notFound, /<meta name="robots" content="noindex, follow"/);
  assert.match(notFound, /404 Not Found/);
  assert.doesNotMatch(notFound, /rel="canonical"/);
  assert.doesNotMatch(notFound, /property="og:url"/);
  assert.doesNotMatch(notFound, /Commerce Without Boundaries/);
});

test("public client pages do not call the Express API", async () => {
  const files = [
    "client/src/pages/home.tsx",
    "client/src/pages/faq.tsx",
    "client/src/pages/about.tsx",
    "client/src/pages/contact.tsx",
    "client/src/pages/privacy-policy.tsx",
    "client/src/pages/terms-of-service.tsx",
    "client/src/components/TrustPage.tsx",
    "client/src/components/Footer.tsx",
    "client/src/components/Navbar.tsx",
  ];
  for (const file of files) {
    const source = await readFile(join(ROOT, file), "utf8");
    assert.doesNotMatch(source, /apiRequest|useQuery\(|fetch\(|\/api\//, file);
  }
});
