# Architecture

Vialb is a single Next.js 16 application (App Router) backed by
PostgreSQL. It follows a **repository pattern + service layer** so business
rules live in plain TypeScript classes that are easy to test without a
database or a framework.

```mermaid
flowchart LR
  subgraph Next.js app
    direction LR
    R["Routes<br/>pages · route handlers · server actions"] --> S["Services<br/>link · redirect · analytics · qr · card · bio · api-key · abuse · settings"]
    S --> I["Repository interfaces<br/>ILinkRepository · IClickRepository · …"]
    S --> P["Ports<br/>Clock · CodeGenerator · PasswordHasher · GeoResolver · RateLimiter · Mailer · UrlSafetyChecker · CaptchaVerifier"]
    I --> D["Drizzle repositories"]
    I -. tests .-> M["In-memory repositories"]
    P --> A["Adapters<br/>nanoid · argon2 · MaxMind · Redis · Resend · Turnstile · Safe Browsing"]
  end
  D --> PG[(PostgreSQL)]
  A -. optional .-> RD[(Redis)]
```

## Layers and rules

| Layer                 | Location                                  | May depend on                                                                    |
| --------------------- | ----------------------------------------- | -------------------------------------------------------------------------------- |
| Routes (thin)         | `src/app/**`, `src/features/*/actions.ts` | services (via `getContainer()`), shared zod schemas                              |
| Services              | `src/server/services/*`                   | repository **interfaces**, ports, domain types, pure helpers in `src/server/lib` |
| Repository interfaces | `src/server/repositories/*.repository.ts` | domain types                                                                     |
| Drizzle repositories  | `src/server/repositories/drizzle/*`       | Drizzle, the schema                                                              |
| Ports / adapters      | `src/server/ports`, `src/server/adapters` | external libraries                                                               |
| Composition root      | `src/server/container.ts`                 | everything (wires concrete implementations once per process)                     |

- **Only** `src/server/repositories/drizzle/*`, `src/server/db/*` and `src/server/auth/*`
  import Drizzle. This is enforced by an ESLint `no-restricted-imports` rule.
- Services receive dependencies through their constructor. Unit tests build them
  with in-memory fakes (`tests/support/fixtures.ts`); production uses `container.ts`.
- Authorization (owner or admin) is checked **inside services**, never only in the UI.
- Domain errors (`src/server/errors.ts`) are mapped to HTTP statuses in exactly one
  place: `src/server/http/error-mapper.ts`.
- Every server action goes through `next-safe-action` clients defined in
  `src/server/http/safe-action.ts` (`publicActionClient`, `authActionClient`,
  `adminActionClient`), which resolve the session and validate input with zod.
- Zod schemas in `src/features/*/schemas.ts` are shared by forms (client) and
  actions/API (server). The REST API schemas (`api-schemas.ts`) reuse the same
  field validators and generate the OpenAPI document.

> Next.js may bundle a module into more than one server chunk. Domain errors are
> therefore branded with `Symbol.for(...)` and override `Symbol.hasInstance`, so
> `instanceof` works no matter which copy created the error.

### Adding a repository or service

1. Define the interface in `src/server/repositories/<name>.repository.ts` using
   domain types from `src/server/domain/types.ts`.
2. Implement it in `src/server/repositories/drizzle/<name>.repository.drizzle.ts`
   (+ an in-memory fake in `src/server/repositories/in-memory/` for unit tests).
3. Write the service in `src/server/services/<name>.service.ts`, depending only on
   interfaces and ports. Throw domain errors, never HTTP responses.
4. Wire both in `src/server/container.ts` and add them to `tests/support/fixtures.ts`.
5. Add unit tests (service + in-memory fake) and integration tests for the Drizzle
   implementation (`tests/integration`, real Postgres via Testcontainers).

## The redirect hot path

`GET /{code}` is a route handler (`src/app/[code]/route.ts`) calling
`RedirectService.resolve`. The order of checks is deliberate:

