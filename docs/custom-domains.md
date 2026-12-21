# Custom domains

A workspace can serve its short links on a domain of its own: `go.yourbrand.com/sale` instead of
`vialb.link/sale`. Codes stay unique across the whole site, so every link **also keeps working on the site's own
address**. A domain only adds an address; removing it never breaks the site address.

## Turning it on (operator)

Custom domains are off until `CUSTOM_DOMAINS_TARGET` is set. It is the host name that domains point at, for example
`domains.example.com`:

1. Create a DNS record for the target that reaches your server, like the one for `SITE_URL`.
2. Make your reverse proxy send **every** host name to the app, not only `SITE_URL`'s. In Traefik (Coolify,
   Dokploy) that is a catch-all router with a `HostRegexp` rule and a low priority.
3. Arrange certificates for names you do not know in advance (below).
4. Set `CUSTOM_DOMAINS_TARGET=domains.example.com` and restart. The dashboard then shows **Domains**.

Without the variable nothing changes: no Domains page, no domain field on links, and every host is treated as the
site itself.

### Certificates

Each domain needs its own TLS certificate. Two ways work:

- **Cloudflare for SaaS (custom hostnames).** Make the target the zone's fallback origin. Each domain is then added
  as a custom hostname in Cloudflare, which issues and renews its certificate. Vialb does not add them for you yet,
  so each verified domain has to be added in Cloudflare by hand or with its API.
- **Caddy on-demand TLS.** Caddy gets a certificate the first time a name is visited, after asking Vialb whether
  the name is a verified domain. Only verified names get one, so nobody can make the server request certificates
  for arbitrary names:

  ```caddyfile
  {
      on_demand_tls {
          ask http://app:3000/api/domains/tls-check
      }
  }

  go.example.com {
      reverse_proxy app:3000
  }

  https:// {
      tls {
          on_demand
      }
      reverse_proxy app:3000
  }
  ```

  `GET /api/domains/tls-check?domain=<name>` answers `200` for a verified domain and `404` for anything else. It
  answers under any host name, so Caddy can reach it by the container's name.

## Using a domain (workspace)

1. **Domains → Add a domain**, for example `go.yourbrand.com`. Use a name that is not already a website.
2. Add the two DNS records shown, where the domain's DNS is managed:
   - `CNAME go.yourbrand.com → <the target>`: sends visitors here.
   - `TXT _vialb.go.yourbrand.com → vialb-verify=<token>`: proves the workspace controls the name.
3. Press **Verify**. DNS changes can take a while to show; pressing again is safe. The page also says when the
   name does not point at the target yet.
4. Pick the domain in the **Domain** field of the link form (new links and existing ones), or send `domainId` in
   the REST API.

Owners and admins of a workspace add, verify and remove its domains; everyone in the workspace sees them, and
editors can put links on verified ones (see [Teams](teams.md)). A workspace can have up to 10 domains.

- **The bare domain** (`https://go.yourbrand.com/`) sends visitors to an address the workspace chooses, or to the
  site's front page.
- **Removing a domain** keeps its links. They move back to the site's address; their addresses on the domain stop
  working.
- **Moving a link to another workspace** takes it off its domain, since domains belong to a workspace.
- QR codes, the share picture and the address shown in link previews use the link's domain. The picture itself is
  served from the site.
- Bio page buttons, anonymous links and CSV imports always use the site's address.

## How requests on a custom domain are answered

A custom domain serves short links (`/{code}`, including `HEAD`), the pictures their preview pages show
(`/api/media/…`), and its bare address. Everything else answers `404`, so sign-in, the dashboard and other pages are
never shown under someone else's name, and the site's cookies never reach their domain.

- A code answers on a custom domain only when the link is on that domain. Other codes, and every code on a name no
  workspace has verified, get the ordinary "not found" page.
- Password-protected links send visitors to the password page on the site's own address.
- No `Strict-Transport-Security` header is sent on custom domains: how the domain is served is its owner's choice.
- A name can be added by several workspaces, but only one can verify it. Adding someone else's name therefore never
  blocks the real owner, who proves control with the TXT record.

## REST API

| Field      | Where                      | Meaning                                                               |
| ---------- | -------------------------- | --------------------------------------------------------------------- |
| `domainId` | `POST /api/v1/links`       | A verified domain of the key's workspace; omit or `null` for the site |
| `domainId` | `PATCH /api/v1/links/{id}` | Moves the link; `null` moves it back to the site, omit to keep it     |
| `domain`   | every link in responses    | `{ id, hostname }` or `null`; `shortUrl` already uses it              |

Domains are managed in the dashboard; there are no domain endpoints yet.
