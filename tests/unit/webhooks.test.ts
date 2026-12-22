import { describe, expect, it } from "vitest";
import { parseClickThresholds, WEBHOOK_MAX_ATTEMPTS, WEBHOOK_RETRY_DELAYS_MS } from "@/lib/webhooks";
import { AesSecretBox } from "@/server/adapters/secret-box";
import { ForbiddenError, NotFoundError, RateLimitedError, ValidationError } from "@/server/errors";
import { signWebhook, verifyWebhook, webhookHeaders } from "@/server/lib/webhook-signature";
import { buildFixture, defined, SITE_URL, TEST_INSTANCE_KEY, users } from "../support/fixtures";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const HOUR = 3_600_000;
const editorOf = (id: string) => ({ ...users.alice, workspace: { id, role: "editor" as const } });

async function setup(options: Parameters<typeof buildFixture>[0] = {}) {
  const f = buildFixture(options);
  const { link } = await f.links.create(
    users.alice,
    { destinationUrl: "https://a.example/page", customCode: "promo", title: "Promo" },
    { ip: null },
  );
  return { f, link };
}

const click = (f: ReturnType<typeof buildFixture>, code: string) =>
  f.redirect.resolve({ code, userAgent: CHROME, searchParams: new URLSearchParams() });

describe("webhook signatures", () => {
  it("signs id, timestamp and body with the bytes behind the secret, as Standard Webhooks does", () => {
    const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
    const signature = signWebhook(secret, "msg_p5jXN8AQM9LWM0D4loKWxJek", 1614265330, '{"test": 2432232314}');
    expect(signature).toBe("v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=");
  });

  it("verifies what it signs, and refuses changed bodies, other secrets and old timestamps", () => {
    const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
    const body = '{"type":"webhook.test"}';
    const headers = webhookHeaders(secret, "msg_1", 1_800_000_000, body);
    const parts = {
      id: headers["webhook-id"],
      timestamp: headers["webhook-timestamp"],
      signature: headers["webhook-signature"],
    };
    expect(verifyWebhook(secret, parts, body, 1_800_000_010)).toBe(true);
    expect(verifyWebhook(secret, parts, `${body} `, 1_800_000_010)).toBe(false);
    expect(verifyWebhook("whsec_b3RoZXItc2VjcmV0LW90aGVyLXNlY3JldA==", parts, body, 1_800_000_010)).toBe(
      false,
    );
    expect(verifyWebhook(secret, parts, body, 1_800_000_000 + 301)).toBe(false);
    // Several signatures may be listed while a secret is being changed.
    expect(
      verifyWebhook(secret, { ...parts, signature: `v1,bm9wZQ== ${parts.signature}` }, body, 1_800_000_000),
    ).toBe(true);
  });

  it("seals secrets so only the same instance key opens them", () => {
    const box = new AesSecretBox(TEST_INSTANCE_KEY, "webhook-signing-secret");
    const sealed = box.seal("whsec_abc");
    expect(sealed).not.toContain("whsec_abc");
    expect(box.open(sealed)).toBe("whsec_abc");
    expect(box.seal("whsec_abc")).not.toBe(sealed); // a fresh IV every time
    expect(
      new AesSecretBox("another-instance-key-another-key", "webhook-signing-secret").open(sealed),
    ).toBeNull();
    expect(new AesSecretBox(TEST_INSTANCE_KEY, "other-purpose").open(sealed)).toBeNull();
    expect(box.open("garbage")).toBeNull();
  });
});

describe("click counts typed by people", () => {
  it("reads lists with k and m", () => {
    expect(parseClickThresholds("1000, 100 10k;1m")).toEqual([100, 1000, 10_000, 1_000_000]);
    expect(parseClickThresholds("1.5k")).toEqual([1500]);
    expect(parseClickThresholds("100, 100")).toEqual([100]);
    expect(parseClickThresholds("")).toEqual([]);
    expect(parseClickThresholds("ten")).toBeNull();
    expect(parseClickThresholds("0")).toBeNull();
    expect(parseClickThresholds("1.5")).toBeNull();
  });
});