```mermaid
flowchart TD
  A[GET /code] --> B{link exists<br/>and not deleted?}
  B -- no --> NF[404 page]
  B -- yes --> C{enabled?}
  C -- no --> G1["410 gone page (HTML from the handler)"]
  C -- yes --> D{expired?}
  D -- yes --> G2["410 gone page"]
  D -- no --> E{bot / link-preview<br/>crawler?}
  E -- yes --> OG["200 escaped OG HTML<br/>no destination if protected<br/>click recorded as bot, no access consumed"]
  E -- no --> F{password?}
  F -- yes --> PW["307 → /p/code"]
  F -- no --> H{"atomic consume:<br/>UPDATE … WHERE click_count < max_clicks RETURNING"}
  H -- 0 rows --> G3["410 gone page"]
  H -- ok --> R{"smart routing<br/>rule matches device/country?"}
  R -- yes --> RD["302/307 → that rule's URL (+ forwarded query)<br/>Cache-Control: private, no-store"]
  R -- no --> RD2["302/307 → the link's URL (+ forwarded query)<br/>Cache-Control: private, no-store"]
  RD -. "link has the preview page on" .-> IV["200 preview page (script-free, own CSP)<br/>click recorded when shown"]
  RD2 -.-> IV
  RD -. "link has pixels, no GPC/DNT, instance on" .-> PX["consent page (200, own CSP)<br/>tags load only after accept, then forward"]
  RD2 -.-> PX
  RD -. after() .-> CL["record click (+ which rule)"]
  RD2 -. after() .-> CL
```

- Short links never use 301/308: browsers would cache them and expiry,
  limits, disabling and analytics would silently stop working.
- The click is written with Next's `after()` once the response is sent; failures
  are logged, never surfaced to the visitor.
- `HEAD` requests (link checkers) are answered without consuming access: `410` for gone links, `404` for unknown or deleted ones.
- The atomic consume returns the new click count, which goes to exactly one request: [webhooks](webhooks.md) use
  it for click milestones and the last allowed click. Without endpoints in the workspace this is a map lookup;
  a failure to queue an event is logged and never reaches the visitor.
- On a [custom domain](custom-domains.md) the proxy lets only short links, their pictures and the bare address
  through. The handler looks the host up (`DomainService.forHost`, cached for 30 s) and answers only links on that
  domain; the site's own address answers every link.
- Gone and not-found pages are static HTML from the handler (Next 16 has no page-status API) and can carry instance branding;
  see [Gone pages, preview page, branding and admin 2FA](gone-pages-and-previews.md).

## Data model

