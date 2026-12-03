import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { bioProfiles, bioViews } from "@/server/db/schema";
import type { NewBioView } from "@/server/domain/types";
import { DrizzleBioRepository } from "@/server/repositories/drizzle/bio.repository.drizzle";
import { DrizzleBioViewRepository } from "@/server/repositories/drizzle/bio-view.repository.drizzle";
import { connect, createUser, truncateAll } from "./helpers";

const { db, close } = connect();
const views = new DrizzleBioViewRepository(db);

afterAll(close);
beforeEach(() => truncateAll(db));

const range = { from: new Date("2026-03-01T00:00:00Z"), to: new Date("2026-03-04T00:00:00Z") };

async function page() {
  const user = await createUser(db);
  await db.insert(bioProfiles).values({ userId: user.id, handle: `h_${user.id.slice(-8)}`, theme: "paper" });
  return (occurredAt: string, over: Partial<NewBioView> = {}): NewBioView => ({
    userId: user.id,
    occurredAt: new Date(occurredAt),
    visitorHash: "a",
    country: "LB",
    referrerHost: null,
    deviceType: "mobile",
    ...over,
  });
}

describe("DrizzleBioViewRepository", () => {
  it("counts views and visitors of one page, with empty days in between", async () => {
    const [view, other] = [await page(), await page()];
    await views.record(view("2026-03-01T00:00:00Z"));
    await views.record(view("2026-03-01T23:59:59Z", { country: null, referrerHost: "t.co" }));
    await views.record(view("2026-03-03T10:00:00Z", { visitorHash: "b", deviceType: "desktop" }));
    await views.record(view("2026-03-04T00:00:00Z")); // the end is not part of the range
    await views.record(other("2026-03-02T10:00:00Z"));

    const { userId } = view("2026-03-01T00:00:00Z");
    expect(await views.summary(userId, range)).toEqual({ views: 3, visitors: 2 });
    expect((await views.timeseries(userId, range, "day")).map((p) => p.clicks)).toEqual([2, 0, 1]);
    expect(await views.top(userId, range, "country", 5)).toEqual([
      { value: "LB", clicks: 2 },
      { value: "Unknown", clicks: 1 },
    ]);
    expect(await views.top(userId, range, "referrer_host", 1)).toEqual([{ value: "Unknown", clicks: 2 }]);
    expect(await views.top(userId, range, "device_type", 5)).toEqual([
      { value: "mobile", clicks: 2 },
      { value: "desktop", clicks: 1 },
    ]);
  });

  it("deletes the oldest first, and everything when the page goes", async () => {
    const view = await page();
    for (const day of ["01", "02", "03"]) await views.record(view(`2026-03-${day}T10:00:00Z`));
    expect(await views.deleteOlderThan(new Date("2026-03-03T10:00:00Z"), 1)).toBe(1);
    expect(await views.deleteOlderThan(new Date("2026-03-03T10:00:00Z"), 10)).toBe(1);
    expect(await db.select().from(bioViews)).toHaveLength(1);
    await new DrizzleBioRepository(db).deleteProfile(view("2026-03-01T00:00:00Z").userId);
    expect(await db.select().from(bioViews)).toHaveLength(0);
  });
});