describe("managing endpoints", () => {
  it("adds an endpoint, shows the secret once and stores it sealed", async () => {
    const { f } = await setup();
    const { webhook, secret } = await f.webhooks.create(users.alice, {
      url: " https://hooks.example.com/vialb#ignored ",
      description: "  Sales  ",
      events: ["link.expired", "link.clicks_reached", "nonsense"],
      clickThresholds: [1000, 100, 100],
    });
    expect(secret).toMatch(/^whsec_[A-Za-z0-9+/]{32}$/);
    expect(webhook).toMatchObject({
      url: "https://hooks.example.com/vialb",
      description: "Sales",
      events: ["link.clicks_reached", "link.expired"],
      clickThresholds: [100, 1000],
      enabled: true,
      workspaceId: "ws-alice",
    });
    expect(webhook.secretSealed).not.toContain(secret);
    expect(await f.webhooks.list(users.alice)).toHaveLength(1);
    expect(await f.webhooks.list(users.bob)).toHaveLength(0);
  });

  it("only takes public https addresses", async () => {
    const { f } = await setup();
    const add = (url: string) => f.webhooks.create(users.alice, { url, events: ["link.expired"] });
    await expect(add("http://hooks.example.com")).rejects.toThrow("https://");
    await expect(add("https://localhost/hook")).rejects.toThrow("public internet");
    await expect(add("https://127.0.0.1/hook")).rejects.toThrow("public internet");
    await expect(add("https://0x7f.1/hook")).rejects.toThrow("public internet");
    await expect(add("https://[::1]/hook")).rejects.toThrow("public internet");
    await expect(add("https://10.0.0.5/hook")).rejects.toThrow("public internet");
    await expect(add("https://intranet/hook")).rejects.toThrow("public internet");
    await expect(add("https://user:pw@hooks.example.com")).rejects.toThrow("user name");
    await expect(add("not a url")).rejects.toThrow("full address");
    await expect(add(`https://hooks.example.com/${"a".repeat(2000)}`)).rejects.toThrow("too long");
  });

  it("lets intranet instances use private and plain http addresses", async () => {
    const { f } = await setup({ webhooksAllowPrivate: true });
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "http://127.0.0.1:9000/hook",
      events: ["link.expired"],
    });
    expect(webhook.url).toBe("http://127.0.0.1:9000/hook");
  });

  it("checks events, click counts and the per-workspace limit", async () => {
    const { f } = await setup();
    const add = (input: Partial<Parameters<typeof f.webhooks.create>[1]>) =>
      f.webhooks.create(users.alice, {
        url: "https://hooks.example.com",
        events: ["link.expired"],
        ...input,
      });
    await expect(add({ events: [] })).rejects.toThrow("at least one event");
    await expect(add({ events: ["link.clicks_reached"] })).rejects.toThrow("at least one click count");
    await expect(add({ events: ["link.clicks_reached"], clickThresholds: [0] })).rejects.toThrow(
      ValidationError,
    );
    await expect(
      add({ events: ["link.clicks_reached"], clickThresholds: [1, 2, 3, 4, 5, 6] }),
    ).rejects.toThrow("at most 5");
    await expect(add({ description: "x".repeat(101) })).rejects.toThrow("description");
    for (let i = 0; i < 5; i++) await add({});
    await expect(add({})).rejects.toThrow("at most 5 webhooks");
  });

  it("is for owners and admins only, and never reaches another workspace's endpoints", async () => {
    const { f } = await setup();
    await expect(f.webhooks.list(editorOf("ws-alice"))).rejects.toThrow(ForbiddenError);
    await expect(
      f.webhooks.create(editorOf("ws-alice"), { url: "https://hooks.example.com", events: ["link.expired"] }),
    ).rejects.toThrow(ForbiddenError);
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.expired"],
    });
    await expect(f.webhooks.update(users.bob, webhook.id, { enabled: false })).rejects.toThrow(NotFoundError);
    await expect(f.webhooks.remove(users.bob, webhook.id)).rejects.toThrow(NotFoundError);
    await expect(f.webhooks.sendTest(users.bob, webhook.id)).rejects.toThrow(NotFoundError);
    await expect(f.webhooks.deliveries(users.bob, webhook.id)).rejects.toThrow(NotFoundError);
  });

  it("rolls the secret: the old one stops signing at once", async () => {
    const { f } = await setup();
    const { webhook, secret } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.expired"],
    });
    const fresh = await f.webhooks.rollSecret(users.alice, webhook.id);
    expect(fresh).not.toBe(secret);
    await f.webhooks.sendTest(users.alice, webhook.id);
    const request = defined(f.webhookSender.sent[0]);
    const parts = {
      id: defined(request.headers["webhook-id"]),
      timestamp: defined(request.headers["webhook-timestamp"]),
      signature: defined(request.headers["webhook-signature"]),
    };
    const now = Math.floor(f.clock.now().getTime() / 1000);
    expect(verifyWebhook(fresh, parts, request.body, now)).toBe(true);
    expect(verifyWebhook(secret, parts, request.body, now)).toBe(false);
  });
});

