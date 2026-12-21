import { describe, expect, it } from "vitest";
import { changedSettings, linkFieldLabel } from "@/lib/admin-log";
import type { InstanceSettingsOverride } from "@/server/domain/types";
import { ForbiddenError, NotFoundError } from "@/server/errors";
import { reachesOnlyAsAdmin } from "@/server/services/authorization";
import { buildFixture, userActor, users } from "../support/fixtures";

function seedPeople(f: ReturnType<typeof buildFixture>) {
  f.userRepo.rows.push(
    { id: "root", email: "root@example.com", name: "Root", role: "admin", banned: false },
    { id: "alice", email: "alice@example.com", name: "Your Name", role: "user", banned: false },
  );
}

describe("AdminService: one account", () => {
  it("shows the account, the links they made with their clicks, and their bio page", async () => {
    const f = buildFixture();
    seedPeople(f);
    f.userRepo.details.set("alice", { emailVerified: true, signInMethods: ["credential", "google"] });
    const { link } = await f.links.create(users.alice, { destinationUrl: "https://a.example" }, { ip: null });
    await f.links.create(users.alice, { destinationUrl: "https://b.example" }, { ip: null });
    await f.links.create(users.bob, { destinationUrl: "https://c.example" }, { ip: null });
    await f.linkRepo.consumeAccess(link.id);
    await f.linkRepo.consumeAccess(link.id);
    await f.bio.saveProfile(users.alice, {
      handle: "yourname",
      displayName: "Your Name",
      bio: null,
      avatarUrl: null,
      theme: "paper",
      socials: [],
      showBadge: true,
      isPublished: true,
    });

    const view = await f.admin.user(users.admin, "alice");
    expect(view.account).toMatchObject({
      email: "alice@example.com",
      emailVerified: true,
      signInMethods: ["credential", "google"],
    });
    expect(view.totals).toEqual({ links: 2, clicks: 2 });
    expect(view.bioPage).toEqual({ handle: "yourname", isPublished: true });
  });

  it("is for administrators only, and says when the account does not exist", async () => {
    const f = buildFixture();
    seedPeople(f);
    await expect(f.admin.user(users.alice, "alice")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(f.admin.user(users.admin, "nobody")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("lists only the links one person made when an administrator asks for them", async () => {
    const f = buildFixture();
    await f.links.create(users.alice, { destinationUrl: "https://a.example" }, { ip: null });
    await f.links.create(users.bob, { destinationUrl: "https://b.example" }, { ip: null });
    const theirs = await f.links.list(users.admin, { scope: "all", createdBy: "alice" });
    expect(theirs.items.map((l) => l.destinationUrl)).toEqual(["https://a.example"]);
    // Without the admin role the filter is ignored and the list stays the person's own workspace.
    const own = await f.links.list(users.bob, { scope: "all", createdBy: "alice" });
    expect(own.items.map((l) => l.destinationUrl)).toEqual(["https://b.example"]);
  });
});

describe("Admin log", () => {
  it("records what an administrator did, newest first, and filters by account", async () => {
    const f = buildFixture();
    seedPeople(f);
    await f.admin.record(users.admin, {
      action: "user.banned",
      targetType: "user",
      targetId: "alice",
      details: { reason: "phishing links" },
    });
    f.clock.advance(1000);
    await f.admin.record(users.admin, {
      action: "settings.updated",
      targetType: "instance",
      targetId: null,
      details: { fields: ["allowSignups"] },
    });

    const all = await f.admin.log(users.admin);
    expect(all.total).toBe(2);
    expect(all.items.map((e) => e.action)).toEqual(["settings.updated", "user.banned"]);
    expect(all.items[1]).toMatchObject({
      actorId: "root",
      actorName: "Root",
      targetLabel: "Your Name",
      details: { reason: "phishing links" },
    });

    const aboutAlice = await f.admin.log(users.admin, { userId: "alice" });
    expect(aboutAlice.items.map((e) => e.action)).toEqual(["user.banned"]);
  });

  it("is written and read by administrators only", async () => {
    const f = buildFixture();
    await expect(
      f.admin.record(users.alice, { action: "job.run", targetType: "job", targetId: "retention" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(f.admin.log(users.alice)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("shows a deleted account as gone instead of keeping its name", async () => {
    const f = buildFixture();
    seedPeople(f);
    await f.admin.record(users.admin, { action: "user.unbanned", targetType: "user", targetId: "alice" });
    f.userRepo.rows.splice(
      f.userRepo.rows.findIndex((u) => u.id === "alice"),
      1,
    );
    const [entry] = (await f.admin.log(users.admin)).items;
    expect(entry?.targetLabel).toBeNull();
  });

  it("records changes administrators make to other people's links, but not to their own", async () => {
    const f = buildFixture();
    const { link: theirs } = await f.links.create(
      users.alice,
      { destinationUrl: "https://a.example" },
      { ip: null },
    );
    const { link: mine } = await f.links.create(
      users.admin,
      { destinationUrl: "https://m.example" },
      { ip: null },
    );

    await f.links.setEnabled(users.admin, [theirs.id, mine.id], false);
    await f.links.update(users.admin, theirs.id, { title: "Checked" });
    await f.links.update(users.admin, mine.id, { title: "Mine" });
    await f.links.delete(users.admin, [theirs.id]);
    // People managing their own links never end up in the admin log.
    const { link: other } = await f.links.create(
      users.alice,
      { destinationUrl: "https://o.example" },
      { ip: null },
    );
    await f.links.delete(users.alice, [other.id]);

    const entries = (await f.admin.log(users.admin)).items.reverse();
    expect(entries.map((e) => [e.action, e.targetLabel])).toEqual([
      ["link.disabled", theirs.code],
      ["link.updated", theirs.code],
      ["link.deleted", theirs.code],
    ]);
    expect(entries[1]?.details).toEqual({ fields: ["title"] });
  });
});

describe("reachesOnlyAsAdmin", () => {
  const base = { kind: "link" as const, userId: "alice", workspaceId: "ws-alice" };

  it("is true only for administrators outside their own workspace or bio page", () => {
    const link = base as Parameters<typeof reachesOnlyAsAdmin>[1];
    expect(reachesOnlyAsAdmin(users.admin, link)).toBe(true);
    expect(reachesOnlyAsAdmin(users.alice, link)).toBe(false);
    expect(reachesOnlyAsAdmin(userActor("root", "admin", { id: "ws-alice", role: "owner" }), link)).toBe(
      false,
    );
    const anonymous = { ...base, userId: null, workspaceId: null } as Parameters<
      typeof reachesOnlyAsAdmin
    >[1];
    expect(reachesOnlyAsAdmin(users.admin, anonymous)).toBe(true);
    const ownButton = { ...base, kind: "bio_button", userId: "root" } as Parameters<
      typeof reachesOnlyAsAdmin
    >[1];
    expect(reachesOnlyAsAdmin(users.admin, ownButton)).toBe(false);
  });
});

describe("changedSettings", () => {
  const none: InstanceSettingsOverride = {
    allowAnonymousLinks: null,
    allowSignups: null,
    anonLinkTtlHours: null,
    blockedDomains: null,
    blockedNames: null,
    allowedNames: null,
    pixelsEnabled: null,
    healthMonitorEnabled: null,
    weeklyReportEnabled: null,
    reportSendDay: null,
    reportSendHourUtc: null,
    clickRetentionDays: null,
    requireAdmin2fa: null,
    branding: null,
  };

  it("names only the settings whose saved value changed", () => {
    expect(changedSettings(none, none)).toEqual([]);
    expect(
      changedSettings(
        { ...none, blockedNames: ["bank"] },
        { ...none, blockedNames: ["bank", "shop"], allowSignups: false },
      ),
    ).toEqual(["allowSignups", "blockedNames"]);
  });

  it("puts link fields in plain words", () => {
    expect(linkFieldLabel("destinationUrl")).toBe("destination");
    expect(linkFieldLabel("title")).toBe("title");
    expect(linkFieldLabel("qrFgColor")).toBe("qr fg color");
  });
});
