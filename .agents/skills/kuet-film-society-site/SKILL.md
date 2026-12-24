---
name: kuet-film-society-site
description: >-
  Project runbook and architecture reference for the KUET Film Society website, live Vercel Blob Admin CMS, local Node.js dev server, and deployment workflow. Use when editing pages, styles, events, committee data, or deploying updates for KUET Film Society.
---

# KUET Film Society Website & Admin CMS

## Architecture

- **Public Pages**: `index.html`, `about.html`, `events.html`, `committee.html`, `contact.html`
- **Admin Dashboard**: `admin.html`, `css/admin.css`, `js/admin.js` (protected by `ADMIN_PASSWORD` + `AUTH_SECRET` in Vercel env vars and `.env.local`)
- **Frontend Data & Logic**: `js/data.js` (built-in fallback dataset + `siteInfo`) and `js/app.js` (synchronous render + live `/api/content` hydration, dual-direction marquee, category/role filters, lightbox, dropdowns, auto-hide header)
- **Serverless API**: `api/_auth.js`, `api/login.js`, `api/content.js`, `api/upload.js` (backed by `@vercel/blob` store `kfs-media-store` and `@vercel/functions` `metric()`)
- **Local Full-Stack Server**: `server.mjs` (loads `.env.local`, serves static files and `/api/*` routes on port `8080`, falls back to `.local-cms/` when offline)

## Non-Negotiable Design Rules

- Sharp `0px` corners everywhere (`border-radius: 0 !important;`).
- Fonts: `Plus Jakarta Sans` + `Oswald` only (no monospace label fonts, no `01 /` slash prefixes).
- No em-dashes, en-dashes, neon `text-shadow` glows, or AI markers.
- Keep `overflow-x: clip` (not `hidden`) on `html, body` and `scroll-margin-top: 80px` on `section[id]`.

## Common Workflows

1. **Run Locally**:
   - Check `netstat -ano | Select-String ":8080"` for stale listeners, then run `node server.mjs` in `e:\KUET FILM SOCIETY`.
   - Local site: `http://localhost:8080/` | Local admin: `http://localhost:8080/admin.html`.
2. **Deploy to Vercel Production**:
   - Verify syntax (`node --check` on `js/*.js`, `api/*.js`, `server.mjs`).
   - Run `vercel deploy --prod --yes` (project `aci-kuet/kuet-film-society`).
   - Live URL: `https://kuet-film-society.vercel.app`.
3. **Push to GitHub**:
   - Confirm `.env*`, `.vercel`, `node_modules`, `.local-cms`, and `*.docx` remain untracked (`git status`), then `git add -A`, `git commit`, `git push` to `ifat-crypto/kuet-film-society`.
