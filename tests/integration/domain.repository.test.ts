import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UniqueViolationError } from "@/server/errors";
import { DrizzleDomainRepository } from "@/server/repositories/drizzle/domain.repository.drizzle";
import { DrizzleLinkRepository } from "@/server/repositories/drizzle/link.repository.drizzle";
import { connect, createUser, personalWorkspace, truncateAll } from "./helpers";

const { db, close } = connect();
const domains = new DrizzleDomainRepository(db);
const links = new DrizzleLinkRepository(db);

afterAll(close);
beforeEach(() => truncateAll(db));

async function workspace() {
  const user = await createUser(db);
  return { userId: user.id, workspaceId: await personalWorkspace(db, user.id) };
}

const add = (workspaceId: string, hostname: string, createdBy: string | null = null) =>
  domains.create({ workspaceId, hostname, verificationToken: `token-${hostname}`, createdBy });

describe("domains", () => {
  it("adds, lists with link counts, finds and updates", async () => {
    const { userId, workspaceId } = await workspace();
    const go = await add(workspaceId, "go.example.com", userId);
    await add(workspaceId, "a.example.com");
    expect(go).toMatchObject({
      hostname: "go.example.com",
      verifiedAt: null,
      rootRedirectUrl: null,
      createdBy: userId,
    });

    await links.create({ code: "d-a", destinationUrl: "https://a.example/", workspaceId, domainId: go.id });
    const gone = await links.create({
      code: "d-b",
      destinationUrl: "https://b.example/",
      workspaceId,
      domainId: go.id,
    });
    await links.softDelete([gone.id], new Date());
    expect((await links.findByCode("d-a"))?.domainId).toBe(go.id);

    expect((await domains.list(workspaceId)).map((d) => [d.hostname, d.linkCount])).toEqual([
      ["a.example.com", 0],
      ["go.example.com", 1], // deleted links are not counted
    ]);
    expect(await domains.count(workspaceId)).toBe(2);
    expect((await domains.findManyByIds([go.id, go.id])).map((d) => d.id)).toEqual([go.id]);
    expect(await domains.findManyByIds([])).toEqual([]);

    expect(await domains.findVerifiedByHostname("go.example.com")).toBeNull();
    const at = new Date("2026-12-22T10:00:00Z");
    const verified = await domains.update(go.id, {
      verifiedAt: at,
      lastCheckedAt: at,
      rootRedirectUrl: "https://example.com/",
    });
    expect(verified).toMatchObject({
      verifiedAt: at,
      lastCheckedAt: at,
      rootRedirectUrl: "https://example.com/",
    });
    expect((await domains.findVerifiedByHostname("go.example.com"))?.id).toBe(go.id);
    expect(await domains.update("00000000-0000-4000-8000-000000000000", { lastCheckedAt: at })).toBeNull();
  });

  it("allows a name once per workspace, and verified in one workspace only", async () => {
    const a = await workspace();
    const b = await workspace();
    const mine = await add(a.workspaceId, "go.example.com");
    await expect(add(a.workspaceId, "go.example.com")).rejects.toBeInstanceOf(UniqueViolationError);
    const theirs = await add(b.workspaceId, "go.example.com");
    await domains.update(mine.id, { verifiedAt: new Date() });
    await expect(domains.update(theirs.id, { verifiedAt: new Date() })).rejects.toBeInstanceOf(
      UniqueViolationError,
    );
    // Checking it again without verifying is fine.
    await expect(domains.update(theirs.id, { lastCheckedAt: new Date() })).resolves.toMatchObject({
      verifiedAt: null,
    });
  });

  it("keeps the links of a removed domain, back on this site's address", async () => {
    const { workspaceId } = await workspace();
    const go = await add(workspaceId, "go.example.com");
    const link = await links.create({
      code: "d-keep",
      destinationUrl: "https://a.example/",
      workspaceId,
      domainId: go.id,
    });
    expect(await domains.delete(go.id)).toBe(true);
    expect(await domains.delete(go.id)).toBe(false);
    expect((await links.findById(link.id))?.domainId).toBeNull();
  });

  it("takes links off their domain when they move to another workspace", async () => {
    const a = await workspace();
    const b = await workspace();
    const go = await add(a.workspaceId, "go.example.com");
    const link = await links.create({
      code: "d-move",
      destinationUrl: "https://a.example/",
      workspaceId: a.workspaceId,
      domainId: go.id,
    });
    expect(await links.moveToWorkspace([link.id], a.workspaceId, b.workspaceId)).toBe(1);
    expect((await links.findById(link.id))?.domainId).toBeNull();
  });
});
