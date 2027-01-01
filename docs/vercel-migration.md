# Vercel static migration for shopstrmarkets.com

This document describes how to host the Shopstr Markets landing site on Vercel as a **static CDN deployment**. Production at [https://shopstrmarkets.com](https://shopstrmarkets.com) stays on Replit until the owner explicitly approves a cutover.

Do not create a Vercel project, change DNS, publish, or merge this work unless the owner asks for that step.

## Current production (verified against `main` and `.replit`)

- Replit is already configured as a **static** deployment: `deploymentTarget = "static"`, `build = npm run build:static`, `publicDir = dist/public`.
- `npm run build:static` runs Vite, then `scripts/generate-static-html.mjs`, which writes HTML and Markdown for each public route.
- `npm start` can run the optional Node export server (`server/serve-export.mjs`) for local checks. Replit publishing does **not** use that process.
- Express, Drizzle, Neon, Passport, and session code remain in the repo for local `npm run dev` and historical scaffolding. The published static export does not call them.
- Public pages are informational. Contact uses `mailto:` and `tel:` links. There is no form that posts to the Express server.

## What this change does

- Adds `vercel.json` so Vercel builds only the static client and serves `dist/public` from the CDN.
- Pins the Vercel build to Node.js 22 via `package.json` `engines.node`.
- Generates a static `404.html` so missing URLs can return a real 404 page.
- Leaves Replit settings, the static build, and the optional Node export server in place.

No serverless functions, API routes, or runtime Node process are required on Vercel.

## Vercel project settings

Use these values if the dashboard and `vercel.json` ever disagree. `vercel.json` is the source of truth in git.

| Setting | Value |
| --- | --- |
| Framework Preset | Other (`framework: null`) |
| Root Directory | repository root |
| Install Command | `npm ci` |
| Build Command | `npm run build:static` |
| Output Directory | `dist/public` |
| Node.js Version | 22.x |
| Include source files outside Root Directory | off |

Routing:

- Known pages are prerendered as directories (`faq/index.html`, `about/index.html`, and so on).
- `cleanUrls: true` serves those pages at extensionless paths such as `/faq`.
- `trailingSlash: false` redirects `/faq/` to `/faq`.
- There is **no** SPA catch-all rewrite to `index.html`. Unknown paths must stay HTTP 404s, matching current Replit behavior and `llms.txt`.
- `www.shopstrmarkets.com` redirects to `https://shopstrmarkets.com` after that hostname is attached to the Vercel project.

Do **not** set the Framework Preset to Vite unless you also keep the custom build command and `dist/public` output directory. The default Vite preset looks for `dist`, which is the wrong folder for this repo.

## Environment variables

The static Vercel build does not need application secrets.

Names that exist in the unused server/database path, and that must **not** be copied into Vercel for this static site:

- `DATABASE_URL`

No `VITE_` variables are required. Do not add secret values to git, docs, screenshots, or chat.

## DNS cutover for shopstrmarkets.com

Current public DNS observed before cutover:

| Name | Current role |
| --- | --- |
| `shopstrmarkets.com` (apex) | Production site on Replit |
| `www.shopstrmarkets.com` | Namecheap URL forward to `https://shopstrmarkets.com` |
| `buzz.shopstrmarkets.com` | Resolves, unused; not part of the landing site |

Owner-only cutover steps, after a Vercel preview has been checked:

1. Create the Vercel project from this GitHub repo only when ready to preview. Keep production DNS on Replit until the preview looks right.
2. In Vercel, add domains `shopstrmarkets.com` and `www.shopstrmarkets.com`. Do **not** add `buzz.shopstrmarkets.com`.
3. At the DNS host, point the apex to Vercel using the A/ALIAS/ANAME records Vercel shows for the project. Apex records cannot be a CNAME.
4. Point `www` at Vercel with the CNAME Vercel shows, replacing the Namecheap URL-forward records.
5. Leave `buzz.shopstrmarkets.com` unused. Remove or park that record if nothing else needs it. Do not attach it to this Vercel project.
6. Wait for TLS certificates on apex and `www`.
7. Confirm:
   - `https://shopstrmarkets.com/` returns the homepage
   - `https://www.shopstrmarkets.com/` redirects to the apex
   - `/faq`, `/about`, `/contact`, `/privacy`, `/privacy-policy`, `/terms-of-service` return their prerendered HTML
   - `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/index.md` are present
   - a missing path returns HTTP 404 and `404.html`
   - `/.well-known/nostr.json` is publicly reachable (Replit static hosting currently returns 404 for this hidden path)

Keep Replit published until those checks pass.

## Rollback

If the Vercel cutover misbehaves:

1. Restore the previous apex and `www` DNS records that pointed at Replit / Namecheap forwarding.
2. Leave the Replit static deployment published. This repo still builds with `npm run build:static` and `.replit` `publicDir = dist/public`.
3. Do not delete the Replit deployment as part of the first cutover.

Because the site is static files, rollback is a DNS change. No database restore is required.

## Replit remains supported

- `.replit` still uses `nodejs-20` for the Replit workspace. That does not change the Vercel Node 22 build pin.
- `npm run build`, `npm run build:static`, `npm test`, and `npm start` keep working.
- `scripts/post-merge.sh` still runs `npm install` and `npm run db:push` on Replit. That hook is unused by Vercel.

## Unused server code

The following are unused by the static publish path. They are **not** deleted in this change. Remove them later only if the owner wants a smaller repo:

- `server/index.ts`, `server/routes.ts`, `server/storage.ts`, `server/vite.ts`
- `shared/schema.ts`, `drizzle.config.ts`
- Neon, Drizzle, Passport, and session packages
- Optional export server: `server/serve-export.mjs`, `server/static-app.mjs`

The optional export server is still useful for local Accept-header Markdown negotiation tests. Plain static hosts, including Vercel, serve the explicit `index.md` files instead.

## Local proof

```bash
npm ci
npm run build:static
npm test
```

Then serve `dist/public` as static files and confirm the homepage, inner routes, SEO files, and `404.html` are present. A local static file server is not a substitute for a Vercel preview after the owner creates the project.
