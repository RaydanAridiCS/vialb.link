# Tasks

The working list for Vialb. One commit per task, in this order. `[x]` is done and checked, `[ ]` is open.
Ideas that are not planned yet live in [ROADMAP.md](../ROADMAP.md).

## Now: redesign, search and sharing (started 2026-12-17)

- [x] **1. Tracker.** This file.
- [x] **2. Stay up without the database.** The container starts and public pages work while Postgres is away; everything else answers 503 and recovers by itself.
- [x] **3. SEO foundation.** One list of public pages behind robots, sitemap and footer. Canonical links, structured data, bio pages in the sitemap, short links readable for link-preview bots.
- [x] **4. New logo.** One source for the mark, all icon sizes, exports for social profiles.
- [x] **5. Showcase kit.** Product pieces as plain components driven by `progress`, for the site and for Remotion.
- [x] **6. New landing page.** The live stage, three steps, bio looks, report, comparison, questions.
- [x] **7. Dashboard redesign.** Overview, links, link form, link report, bio editor, teams, settings, admin, demo, sign-in.
- [x] **8. Short links use their destination's share image.** Title, description and picture, with an automatic card when there is none.
- [x] **9. Share images.** One per kind of public page, and bio pages in their own look.
- [x] **10. Bio pages.** Ready-made looks, polish for phones, "Add it to your profiles".
- [x] **11. QR codes.** Logo in the centre and module shapes.
- [x] **12. Pages that are also tools.** URL shortener, QR code generator, link in bio, UTM builder, self-hosting.
- [x] **13. Comparisons and guides.** Linktree, Bitly, Short.io, Dub, Rebrandly, TinyURL; four guides.
- [x] **14. Remotion studio.** `studio/` with one finished reel and stills.
- [x] **15. Close-out.** Full checks, README screenshots, docs.
- [x] **16. Protected names.** Banks, brands, adult words and insults are refused as handles and custom codes; admins can add or release names.
- [x] **17. Motion.** The front page moves while people scroll, without an animation library.

## Now: admin and abuse (started 2026-12-21)

- [x] **18. Admin pages and bot checks.** A page per account (details, verified email, their links and totals, ban with a reason), an admin log of what administrators do, Turnstile on sign-up, the admin plugin's HTTP endpoints closed, a privacy line on what the operator sees, and [docs/admin.md](admin.md). No IP addresses, last-active times, activity timelines or "sign in as".

- [x] **21. Reports and moderation.** Anyone can report a short link or a bio page at `/report`, from the bottom of every bio page, the password page and the preview page. Administrators get a queue with the reasons, the notes and everywhere a link leads, and delete the link, ban the owner or dismiss it. Nothing goes offline by itself, and nothing about the person who reports is stored ([docs/admin.md](admin.md#reports)).

## Now: custom domains (started 2026-12-22)

- [x] **19. Custom domains.** A workspace adds its own domain, proves it with a TXT record and puts links on it; the domain answers only its own links and its bare address, and every link keeps working on the main address. QR codes, previews and the REST API use the domain. Certificates: a check for Caddy on-demand TLS, or Cloudflare for SaaS by hand ([docs/custom-domains.md](custom-domains.md)).

## Now: webhooks (started 2026-12-22)

- [x] **20. Webhooks.** Owners and admins add up to 5 https endpoints per workspace for click milestones, the last allowed click, expiry and broken destinations. Requests are signed in the Standard Webhooks format, sent at once, retried for about two days, and shown in a delivery log with resend; secrets are encrypted at rest and payloads carry nothing about visitors ([docs/webhooks.md](webhooks.md)).

## Waiting on Raydan

- [ ] Server: set `RESEND_API_KEY` and `EMAIL_FROM` before deploying (the `SMTP_*` settings no longer do anything), and back up the database first: the deploy runs several migrations.
- [x] Server: set `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
- [ ] Server: set `SAFE_BROWSING_API_KEY`. Spam links can get the whole domain blacklisted.
- [x] Server: set `CONTACT_EMAIL`, so people can report a bad link or page. It shows in the footer, the terms and the privacy page.
- [ ] Server: once emails arrive (Resend is set), set `REQUIRE_EMAIL_VERIFICATION=true`, so new accounts must confirm their address. Turning it on earlier locks out everyone who signs up with a password.
- [ ] Hosting panel: if it has its own health check path, use `/api/health?live`.
- [ ] Decide how custom domains get certificates in production (Cloudflare for SaaS or Caddy on-demand TLS), then set `CUSTOM_DOMAINS_TARGET`, its DNS record and a catch-all host rule in the proxy ([docs/custom-domains.md](custom-domains.md)). Until then custom domains stay off.
- [x] Push to `main`.
- [x] Cloudflare: send `www.vialb.link` to `vialb.link` with a 301 and turn on Always Use HTTPS.
- [ ] Cloudflare: turn off Email Address Obfuscation (Security, Settings). It breaks the email links on bio pages: the site's security policy blocks the script that would restore them.
- [ ] Google Search Console: add the domain with a DNS record, submit `https://vialb.link/sitemap.xml`, ask for indexing. Then import it into Bing Webmaster Tools.
- [x] GitHub: description, website and topics.

## Big tasks, each needs a go

1. ~~Custom domains~~: done as task 19. Open: adding verified domains to Cloudflare for SaaS automatically, and domain endpoints in the REST API.
2. ~~Webhooks~~: done as task 20. Open: webhooks in the REST API, events for created and edited links, switching off endpoints that keep failing.
3. **Bio pages in the REST API** (next, recommended), with confirmation emails for sign-ups.
4. **Languages**, Arabic first (right to left), then French. All interface text is in the components today.
5. ~~Moderation~~: done as task 21. Open: email about new reports, taking one bio page offline without a ban, keeping owners from switching a link back on that an administrator disabled, checking display names and page texts for protected names.
6. **Browser extension** to shorten the current page, on top of the REST API.
7. **Faster start on slow phones** for the landing page and `/demo`. They show quickly, but a slow phone stays busy for a while after that: many example parts on the first, the interactive charts on the second.
8. **Dependency updates**: the open Dependabot pull requests (#5, #6, #12, #18, #24, #28).
