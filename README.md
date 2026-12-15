# KUET Film Society

Official multi-page website and live Vercel Admin CMS for **KUET Film Society (KFS)** at Khulna University of Engineering & Technology (established 2007).

Live site: https://kuet-film-society.vercel.app

## Structure

- `index.html` - Homepage (Hero, Dual-Direction Sliding Frames, President's Message, About & Vision, Featured Events Preview, 4-Column Footer)
- `about.html` - Founding Principles, Vision & Mission, 2007-2026 Timeline, and 2011 Chaplin Fest Archive
- `events.html` - Events organized into subsections by event type with multi-photo galleries
- `committee.html` - Executive Committee 2026-27 directory (68 members with role filters and search)
- `contact.html` - Campus office details (SWC - 304, KUET), map link, and social channels
- `admin.html` - Protected Admin Dashboard for managing events, photos, committee members, President's message, marquee slides, and site settings
- `api/` - Vercel Node.js Serverless Functions (`/api/login`, `/api/content`, `/api/upload`) backed by `@vercel/blob`
- `css/` & `js/` - Stylesheets, structured dataset (`js/data.js`), frontend hydration (`js/app.js`), and Admin CMS (`js/admin.js`)
- `assets/` - Local club logo, portraits, event galleries, and archival photographs

## Environment Variables (Vercel)

- `BLOB_READ_WRITE_TOKEN` - Vercel Blob store token
- `ADMIN_PASSWORD` - Admin Dashboard login password
- `AUTH_SECRET` - Secret key for signing `HttpOnly` admin session cookies
