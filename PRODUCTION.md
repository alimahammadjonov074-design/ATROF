# ATROF Production Runbook

## Web build

Run `npm run build` to create the deployable `dist/` web application.
Run `npm start` to serve the API and web app.
Set `NODE_ENV=production` to serve `dist/` automatically.

## Environment

Set `NODE_ENV=production`, `PORT`, `JWT_SECRET`, `ADMIN_API_KEY`, and `CORS_ORIGINS`.
Set `COOKIE_SECURE=true` only when the public site is served over HTTPS.
Use a secret manager in hosting. Never use development secrets in production.

## Database

The included SQLite database is suitable for a private beta and a single-host deployment.
Before PostgreSQL migration, run `npm run migrate` and export the relational tables.
Use WAL, regular backups, restore tests, and a migration framework for future schema changes.

## Hosting

Serve HTTPS behind a reverse proxy. Mount `uploads/` and `atrof.sqlite` on persistent storage.
Place the API behind health checks, rate limits, backups and application monitoring.

## Media

Media is validated and limited to 25 MB. Production requires object storage, CDN delivery,
thumbnail generation, video transcoding, malware scanning and signed upload URLs.

## Moderation

Open `/admin.html`, provide `ADMIN_API_KEY`, review reports and resolve moderation decisions.
Every decision is written to `moderation_logs`.

## Backups

Back up `atrof.sqlite`, `uploads/` and the deployed environment configuration.
Test restore procedures before launch and schedule backups according to recovery objectives.
