import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { NewWebhookDelivery } from "@/server/domain/types";
import { DrizzleLinkRepository } from "@/server/repositories/drizzle/link.repository.drizzle";
import { DrizzleWebhookRepository } from "@/server/repositories/drizzle/webhook.repository.drizzle";
import { connect, createUser, personalWorkspace, truncateAll } from "./helpers";

const { db, close } = connect();
const webhooks = new DrizzleWebhookRepository(db);
const links = new DrizzleLinkRepository(db);

afterAll(close);
beforeEach(() => truncateAll(db));

const T0 = new Date("2026-06-01T12:00:00Z");
const at = (ms: number) => new Date(T0.getTime() + ms);

async function endpoint(workspaceId?: string) {
  const user = await createUser(db);
  const ws = workspaceId ?? (await personalWorkspace(db, user.id));
  const webhook = await webhooks.create({
    workspaceId: ws,
    url: "https://hooks.example.com/in",
    description: null,
    events: ["link.clicks_reached", "link.expired"],
    clickThresholds: [100, 1000],
    secretSealed: "v1.sealed",
    createdBy: user.id,
    expiryCheckedAt: T0,
  });
  return { webhook, workspaceId: ws };
}

const delivery = (webhookId: string, dedupeKey: string | null, nextAttemptAt = T0): NewWebhookDelivery => ({
  webhookId,
  eventId: `msg_${dedupeKey ?? Math.random()}`,
  eventType: "link.clicks_reached",
  dedupeKey,
  payload: '{"type":"link.clicks_reached"}',
  nextAttemptAt,
});

describe("webhook endpoints", () => {
  it("creates, lists, finds, updates and deletes with their deliveries", async () => {
    const { webhook, workspaceId } = await endpoint();
    expect(webhook).toMatchObject({
      events: ["link.clicks_reached", "link.expired"],
      clickThresholds: [100, 1000],
      enabled: true,
    });
    expect((await webhooks.list(workspaceId)).map((w) => w.id)).toEqual([webhook.id]);
    expect(await webhooks.count(workspaceId)).toBe(1);
    expect((await webhooks.findManyByIds([webhook.id, webhook.id])).map((w) => w.id)).toEqual([webhook.id]);

    const off = await webhooks.update(webhook.id, { enabled: false, clickThresholds: [] });
    expect(off).toMatchObject({ enabled: false, clickThresholds: [] });
    expect(await webhooks.listEnabled()).toEqual([]);

    await webhooks.enqueue([delivery(webhook.id, "a")]);
    expect(await webhooks.delete(webhook.id)).toBe(true);
    expect(await webhooks.findById(webhook.id)).toBeNull();
    expect(await webhooks.listDeliveries(webhook.id, 10)).toEqual([]);
  });
});

describe("webhook deliveries", () => {
  it("adds each event once per endpoint, but any number of tests and resends", async () => {
    const { webhook } = await endpoint();
    const { webhook: other } = await endpoint();
    const first = await webhooks.enqueue([
      delivery(webhook.id, "clicks:x:100"),
      delivery(other.id, "clicks:x:100"),
    ]);
    expect(first).toHaveLength(2);
    expect(await webhooks.enqueue([delivery(webhook.id, "clicks:x:100")])).toEqual([]);
    expect(await webhooks.enqueue([delivery(webhook.id, null), delivery(webhook.id, null)])).toHaveLength(2);
    expect(await webhooks.listDeliveries(webhook.id, 10)).toHaveLength(3);
  });

  it("hands each due delivery to one claimer only, and frees it after the lease", async () => {
    const { webhook } = await endpoint();
    const rows = Array.from({ length: 10 }, (_, i) => delivery(webhook.id, `k${i}`));
    await webhooks.enqueue([...rows, delivery(webhook.id, "later", at(60_000))]);

    const claims = await Promise.all(Array.from({ length: 4 }, () => webhooks.claimDue(T0, at(120_000), 4)));
    const ids = claims.flat().map((d) => d.id);
    expect(ids).toHaveLength(10); // the one due later is not taken
    expect(new Set(ids).size).toBe(10);
    expect(await webhooks.claimDue(at(1000), at(121_000), 50)).toEqual([]);

    // A crashed sender's lease runs out: the rows can be taken again.
    expect(await webhooks.claimDue(at(120_000), at(240_000), 50)).toHaveLength(11);
  });

  it("claims one delivery for an immediate send, unless it is taken or finished", async () => {
    const { webhook } = await endpoint();
    const [row] = await webhooks.enqueue([delivery(webhook.id, "one", at(60_000))]);
    const id = row?.id ?? "";
    expect((await webhooks.claimOne(id, T0, at(120_000)))?.id).toBe(id); // not due yet does not matter here
    expect(await webhooks.claimOne(id, T0, at(120_000))).toBeNull();
    await webhooks.updateDelivery(id, {
      status: "delivered",
      lockedUntil: null,
      deliveredAt: T0,
      attempts: 1,
    });
    expect(await webhooks.claimOne(id, at(1), at(120_000))).toBeNull();
    expect(await webhooks.findDelivery(id)).toMatchObject({ status: "delivered", attempts: 1 });
  });

  it("gives up on pending deliveries and prunes old finished ones", async () => {
    const { webhook } = await endpoint();
    const [done, pending] = await webhooks.enqueue([
      delivery(webhook.id, "done"),
      delivery(webhook.id, "pending"),
    ]);
    await webhooks.updateDelivery(done?.id ?? "", { status: "delivered" });
    // Rows are stamped with the database clock. Pending rows are never pruned, however old.
    expect(await webhooks.pruneDeliveries(new Date(Date.now() - 3_600_000))).toBe(0);
    expect(await webhooks.pruneDeliveries(new Date(Date.now() + 60_000))).toBe(1);
    expect((await webhooks.listDeliveries(webhook.id, 10)).map((d) => d.id)).toEqual([pending?.id]);
    expect(await webhooks.failPending(webhook.id, "The endpoint was switched off", T0)).toBe(1);
    expect(await webhooks.findDelivery(pending?.id ?? "")).toMatchObject({
      status: "failed",
      lastError: "The endpoint was switched off",
    });
  });
});

describe("expired links for webhooks", () => {
  it("lists live, enabled links that expired in a window, and pages through equal times", async () => {
    const { workspaceId } = await endpoint();
    const make = (code: string, expiresAt: Date | null, extra: { isEnabled?: boolean } = {}) =>
      links.create({ code, destinationUrl: "https://a.example/", workspaceId, expiresAt, ...extra });
    await make("before", at(-1));
    const a = await make("a", at(1000));
    const b = await make("b", at(1000));
    await make("c", at(2000));
    await make("off", at(1000), { isEnabled: false });
    await make("never", null);
    await make("future", at(10_000));
    const gone = await make("gone", at(1500));
    await links.softDelete([gone.id], T0);

    const all = await links.listExpiredBetween(workspaceId, T0, at(5000), 10);
    expect(all.map((l) => l.code)).toEqual([
      ...[a, b].sort((x, y) => (x.id < y.id ? -1 : 1)).map((l) => l.code),
      "c",
    ]);

    const [firstOfTwo] = await links.listExpiredBetween(workspaceId, T0, at(5000), 1);
    const rest = await links.listExpiredBetween(workspaceId, at(1000), at(5000), 10, firstOfTwo?.id);
    expect(rest.map((l) => l.code)).toHaveLength(2);
    expect(rest.map((l) => l.code)).toContain("c");
  });
});