describe("test events", () => {
  it("sends a signed test now and logs it", async () => {
    const { f } = await setup();
    const { webhook, secret } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com/in",
      events: ["link.expired"],
    });
    const delivery = await f.webhooks.sendTest(users.alice, webhook.id);
    expect(delivery).toMatchObject({
      status: "delivered",
      attempts: 1,
      responseStatus: 200,
      lastError: null,
    });
    const request = defined(f.webhookSender.sent[0]);
    expect(request.url).toBe("https://hooks.example.com/in");
    expect(JSON.parse(request.body)).toEqual({
      type: "webhook.test",
      timestamp: f.clock.now().toISOString(),
      data: { workspaceId: "ws-alice", webhookId: webhook.id, message: expect.any(String) },
    });
    expect(request.headers["webhook-id"]).toMatch(/^msg_/);
    expect(
      verifyWebhook(
        secret,
        {
          id: defined(request.headers["webhook-id"]),
          timestamp: defined(request.headers["webhook-timestamp"]),
          signature: defined(request.headers["webhook-signature"]),
        },
        request.body,
        Math.floor(f.clock.now().getTime() / 1000),
      ),
    ).toBe(true);
    expect((await f.webhooks.deliveries(users.alice, webhook.id)).map((d) => d.eventType)).toEqual([
      "webhook.test",
    ]);
  });

  it("does not retry a failed test, and limits how often people can press the button", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com/in",
      events: ["link.expired"],
    });
    f.webhookSender.respond = () => ({ ok: false, status: 500, error: "Answered 500" });
    const delivery = await f.webhooks.sendTest(users.alice, webhook.id);
    expect(delivery).toMatchObject({
      status: "failed",
      attempts: 1,
      responseStatus: 500,
      lastError: "Answered 500",
    });
    for (let i = 1; i < 20; i++) await f.webhooks.sendTest(users.alice, webhook.id);
    await expect(f.webhooks.sendTest(users.alice, webhook.id)).rejects.toThrow(RateLimitedError);
  });

  it("will not test a switched-off endpoint", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.expired"],
    });
    await f.webhooks.update(users.alice, webhook.id, { enabled: false });
    await expect(f.webhooks.sendTest(users.alice, webhook.id)).rejects.toThrow("Switch the endpoint on");
  });
});

