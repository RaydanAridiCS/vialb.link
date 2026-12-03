import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { bioProfiles } from "@/server/db/schema";
import { DrizzleBioRepository } from "@/server/repositories/drizzle/bio.repository.drizzle";
import { DrizzleBioSubscriberRepository } from "@/server/repositories/drizzle/bio-subscriber.repository.drizzle";
import { connect, createUser, truncateAll } from "./helpers";

const { db, close } = connect();
const subscribers = new DrizzleBioSubscriberRepository(db);

afterAll(close);
beforeEach(() => truncateAll(db));

async function page(): Promise<string> {
  const user = await createUser(db);
  await db.insert(bioProfiles).values({ userId: user.id, handle: `h_${user.id.slice(-8)}`, theme: "paper" });
  return user.id;
}

const entry = (userId: string, email: string, createdAt = "2026-03-01T10:00:00Z") => ({
  userId,
  email,
  consentText: "I agree",
  createdAt: new Date(createdAt),
});

describe("DrizzleBioSubscriberRepository", () => {
  it("keeps an address once per page", async () => {
    const [a, b] = [await page(), await page()];
    expect(await subscribers.add(entry(a, "x@example.com"))).toBe(true);
    expect(await subscribers.add(entry(a, "x@example.com"))).toBe(false);
    expect(await subscribers.add(entry(b, "x@example.com"))).toBe(true);
    expect(await subscribers.count(a)).toBe(1);
  });

  it("lists newest first and takes the search literally", async () => {
    const userId = await page();
    await subscribers.add(entry(userId, "a_b@example.com", "2026-03-01T10:00:00Z"));
    await subscribers.add(entry(userId, "axb@example.com", "2026-03-02T10:00:00Z"));
    await subscribers.add(entry(userId, "100%@example.com", "2026-03-03T10:00:00Z"));
    const list = async (query: string, offset = 0, limit = 10) => {
      const { items, total } = await subscribers.list(userId, { query, offset, limit });
      return [total, ...items.map((s) => s.email)];
    };
    expect(await list("")).toEqual([3, "100%@example.com", "axb@example.com", "a_b@example.com"]);
    expect(await list("", 1, 1)).toEqual([3, "axb@example.com"]);
    expect(await list("a_b")).toEqual([1, "a_b@example.com"]);
    expect(await list("%")).toEqual([1, "100%@example.com"]);
  });

  it("only removes from the page it is asked about, and goes with the page", async () => {
    const [a, b] = [await page(), await page()];
    await subscribers.add(entry(a, "x@example.com"));
    const id = (await subscribers.list(a, { query: "", offset: 0, limit: 1 })).items[0]?.id ?? "";
    await subscribers.remove(b, id);
    expect(await subscribers.count(a)).toBe(1);
    await subscribers.remove(a, id);
    expect(await subscribers.count(a)).toBe(0);

    await subscribers.add(entry(a, "y@example.com"));
    await new DrizzleBioRepository(db).deleteProfile(a);
    expect(await subscribers.count(a)).toBe(0);
  });
});
