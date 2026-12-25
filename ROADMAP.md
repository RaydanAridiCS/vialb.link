# Roadmap

What is being worked on now is in [docs/TASKS.md](docs/TASKS.md).

Ideas and known gaps, roughly in priority order. Contributions are welcome:
open an issue to discuss before starting on anything large.

## Deferred from v0.1

These were consciously left out of the first release or only partially done:

- **Better Auth rate-limit storage in Redis.** App rate limits use Redis when
  `REDIS_URL` is set, but Better Auth's own sign-in limiter is still in-memory per
  instance (configure `secondaryStorage`).
- **E2E coverage for 2FA, OAuth and password reset.** These flows are delegated to
  Better Auth and only manually tested.
- **Cache Components / instant navigation.** Disabled because the nonce-based CSP
  needs per-request rendering. Revisit with hash-based CSP (SRI) once it's stable
  in Next.js.

## Shipped since v0.1 planning

- Per-link UTM builder in the link form
- Tags on links, tag filter in the dashboard, `tags` in the REST API
- CSV bulk import from the dashboard
- QR customizer: error correction levels, badge frame, shapes, a logo in the middle, SVG and high-res PNG downloads
- Link-in-bio pages (`/@handle`)
- Smart device and geo routing
- Retargeting pixels (Meta, Google) behind a consent page
- Team workspaces with roles and invitations
- Folders, REST bulk import and tag/folder filters, A/B splits, moving links between workspaces
- Period comparison, per-day unique visitors, conversion goals, click retention
- Real 410 for gone links, preview-before-redirect page, branding for the 404 / gone pages, enforced admin 2FA, README screenshots
- Link health monitor, weekly report and broken-links emails, public stats pages, in-process job scheduler
- Social card studio (designed preview cards and app mock-ups)
- Uploaded pictures (stored in the database) for bio pages, link pictures and the preview-before-redirect page
- Bio pages: more kinds of content, own colours and pictures, scheduling, views, email sign-up, Linktree import, share image, QR code
- New design and logo, ready-made looks for bio pages, share images for every public page, short links that show their destination's picture
- Free tool pages, comparisons, guides, sitemap with bio pages, structured data
- Public pages stay up while the database is away
- Remotion project for reels and pictures
- Launch hardening: pool settings, startup config warnings, Redis fail-open, Sentry (opt-in), encrypted backups
- Admin: a page per account, an admin log, Turnstile on sign-up, the admin plugin's HTTP endpoints closed
- Custom domains per workspace, verified with a TXT record, with a certificate check for Caddy on-demand TLS
- Reports from visitors about links and bio pages, with a queue for administrators
- Webhooks on click milestones, the last allowed click, expiry and broken destinations: signed (Standard Webhooks), retried, with a delivery log

## Next

- Bio pages: REST API, confirmation emails for sign-ups, copying pictures when importing
- Smart routing: more conditions (language, time), CSV import columns
- Social cards: uploaded images, free colours and logos
- Sentry in the browser (needs a build-time public DSN that fits the prebuilt image), Turnstile on sign-in

## Later

- Moderation: email about new reports, taking one bio page offline without a ban, disabled links that stay disabled
- Custom domains: adding them to Cloudflare for SaaS automatically, domain endpoints in the REST API
- Webhooks: REST API endpoints, events for created and edited links, switching off endpoints that keep failing
- Teams: per-workspace settings, audit log, SSO
- Internationalisation of the UI
- Aggregated rollups for very large instances (measured: not needed yet, see docs/retention.md)
