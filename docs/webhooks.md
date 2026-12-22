# Webhooks

A workspace can tell its own systems when something happens to its links. Owners and admins add an **endpoint**
(an `https://` address) under **Webhooks** in the dashboard and choose its events. Each event is then sent there as
a signed `POST` request with a JSON body.

## Events

| Type                  | Sent when                                                                            | Extra fields in `data` |
| --------------------- | ------------------------------------------------------------------------------------ | ---------------------- |
| `link.clicks_reached` | A link reaches one of the endpoint's click counts (up to 5, such as 100 and 1,000)   | `threshold`            |
| `link.limit_reached`  | A link with a click limit uses its last click                                        |                        |
| `link.expired`        | A link passes its expiry date (found by the scheduler, so up to about a minute late) |                        |
| `link.broken`         | The [health monitor](link-health.md) newly marks the link's destination as broken    | `check`                |
| `webhook.test`        | Someone presses **Send test**                                                        | `webhookId`, `message` |

Events cover every link in the workspace, bio page buttons included (`link.kind` tells them apart). Each event
happens once per endpoint and link: a milestone is sent once even if clicks keep coming, an expiry once per expiry
date, a broken destination once per time it is flagged. An endpoint only gets events from the moment it is added
(or the event is switched on); it is never sent the workspace's history.

Clicks count the way the link's click counter and click limit do: link previews and known bots are not counted.

## The request

```http
POST /your/endpoint HTTP/1.1
content-type: application/json
user-agent: Vialb-Webhooks/1.0 (+https://vialb.link)
webhook-id: msg_8xT2…
webhook-timestamp: 1798000000
webhook-signature: v1,K5o7…=

{
  "type": "link.clicks_reached",
  "timestamp": "2026-12-22T10:15:00.000Z",
  "data": {
    "workspaceId": "0193…",
    "threshold": 1000,
    "link": {
      "id": "0193…",
      "code": "sale",
      "kind": "link",
      "shortUrl": "https://go.example.com/sale",
      "destinationUrl": "https://example.com/winter-sale",
      "title": "Winter sale",
      "tags": ["campaign"],
      "clickCount": 1000,
      "maxClicks": null,
      "expiresAt": null,
      "enabled": true
    }
  }
}
```

- `timestamp` is when the event happened (for `link.expired`, the expiry time).
- `shortUrl` uses the link's [custom domain](custom-domains.md) when it has one.
- `link.broken` adds `"check": { "reason": "not_found", "statusCode": 404, "failingUrl": "…", "checkedAt": "…" }`.
- Payloads describe links only. They never carry anything about the people who clicked: no addresses, browsers,
  countries or referrers.

## Checking the signature

Requests follow [Standard Webhooks](https://www.standardwebhooks.com), so its libraries (for Node, Python, Go,
PHP, Ruby and more) can check them with the endpoint's signing secret (`whsec_…`). Written out, the check is:

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

function isFromVialb(secret: string, headers: Headers, body: string): boolean {
  const id = headers.get("webhook-id") ?? "";
  const timestamp = headers.get("webhook-timestamp") ?? "";
  // Refuse old messages, so a captured request cannot be replayed later.
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = Buffer.from(
    `v1,${createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64")}`,
  );
  return (headers.get("webhook-signature") ?? "").split(" ").some((candidate) => {
    const given = Buffer.from(candidate);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
```

Sign over the raw body as received, before parsing it. The secret is shown once, when the endpoint is added;
**New secret** makes another one and the old one stops working at once.

## Delivery and retries

- Any `2xx` answer within 10 seconds counts as delivered. Redirects are not followed: update the address instead.
- New events are sent right away. A failed one is tried again after 1 minute, 5 minutes, 30 minutes, 2, 6, 12 and
  24 hours (8 tries, about two days), then marked failed. A retry keeps the same `webhook-id`, so receivers can
  ignore a repeat.
- Order is not guaranteed; use `timestamp` and `link.clickCount`.
- Switching an endpoint off gives up on what it still had to send. Tests are tried once.
- Each endpoint shows its last 15 deliveries with their result and body, and **Resend** sends a finished one again
  (same `webhook-id`). The log is kept for 30 days.

## Limits and safety

- Up to 5 endpoints per workspace. Only owners and admins of a workspace see and manage them.
- Only `https://` addresses on the public internet. Names and addresses on private networks are refused when the
  endpoint is saved and again when each request connects, like the [link health](link-health.md) probe. For an
  intranet instance, `WEBHOOKS_ALLOW_PRIVATE_TARGETS=true` lifts this and also allows plain `http://`.
- Signing secrets are stored encrypted with a key derived from `BETTER_AUTH_SECRET`. Changing that secret makes
  them unreadable: deliveries then fail with "Roll the secret", and a new secret fixes it.
- **Send test** and **Resend** share a rate limit of 20 per person per 10 minutes.

## How it works

Events are rows in `webhook_deliveries` (an outbox, and the delivery log). A unique key per endpoint and event
(`clicks:<link>:<count>`, `limit:<link>:<count>`, `expired:<link>:<time>`, `broken:<link>:<time>`) makes each event
happen once.

- **Clicks.** The redirect's atomic `UPDATE … RETURNING click_count` hands every count to exactly one request, so
  a milestone or the last click is seen once. The list of switched-on endpoints is kept in memory for 30 seconds,
  so a click in a workspace without endpoints costs a map lookup. A new endpoint can therefore take up to
  30 seconds to hear about clicks on other server instances.
- **Broken destinations.** The health monitor calls the webhook service when a link changes to flagged.
- **Expiry.** The `webhooks` [background job](jobs.md) (every minute) looks for links that expired since each
  endpoint last looked (`webhooks.expiry_checked_at`), then sends whatever is due and trims the log.
- **Sending.** Deliveries are claimed with `FOR UPDATE SKIP LOCKED` and a two-minute lease, so replicas and the
  immediate send never send the same row twice at once. A server that dies mid-send leaves the row to be retried
  after the lease.

Queueing never breaks a redirect: if it fails, the failure is logged and the visitor is sent on as usual.

## Not included yet

Managing webhooks through the REST API, events for created or edited links, a `link.recovered` event, switching an
endpoint off automatically after days of failures, and filtering events by folder or tag.
