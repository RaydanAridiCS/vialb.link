import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { LinkPreview, NewLink } from "@/server/domain/types";
import { DrizzleLinkPreviewRepository } from "@/server/repositories/drizzle/link-preview.repository.drizzle";
import { DrizzleLinkRepository } from "@/server/repositories/drizzle/link.repository.drizzle";
import { connect, truncateAll } from "./helpers";

const { db, close } = connect();
const links = new DrizzleLinkRepository(db);
const previews = new DrizzleLinkPreviewRepository(db);

const now = new Date("2026-06-01T12:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);

afterAll(close);
beforeEach(() => truncateAll(db));

const makeLink = (code: string, extra: Partial<NewLink> = {}) =>
  links.create({ code, destinationUrl: `https://${code}.example/`, ...extra });

const preview = (linkId: string, over: Partial<LinkPreview> = {}): LinkPreview => ({
  linkId,
  url: "https://a.example/",
  title: "A page",
  description: null,
  imageUrl: "https://a.example/a.png",
  imageWidth: 1200,
  imageHeight: 630,
  failures: 0,
  checkedAt: now,
  nextCheckAt: now,
  ...over,
});

describe("link previews", () => {
  it("stores one per link, replaces it, and forgets it with the link", async () => {
    const link = await makeLink("one");
    expect(await previews.find(link.id)).toBeNull();
    await previews.save(preview(link.id));
    await previews.save(preview(link.id, { title: "Newer", imageUrl: null, failures: 2 }));
    expect(await previews.find(link.id)).toEqual(
      preview(link.id, { title: "Newer", imageUrl: null, failures: 2 }),
    );
    await previews.save(preview("0197a000-0000-7000-8000-000000000000"));
    expect(await previews.find("0197a000-0000-7000-8000-000000000000")).toBeNull();
  });

  it("lists what is due, oldest first, and only links that show their page", async () => {
    const add = async (code: string, extra: Partial<NewLink>, nextCheckAt = now) => {
      const link = await makeLink(code, extra);
      await previews.save(preview(link.id, { nextCheckAt }));
      return link;
    };
    const second = await add("second", {}, later(-1000));
    const first = await add("first", {}, later(-2000));
    await add("future", {}, later(1000));
    await add("off", { isEnabled: false });
    await add("locked", { passwordHash: "x" });
    await add("expired", { expiresAt: later(-1) });
    await add("used", { maxClicks: 1, clickCount: 1 });
    const page = { heading: null, message: null, buttonText: null };
    await add("adult", { previewPage: { ...page, warning: "adult" } });
    const plain = await add("plain", { previewPage: { ...page, warning: "none" } });
    const gone = await add("gone", {});
    await links.softDelete([gone.id], now);
    await makeLink("never-read");

    expect((await previews.listDue(now, 10)).map((link) => link.id)).toEqual([first.id, second.id, plain.id]);
    expect((await previews.listDue(now, 1)).map((link) => link.destinationUrl)).toEqual([
      "https://first.example/",
    ]);
  });
});