```mermaid
erDiagram
  user ||--o{ workspace_members : "belongs via"
  workspaces ||--o{ workspace_members : has
  workspaces ||--o{ workspace_invites : "pending"
  workspaces ||--o{ links : owns
  workspaces ||--o{ media : "pictures"
  workspaces ||--o{ api_keys : "acts in"
  user ||--o{ links : "created"
  user ||--o{ api_keys : owns
  user ||--o{ session : has
  user ||--o{ account : has
  user ||--o| two_factor : has
  user ||--o| bio_profiles : "has one page"
  user ||--o{ bio_buttons : owns
  bio_profiles ||--o{ bio_views : "counts visits"
  bio_profiles ||--o{ bio_subscribers : "email sign-ups"
  links ||--o| bio_buttons : "behind"
  workspaces ||--o{ folders : groups
  folders ||--o{ links : files
  workspaces ||--o{ domains : "custom domains"
  domains ||--o{ links : serves
  workspaces ||--o{ webhooks : "endpoints"
  webhooks ||--o{ webhook_deliveries : "outbox and log"
  links ||--o{ clicks : records
  links ||--o{ abuse_reports : "reported"
  user ||--o{ abuse_reports : "bio page reported"
  links ||--o| link_previews : "page behind it"
  clicks ||--o| conversions : "may convert once"
  links {
    uuid id PK "uuidv7"
    text code UK "case-sensitive"
    text destination_url
    uuid workspace_id FK "owner; null only for unclaimed anonymous links"
    text user_id FK "creator (set null when they leave)"
    text kind "link or bio_button (hidden from lists)"
    uuid folder_id FK "at most one folder; set null when it is deleted"
    uuid domain_id FK "custom domain it is served on; set null when it is deleted"
    text_array tags "normalized labels, GIN indexed"
    jsonb routing_rules "ordered smart-routing rules, [] by default"
    jsonb card_design "social card: template, palette, text; null = none"
    jsonb pixels "Meta / Google tag IDs for the consent page; null = none"
    text qr_ecc "L M Q H, default M for old rows"
    text qr_frame "none or badge"
    text qr_frame_text "badge label, null = Scan me"
    text password_hash "argon2id (bcrypt legacy)"
    timestamptz expires_at
    int max_clicks
    int click_count
    bool is_enabled
    timestamptz deleted_at "soft delete keeps the code reserved"
  }
  clicks {
    bigint id PK
    uuid link_id FK
    timestamptz occurred_at
    text visitor_hash "sha256(ip+ua+daily salt)"
    text country
    text device_type
    text referrer_host
    text utm_source
    bool is_bot
    text routed_by "which routing rule fired; null = no rules"
    text click_ref "random vclid handed to the destination; null unless the link tracks conversions"
  }
  conversions {
    bigint id PK
    uuid link_id FK
    bigint click_id FK,UK "one per click, deleted with the click"
    timestamptz occurred_at
    bigint value_minor "cents, optional"
    text currency
  }
  folders {
    uuid id PK "uuidv7"
    uuid workspace_id FK
    text name "unique per workspace, case-insensitive"
  }
  domains {
    uuid id PK "uuidv7"
    uuid workspace_id FK
    text hostname "lowercase ASCII; unique per workspace, and among verified domains"
    text verification_token "the TXT record proves control"
    timestamptz verified_at "null until proven; only verified domains answer"
    text root_redirect_url "where the bare domain goes; null = the site"
  }
  webhooks {
    uuid id PK "uuidv7"
    uuid workspace_id FK
    text url "public https only"
    text_array events "which link events it gets"
    int_array click_thresholds "for link.clicks_reached"
    text secret_sealed "signing secret, AES-GCM with a key from BETTER_AUTH_SECRET"
    timestamptz expiry_checked_at "expiries up to here were looked at"
  }
  webhook_deliveries {
    uuid id PK "uuidv7"
    uuid webhook_id FK
    text event_id "the webhook-id header; kept on resend"
    text dedupe_key "unique per endpoint: each event once"
    text payload "the exact body sent"
    text status "pending, delivered or failed"
    timestamptz next_attempt_at "retry schedule; locked_until while sending"
  }
  abuse_reports {
    uuid id PK "uuidv7"
    uuid link_id FK "exactly one of link_id and bio_user_id"
    text bio_user_id FK "the reported page's owner"
    text label "code or handle when it was reported"
    text reason
    text details
    timestamptz closed_at "null while it waits for an administrator"
    text outcome "acted or dismissed"
  }
  bio_profiles {
    text user_id PK "one page per user"
    text handle UK "lowercase, served at /@handle"
    text theme "fixed palette key"
    jsonb style "own colours, background, shapes, fonts; null = the palette"
    uuid avatar_media_id FK
    uuid background_media_id FK
    jsonb socials "validated platform + url pairs"
    text seo_title "and seo_description, noindex"
    uuid redirect_block_id "one-link mode: send visitors straight there"
    bool is_published
  }
  bio_views {
    bigint id PK
    text user_id FK
    timestamptz occurred_at
    text visitor_hash "sha256(ip+ua+daily salt), like clicks"
  }
  bio_subscribers {
    uuid id PK "uuidv7"
    text user_id FK
    text email "lowercase, once per page, unconfirmed"
    text consent_text "word for word what they agreed to"
  }
  bio_buttons {
    uuid id PK
    text user_id FK
    text kind "link, heading, text, embed, signup, faq, contact"
    uuid link_id FK,UK "only for links: the hidden link behind it"
    text label
    jsonb content "what the other kinds hold"
    uuid thumbnail_media_id FK
    timestamptz starts_at "and ends_at"
    int position
    bool is_visible
  }
```

Tags are a plain `text[]` on `links` (no join table): one owner, small lists, filtered
with `tags @> ARRAY[tag]` through a GIN index. See
[Organizing and tracking links](link-organization.md) for tags and the UTM builder.

