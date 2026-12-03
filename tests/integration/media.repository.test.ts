import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/server/db/schema";
import { DrizzleMediaRepository } from "@/server/repositories/drizzle/media.repository.drizzle";
import { connect, createUser, personalWorkspace, truncateAll } from "./helpers";

const { db, close } = connect();
const repo = new DrizzleMediaRepository(db);
afterAll(close);
beforeEach(() => truncateAll(db));

/** Every byte value, so a wrong encoding anywhere on the way would show. */
const data = new Uint8Array(512).map((_, i) => i % 256);

async function add(userId: string, workspaceId: string, byteSize = data.byteLength) {
  return repo.create({
    workspaceId,
    createdBy: userId,
    purpose: "preview",
    contentType: "image/webp",
    width: 12,
    height: 8,
    byteSize,
    contentHash: "abc",
    data,
  });
}

describe("DrizzleMediaRepository", () => {
  it("stores and returns the exact bytes, and leaves them out of the metadata", async () => {
    const user = await createUser(db);
    const saved = await add(user.id, await personalWorkspace(db, user.id));
    expect(saved).not.toHaveProperty("data");
    expect(await repo.findById(saved.id)).toEqual(saved);
    expect(await repo.readContent(saved.id)).toEqual(data);
    expect(await repo.readContent("00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("adds up what a workspace and the whole site use", async () => {
    const [a, b] = [await createUser(db), await createUser(db)];
    const [wa, wb] = [await personalWorkspace(db, a.id), await personalWorkspace(db, b.id)];
    expect(await repo.usage(wa)).toEqual({ workspace: 0, instance: 0 });
    await add(a.id, wa, 100);
    await add(a.id, wa, 50);
    await add(b.id, wb, 7);
    expect(await repo.usage(wa)).toEqual({ workspace: 150, instance: 157 });
  });

  it("outlives the person in a team, and goes with a deleted workspace", async () => {
    const user = await createUser(db);
    const [team] = await db.insert(schema.workspaces).values({ name: "Team" }).returning();
    if (!team) throw new Error("no team");
    const mine = await add(user.id, await personalWorkspace(db, user.id));
    const shared = await add(user.id, team.id);
    await db.delete(schema.user).where(eq(schema.user.id, user.id));
    expect(await repo.findById(mine.id)).toBeNull();
    expect((await repo.findById(shared.id))?.createdBy).toBeNull();
    await db.delete(schema.workspaces).where(eq(schema.workspaces.id, team.id));
    expect(await repo.findById(shared.id)).toBeNull();
  });
});