describe("link events", () => {
  it("sends click milestones once each, with the link and no visitor data", async () => {
    const { f, link } = await setup();
    await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [2, 3],
    });
    for (let i = 0; i < 4; i++) await click(f, "promo");
    await f.webhooks.idle();

    const bodies = f.webhookSender.bodies();
    expect(bodies.map((b) => [b.type, b.data.threshold])).toEqual([
      ["link.clicks_reached", 2],
      ["link.clicks_reached", 3],
    ]);
    expect(bodies[0]?.data).toEqual({
      workspaceId: "ws-alice",
      threshold: 2,
      link: {
        id: link.id,
        code: "promo",
        kind: "link",
        shortUrl: `${SITE_URL}/promo`,
        destinationUrl: "https://a.example/page",
        title: "Promo",
        tags: [],
        clickCount: 2,
        maxClicks: null,
        expiresAt: null,
        enabled: true,
      },
    });
    expect(JSON.stringify(bodies)).not.toMatch(/ip|userAgent|country|visitor/i);
  });

  it("says when a link uses its last click, also through the password page", async () => {
    const f = buildFixture();
    await f.links.create(
      users.alice,
      {
        destinationUrl: "https://a.example/secret",
        customCode: "locked",
        maxClicks: 1,
        password: "hunter22",
      },
      { ip: null },
    );
    await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.limit_reached"],
    });
    await f.redirect.unlock({ code: "locked", password: "hunter22", ip: "203.0.113.9" });
    await f.webhooks.idle();
    expect(f.webhookSender.bodies().map((b) => b.type)).toEqual(["link.limit_reached"]);
    expect(f.webhookSender.bodies()[0]?.data).toMatchObject({
      link: { code: "locked", clickCount: 1, maxClicks: 1 },
    });
  });

  it("ignores other workspaces, unsubscribed events and switched-off endpoints", async () => {
    const { f } = await setup();
    await f.webhooks.create(users.bob, {
      url: "https://bob.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [1],
    });
    await f.webhooks.create(users.alice, { url: "https://a.example.com", events: ["link.expired"] });
    const { webhook: off } = await f.webhooks.create(users.alice, {
      url: "https://off.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [1],
    });
    await f.webhooks.update(users.alice, off.id, { enabled: false });
    await click(f, "promo");
    await f.webhooks.idle();
    expect(f.webhookSender.sent).toHaveLength(0);
  });

  it("names a link's own domain in its short address", async () => {
    const { f, link } = await setup();
    const domain = await f.domains.add(users.alice, "go.example.com");
    await f.domainRepo.update(domain.id, { verifiedAt: f.clock.now() });
    await f.linkRepo.update(link.id, { domainId: domain.id });
    await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [1],
    });
    await click(f, "promo");
    await f.webhooks.idle();
    expect(f.webhookSender.bodies()[0]?.data).toMatchObject({
      link: { shortUrl: "https://go.example.com/promo" },
    });
  });

  it("sends broken destinations when the health monitor flags a link", async () => {
    const { f, link } = await setup({ healthMonitorEnabled: true, healthFailureThreshold: 2 });
    await f.webhooks.create(users.alice, { url: "https://hooks.example.com", events: ["link.broken"] });
    f.probe.fail("https://a.example/page", "not_found", 404);
    await f.healthMonitor.runDue();
    f.clock.advance(HOUR + 1);
    await f.healthMonitor.runDue();
    await f.webhooks.idle();
    // Still flagged on the next check: no second event.
    f.clock.advance(25 * HOUR);
    await f.healthMonitor.runDue();
    await f.webhooks.idle();

    expect(f.webhookSender.bodies().map((b) => b.type)).toEqual(["link.broken"]);
    expect(f.webhookSender.bodies()[0]?.data).toMatchObject({
      link: { id: link.id, code: "promo" },
      check: { reason: "not_found", statusCode: 404, failingUrl: "https://a.example/page" },
    });
  });

  it("sends expiries found by the scheduler, from when the endpoint was added, once", async () => {
    const { f, link } = await setup();
    const { link: old } = await f.links.create(
      users.alice,
      { destinationUrl: "https://a.example/old", customCode: "old" },
      { ip: null },
    );
    // Expired before the endpoint existed: never sent.
    await f.linkRepo.update(old.id, { expiresAt: new Date(f.clock.now().getTime() - HOUR) });
    const expiresAt = new Date(f.clock.now().getTime() + HOUR);
    await f.linkRepo.update(link.id, { expiresAt });
    await f.webhooks.create(users.alice, { url: "https://hooks.example.com", events: ["link.expired"] });

    expect(await f.webhooks.runDue()).toContain("0 expiry events queued");
    f.clock.advance(HOUR + 1);
    expect(await f.webhooks.runDue()).toContain("1 expiry events queued, 1 delivered");
    f.clock.advance(60_000);
    await f.webhooks.runDue();

    expect(f.webhookSender.bodies().map((b) => [b.type, (b.data.link as { code: string }).code])).toEqual([
      ["link.expired", "promo"],
    ]);
    expect(f.webhookSender.bodies()[0]?.timestamp).toBe(expiresAt.toISOString());
  });

  it("pages through many links that expire at the same moment", async () => {
    const f = buildFixture();
    await f.webhooks.create(users.alice, { url: "https://hooks.example.com", events: ["link.expired"] });
    const at = new Date(f.clock.now().getTime() + HOUR);
    for (let i = 0; i < 205; i++) {
      await f.linkRepo.create({
        code: `bulk${i}`,
        destinationUrl: "https://a.example/x",
        workspaceId: "ws-alice",
        expiresAt: at,
      });
    }
    f.clock.advance(2 * HOUR);
    expect(await f.webhooks.runDue()).toContain("205 expiry events queued");
  });

  it("does not replay old expiries when the event is switched on later", async () => {
    const { f, link } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.limit_reached"],
    });
    await f.linkRepo.update(link.id, { expiresAt: new Date(f.clock.now().getTime() + HOUR) });
    f.clock.advance(2 * HOUR);
    await f.webhooks.update(users.alice, webhook.id, { events: ["link.limit_reached", "link.expired"] });
    await f.webhooks.runDue();
    expect(f.webhookSender.sent).toHaveLength(0);
  });
});