QR design (`qr_fg_color`, `qr_bg_color`, `qr_ecc`, `qr_frame`, `qr_frame_text`) lives on the link
too, as plain typed columns. QR images themselves are never stored: `QrService` draws them on
demand with the shared composer in `src/lib/qr-svg.ts`. See
[CSV import and QR codes](import-and-qr.md) for the import flow and the QR options.

Smart routing rules and the social card design are plain `jsonb` columns on `links`: they are read together
with the link on the redirect path and always edited as a whole, so a join table would only add queries.
Rules are matched by pure code in `src/lib/routing.ts`; the redirect service looks the visitor's country up
(locally, never over the network) only when a rule has countries. See [Smart routing](smart-routing.md)
and [Social card studio](social-cards.md).

Bio pages (`/@handle`) are one `bio_profiles` row per user plus ordered `bio_buttons`, the blocks of the page. Each
block of kind `link` owns a hidden `links` row (`kind = 'bio_button'`), which is why clicks, limits and analytics need no special
casing; `kind` only keeps those rows out of the normal lists. Visits are counted in `bio_views`, which follow the retention
period of clicks; addresses left in a sign-up form are in `bio_subscribers`. Both are deleted with the page. See
[Link-in-bio pages](link-in-bio.md).

Links and API keys belong to a **workspace** (`workspaces`, `workspace_members(role)`, `workspace_invites`).
Everyone has a personal workspace, created the first time they sign in; teams are extra workspaces. Who may touch
a link is decided in one place, `assertCanManageLink`, from the actor's workspace role (`src/lib/permissions.ts`).
`links.user_id` is only the creator. See [Teams](teams.md).

Folders ([Folders and moving links](folders.md)) are a flat, per-workspace grouping: `links.folder_id` points at one,
and deleting a folder just clears it. Custom domains ([Custom domains](custom-domains.md)) work the same way through
`links.domain_id`; codes stay unique across the site, so a domain only adds an address. A/B splits live inside the `routing_rules` JSON ([Smart routing](smart-routing.md)),
so they need no table.

Conversions ([Conversion tracking](conversions.md)) hold no personal data and cascade from their click, which is how
[retention](retention.md) removes them. Comparison and unique-visitor semantics are in [Analytics](analytics.md).

Scheduled work runs in-process ([Background jobs](jobs.md)): `job_runs` holds each job's lease, `link_health`
the latest destination check of a link ([Link health](link-health.md)), `email_deliveries` the idempotency ledger
for scheduled emails, `link_previews` what the page behind a link says about itself ([Link previews](link-previews.md))
and `user_preferences` the per-person opt-outs ([Reports](reports.md)). `webhook_deliveries` is the outbox and log of
[webhooks](webhooks.md). `links.stats_token`
is the opt-in [public stats](public-stats.md) address.

Plus `instance_settings` (single row of admin overrides on top of env
defaults), `daily_salts` (one random salt per UTC day), `admin_actions` (the
[admin log](admin.md): what administrators did) and Better Auth's tables.
Migrations are committed SQL in `src/server/db/migrations` (generated with
`drizzle-kit generate`, never `push`).

## Rendering model

Next.js 16 enables **Cache Components** by default; Vialb turns it off
(`next.config.ts`). The app sets a strict, nonce-based Content Security Policy in
`src/proxy.ts`, and nonces require every HTML page to be rendered per request.
Almost every page is user-specific anyway (dashboard, analytics, settings), so
static shells would bring little benefit. The root layout reads the nonce and
passes it to `next-themes`; Next.js applies it to its own scripts automatically.

### Public pages

Every page that search engines should know is one entry in `src/lib/public-pages.ts`: its path, title, description,
date, footer column and share image. robots.txt, the sitemap, the footer, each page's head and `/og/<name>.png` read from
there, and `tests/unit/search.test.ts` fails when a page and the list disagree. Pages marked `marketing` live in
`src/app/(marketing)/(product)` and disappear with `MARKETING_PAGES=false`.

