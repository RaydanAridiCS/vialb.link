import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/server/db/schema";
import { DrizzleAdminLogRepository } from "@/server/repositories/drizzle/admin-log.repository.drizzle";
import { DrizzleLinkRepository } from "@/server/repositories/drizzle/link.repository.drizzle";
import { DrizzleUserRepository } from "@/server/repositories/drizzle/user.repository.drizzle";
import { connect, createUser, personalWorkspace, truncateAll } from "./helpers";

const { db, close } = connect();

afterAll(close);
beforeEach(() => truncateAll(db));

describe("DrizzleAdminLogRepository", () => {
  const repo = new DrizzleAdminLogRepository(db);

  it("stores actions and lists them newest first, with current names and an account filter", async () => {
    const admin = await createUser(db, { name: "Root", role: "admin" });
    const person = await createUser(db, { name: "Your Name" });
    await repo.add(
      admin.id,
      [{ action: "user.banned", targetType: "user", targetId: person.id, details: { reason: "spam" } }],
      new Date("2026-12-01T10:00:00Z"),
    );
    await repo.add(
      admin.id,
      [
        { action: "link.disabled", targetType: "link", targetId: "l1", targetLabel: "abc" },
        { action: "job.run", targetType: "job", targetId: "retention", targetLabel: "retention" },
      ],
      new Date("2026-12-02T10:00:00Z"),
    );
    await repo.add(admin.id, [], new Date());

    const all = await repo.list({ page: 1, pageSize: 10 });
    expect(all.total).toBe(3);
    expect(all.items[2]).toMatchObject({
      actorId: admin.id,
      actorName: "Root",
      action: "user.banned",
      targetLabel: "Your Name",
      details: { reason: "spam" },
      createdAt: new Date("2026-12-01T10:00:00Z"),
    });
    expect(
      all.items
        .slice(0, 2)
        .map((e) => e.targetLabel)
        .sort(),
    ).toEqual(["abc", "retention"]);

    const second = await repo.list({ page: 2, pageSize: 2 });
    expect(second.items.map((e) => e.action)).toEqual(["user.banned"]);

    const aboutPerson = await repo.list({ userId: person.id, page: 1, pageSize: 10 });
    expect(aboutPerson.total).toBe(1);
    expect(aboutPerson.items[0]?.action).toBe("user.banned");
  });

  it("keeps the rows when accounts are deleted, without their names", async () => {
    const admin = await createUser(db, { name: "Root", role: "admin" });
    const person = await createUser(db, { name: "Your Name" });
    await repo.add(
      admin.id,
      [{ action: "user.unbanned", targetType: "user", targetId: person.id }],
      new Date(),
    );
    await db.delete(schema.user).where(eq(schema.user.id, person.id));
    await db.delete(schema.user).where(eq(schema.user.id, admin.id));

    const [entry] = (await repo.list({ page: 1, pageSize: 10 })).items;
    expect(entry).toMatchObject({ actorId: null, actorName: null, targetId: person.id, targetLabel: null });
  });
});

describe("Admin view of one account", () => {
  const users = new DrizzleUserRepository(db);
  const links = new DrizzleLinkRepository(db);

  it("reads the account with its sign-in methods", async () => {
    const person = await createUser(db, { emailVerified: true, banned: true, banReason: "spam" });
    await db.insert(schema.account).values([
      { id: "acc-1", accountId: person.id, providerId: "credential", userId: person.id },
      { id: "acc-2", accountId: "g-1", providerId: "google", userId: person.id },
    ]);
    expect(await users.findDetail(person.id)).toMatchObject({
      id: person.id,
      emailVerified: true,
      banned: true,
      banReason: "spam",
      twoFactorEnabled: false,
      signInMethods: ["credential", "google"],
    });
    expect(await users.findDetail("nobody")).toBeNull();
  });

  it("counts the live links a person made and their clicks, and lists only theirs", async () => {
    const person = await createUser(db);
    const other = await createUser(db);
    const workspaceId = await personalWorkspace(db, person.id);
    const a = await links.create({
      code: "pa",
      destinationUrl: "https://a.example",
      userId: person.id,
      workspaceId,
    });
    const b = await links.create({
      code: "pb",
      destinationUrl: "https://b.example",
      userId: person.id,
      workspaceId,
    });
    await links.create({ code: "oa", destinationUrl: "https://o.example", userId: other.id, workspaceId });
    await links.consumeAccess(a.id);
    await links.consumeAccess(a.id);
    await links.consumeAccess(b.id);
    await links.softDelete([b.id], new Date());

    expect(await links.totalsByCreator(person.id)).toEqual({ links: 1, clicks: 2 });
    expect(await links.totalsByCreator("nobody")).toEqual({ links: 0, clicks: 0 });

    const theirs = await links.list({
      createdBy: person.id,
      kind: "any",
      page: 1,
      pageSize: 10,
      now: new Date(),
    });
    expect(theirs.items.map((l) => l.code)).toEqual(["pa"]);
  });
});