describe("delivery and retries", () => {
  it("retries with growing gaps, then gives up", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [1],
    });
    f.webhookSender.respond = () => ({ ok: false, status: 503, error: "Answered 503" });
    await click(f, "promo");
    await f.webhooks.idle();
    let [delivery] = await f.webhooks.deliveries(users.alice, webhook.id);
    expect(delivery).toMatchObject({ status: "pending", attempts: 1, responseStatus: 503 });

    // Not due yet: nothing is sent.
    await f.webhooks.runDue();
    expect(f.webhookSender.sent).toHaveLength(1);

    for (const delay of WEBHOOK_RETRY_DELAYS_MS) {
      f.clock.advance(delay);
      await f.webhooks.runDue();
    }
    [delivery] = await f.webhooks.deliveries(users.alice, webhook.id);
    expect(delivery).toMatchObject({ status: "failed", attempts: WEBHOOK_MAX_ATTEMPTS });
    expect(f.webhookSender.sent).toHaveLength(WEBHOOK_MAX_ATTEMPTS);
    // Every try carries the same id, so the receiver can tell a repeat.
    expect(new Set(f.webhookSender.sent.map((r) => r.headers["webhook-id"])).size).toBe(1);
  });

  it("delivers on a later try once the endpoint is back", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [1],
    });
    f.webhookSender.respond = () => ({ ok: false, status: null, error: "No answer within 10 seconds" });
    await click(f, "promo");
    await f.webhooks.idle();
    f.webhookSender.respond = () => ({ ok: true, status: 204, error: null });
    f.clock.advance(60_000);
    expect(await f.webhooks.runDue()).toContain("1 delivered");
    expect((await f.webhooks.deliveries(users.alice, webhook.id))[0]).toMatchObject({
      status: "delivered",
      attempts: 2,
      responseStatus: 204,
      lastError: null,
    });
  });

  it("switching an endpoint off gives up on what it still had to send", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [1],
    });
    f.webhookSender.respond = () => ({ ok: false, status: 500, error: "Answered 500" });
    await click(f, "promo");
    await f.webhooks.idle();
    await f.webhooks.update(users.alice, webhook.id, { enabled: false });
    expect((await f.webhooks.deliveries(users.alice, webhook.id))[0]).toMatchObject({
      status: "failed",
      lastError: "The endpoint was switched off",
    });
    f.clock.advance(HOUR);
    await f.webhooks.runDue();
    expect(f.webhookSender.sent).toHaveLength(1);
  });

  it("resends a finished delivery with the same id and body", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.expired"],
    });
    const first = await f.webhooks.sendTest(users.alice, webhook.id);
    const again = await f.webhooks.resend(users.alice, first.id);
    expect(again.id).not.toBe(first.id);
    expect(again).toMatchObject({ eventId: first.eventId, payload: first.payload, status: "delivered" });
    expect(f.webhookSender.sent[1]?.body).toBe(f.webhookSender.sent[0]?.body);
    await expect(f.webhooks.resend(users.bob, first.id)).rejects.toThrow(NotFoundError);
  });

  it("reports an unreadable secret instead of sending unsigned", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.expired"],
    });
    await f.webhookRepo.update(webhook.id, { secretSealed: "v1.broken.broken.broken" });
    const delivery = await f.webhooks.sendTest(users.alice, webhook.id);
    expect(delivery).toMatchObject({
      status: "failed",
      lastError: expect.stringContaining("Roll the secret"),
    });
    expect(f.webhookSender.sent).toHaveLength(0);
  });

  it("keeps the delivery log for 30 days", async () => {
    const { f } = await setup();
    const { webhook } = await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.expired"],
    });
    await f.webhooks.sendTest(users.alice, webhook.id);
    f.clock.advance(31 * 24 * HOUR);
    await f.webhooks.runDue();
    expect(await f.webhooks.deliveries(users.alice, webhook.id)).toHaveLength(0);
  });

  it("never lets a failing queue break a redirect", async () => {
    const { f } = await setup();
    await f.webhooks.create(users.alice, {
      url: "https://hooks.example.com",
      events: ["link.clicks_reached"],
      clickThresholds: [1],
    });
    f.webhookRepo.enqueue = async () => {
      throw new Error("database is down");
    };
    expect(await click(f, "promo")).toMatchObject({
      kind: "redirect",
      destination: "https://a.example/page",
    });
  });
});
