import { describe, expect, it, vi } from "vitest";
import { RATE_LIMITS } from "@/lib/constants";
import { NotFoundError, RateLimitedError, UnauthorizedError, ValidationError } from "@/server/errors";
import type { LinktreeRead } from "@/server/ports/linktree-reader";
import { BioImportService } from "@/server/services/bio-import.service";
import { buildFixture, users } from "../support/fixtures";
import { linktreeHtml, linktreeLink } from "../support/linktree";

const PAGE: LinktreeRead = {
  status: "ok",
  html: linktreeHtml({ pageTitle: "Alice", links: [linktreeLink(1, "Shop", "https://shop.example/")] }),
};

async function setup(answer: LinktreeRead = PAGE) {
  const f = buildFixture();
  f.userRepo.rows.push({
    id: "alice",
    email: "alice@example.com",
    name: "alice",
    role: "user",
    banned: false,
  });
  await f.bio.saveProfile(users.alice, {
    handle: "alice",
    displayName: "Alice",
    bio: null,
    avatarUrl: null,
    theme: "paper",
    socials: [],
    showBadge: true,
    isPublished: true,
  });
  const read = vi.fn(async () => answer);
  return { f, read, imports: new BioImportService({ reader: { read }, pages: f.bio, abuse: f.abuse }) };
}

describe("BioImportService.readLinktree", () => {
  it("returns what is on the page and changes nothing", async () => {
    const { f, read, imports } = await setup();
    const page = await imports.readLinktree(users.alice, "https://linktr.ee/Alice");
    expect(read).toHaveBeenCalledWith("alice");
    expect(page.items).toEqual([{ kind: "link", label: "Shop", url: "https://shop.example/" }]);
    expect((await f.bio.getEditor(users.alice)).blocks).toHaveLength(0);
  });

  it("only asks Linktree for a real name, and only for someone signed in", async () => {
    const { read, imports } = await setup();
    await expect(imports.readLinktree(users.alice, "https://evil.example/a")).rejects.toThrow(
      "Linktree name",
    );
    await expect(imports.readLinktree(users.anon, "alice")).rejects.toBeInstanceOf(UnauthorizedError);
    expect(read).not.toHaveBeenCalled();
  });

  it("explains a missing, unreadable and empty page, and offers pasting", async () => {
    const missing = await setup({ status: "not_found" });
    await expect(missing.imports.readLinktree(users.alice, "alice")).rejects.toBeInstanceOf(NotFoundError);
    for (const answer of [
      { status: "failed" },
      { status: "ok", html: "<html></html>" },
      { status: "ok", html: linktreeHtml({}) },
    ] as const) {
      const { imports } = await setup(answer);
      const attempt = imports.readLinktree(users.alice, "alice");
      await expect(attempt).rejects.toBeInstanceOf(ValidationError);
      await expect(attempt).rejects.toThrow("You can paste your links instead.");
    }
  });

  it("is limited per person", async () => {
    const { imports } = await setup();
    for (let i = 0; i < RATE_LIMITS.bioImport.limit; i++) await imports.readLinktree(users.alice, "alice");
    await expect(imports.readLinktree(users.alice, "alice")).rejects.toBeInstanceOf(RateLimitedError);
  });
});

describe("BioImportService.addItems", () => {
  it("adds them in order and says which were refused", async () => {
    const { f, imports } = await setup();
    const result = await imports.addItems(users.alice, [
      { kind: "heading", label: "Shop" },
      { kind: "link", label: "Bad", url: "https://user:secret@shop.example/" },
      { kind: "link", label: "Good", url: "https://shop.example/" },
      { kind: "embed", label: "Film", url: "https://youtu.be/dQw4w9WgXcQ" },
      { kind: "embed", label: "Not a player", url: "https://shop.example/film" },
    ]);
    expect(result.added.map((block) => [block.kind, block.label])).toEqual([
      ["heading", "Shop"],
      ["link", "Good"],
      ["embed", "Film"],
    ]);
    expect(result.refused.map((r) => r.index)).toEqual([1, 4]);
    expect((await f.bio.getEditor(users.alice)).blocks.map((b) => b.label)).toEqual(["Shop", "Good", "Film"]);
  });

  it("does not hide a failure of our own", async () => {
    const { f } = await setup();
    const broken = new BioImportService({
      reader: { read: async () => PAGE },
      pages: { addBlock: () => Promise.reject(new Error("database is gone")) },
      abuse: f.abuse,
    });
    await expect(broken.addItems(users.alice, [{ kind: "heading", label: "Shop" }])).rejects.toThrow(
      "database is gone",
    );
  });
});