**Comparisons** (`/compare`): the facts are in `src/features/compare/data.ts`, each tool with the pages they were read on and
the day. Write only what those pages say; leave a row out and the table shows "Not stated". The words around the table are
in `pages.ts` next to it. When a price changes, change the fact, the text and `checked` together: a test compares the prices
in both. **Guides** (`/guides`) are one page each, built from `src/features/guides/components/guide.tsx`; where an app keeps
the link on a profile is in `src/lib/profile-steps.ts`.

### Showcase kit and videos

`src/features/showcase` holds the product as pictures made of code: a phone with a bio page, a QR table card, a click
report, a link preview, the green stage. They take props only, with no timers, `next/*` or server imports, and draw
themselves from a progress of 0 to 1 (the CSS variable `--p`). On the site a CSS animation moves it once at the top
of the page, and `Scene` (`src/features/marketing/components/scene.tsx`) moves it further down as people scroll; in a
video the frame does. A test keeps those imports out.

There is no animation library: `Scene` sets the number only on the pieces drawn with it (a style that contains
`var(--p,`), so a moving section does not restyle the whole page. Without JavaScript, on paper and for people who asked
for less motion, everything is in place. Headings and body text never move or fade.

`studio/` turns the same components into reels and pictures for social media with Remotion (`studio/README.md`). It is a
project of its own with its own lockfile: the app's install, build and Docker image never touch it. That is why the site
loads `src/app/site.css`, which is `globals.css` without the studio's class names, while the studio loads `globals.css`.

## Security model

- **Destinations**: only `http:`/`https:`; no embedded credentials; links back to
  the instance itself are rejected; admin-managed domain blocklist; optional Google
  Safe Browsing check at creation/edit time.
- **Bot previews** are minimal HTML with every value escaped, no scripts, no
  meta-refresh and their own `default-src 'none'` CSP. A protected link's
  destination is never included.
- **Passwords**: argon2id (OWASP parameters). Legacy bcrypt hashes are verified and
  upgraded transparently. Unlock attempts are rate limited per (IP, code) and per code;
  unknown codes still spend hashing time.
- **Access limits** are enforced by a single `UPDATE … RETURNING` statement, so
  concurrent visitors can never exceed the limit (covered by an integration test
  with 50 parallel consumers).
- **Privacy**: raw IPs are never stored. Visitors are identified by
  `sha256(ip + userAgent + dailySalt)`; salts rotate daily and live in the database.
  Geolocation uses CDN headers or a local GeoLite2 database — never a third-party API.
  Referrer query strings are dropped.
- **Client IP**: taken from `X-Forwarded-For`, read from the right, only when
  `TRUST_PROXY=true` (skipping `TRUSTED_PROXY_HOPS - 1` entries). Without a trusted
  proxy, Next.js only exposes the socket address through the same header, so
  deploy behind a reverse proxy in production.
- **Headers**: nonce-based CSP (`strict-dynamic`), `frame-ancestors 'none'`,
  `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, HSTS on https.
- **Uploads** (`POST /api/app/media`): signed in, same origin only, 5 MB, rate limited. The file type is decided by
  its first bytes (no SVG), then sharp re-encodes it to WebP, which drops metadata such as GPS. Pictures are stored in
  `media` and served from `/api/media/<id>` with `default-src 'none'; sandbox` and `nosniff`; those of banned
  people answer 404.
- **Auth**: Better Auth sessions (httpOnly cookies), built-in auth rate limiting,
  TOTP 2FA, admin bans that also disable the user's API keys, Turnstile on sign-up
  when configured. The admin plugin's HTTP endpoints are closed; the app calls them
  on the server only (see [The admin area](admin.md)).
- **CSRF**: server actions check the request origin; the REST API accepts only
  Bearer API keys (no cookies).
- **API keys**: 256-bit secrets shown once; only a sha256 hash and a short prefix
  are stored. A slow KDF isn't needed for full-entropy secrets.

### Why not the Better Auth API-key plugin?

The plugin brings its own schema (which changes between versions), its own rate
limiter and session-centric verification. A small `api_keys` table behind
`IApiKeyRepository` keeps the repository/service layering intact, lets keys be
tested with in-memory fakes and shares the same `RateLimiter` port (memory or Redis)
as the rest of the app.
