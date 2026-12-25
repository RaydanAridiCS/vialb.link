import { describe, expect, it } from "vitest";
import { parseReportedAddress, reportPath } from "@/lib/abuse-reports";
import { RATE_LIMITS } from "@/lib/constants";
import { verificationRecordName, verificationRecordValue } from "@/lib/domains";
import { ForbiddenError, NotFoundError, RateLimitedError, ValidationError } from "@/server/errors";
import type { SubmitReportCommand } from "@/server/services/abuse-report.service";
import { buildFixture, defined, DOMAINS_TARGET, users, type FixtureOptions } from "../support/fixtures";

describe("parseReportedAddress", () => {
  it.each([
    ["abc", { kind: "code", code: "abc", host: null }],
    ["/abc", { kind: "code", code: "abc", host: null }],
    [" @name ", { kind: "handle", handle: "name", host: null }],
    ["sho.rt/abc", { kind: "code", code: "abc", host: "sho.rt" }],
    ["https://sho.rt/abc?utm_source=x#top", { kind: "code", code: "abc", host: "sho.rt" }],
    ["HTTPS://SHO.RT/AbC", { kind: "code", code: "AbC", host: "sho.rt" }],
    ["http://localhost:3100/@name/", { kind: "handle", handle: "name", host: "localhost" }],
    ["https://sho.rt/%40name", { kind: "handle", handle: "name", host: "sho.rt" }],
    ["https://sho.rt/u/name", { kind: "handle", handle: "name", host: "sho.rt" }],
    ["https://sho.rt/p/abc?x=1", { kind: "code", code: "abc", host: "sho.rt" }],
    ["https://sho.rt/abc/qr", { kind: "code", code: "abc", host: "sho.rt" }],
    // The part before the @ is a trick; the host is what comes after it.
    ["https://sho.rt@evil.example/abc", { kind: "code", code: "abc", host: "evil.example" }],
  ])("reads %s", (input, expected) => {
    expect(parseReportedAddress(input)).toEqual(expected);
  });

  it.each([
    "",
    "   ",
    "https://sho.rt",
    "https://sho.rt/",
    "javascript:alert(1)",
    "ftp://sho.rt/abc",
    "a b c",
    "https://sho.rt/%E0%A4%A",
  ])("finds nothing in %j", (input) => {
    expect(parseReportedAddress(input)).toBeNull();
  });

  it("fills in the form for a link and for a page", () => {
    expect(reportPath("abc")).toBe("/report?about=abc");
    expect(reportPath("@name")).toBe("/report?about=%40name");
  });
});

let nextIp = 1;
/** A report from a new visitor each time, unless the test names one. */
const report = (over: Partial<SubmitReportCommand> = {}): SubmitReportCommand => ({
  address: "bad",
  reason: "scam",
  details: "",
  website: "",
  ip: `198.51.100.${nextIp++}`,
  ...over,
});

async function setup(options: FixtureOptions = {}) {
  const f = buildFixture(options);
  f.userRepo.rows.push(
    { id: "root", email: "root@example.com", name: "Root", role: "admin", banned: false },
    { id: "alice", email: "alice@example.com", name: "Your Name", role: "user", banned: false },
  );
  const { link } = await f.links.create(
    users.alice,
    { destinationUrl: "https://bad.example/login", customCode: "bad" },
    { ip: null },
  );
  await f.bio.saveProfile(users.alice, {
    handle: "yourname",
    displayName: "Your Name",
    bio: "Hello",
    avatarUrl: null,
    theme: "paper",
    socials: [],
    showBadge: true,
    isPublished: true,
  });
  return { f, link };
}

describe("reporting", () => {
  it("keeps what was reported and nothing about who did", async () => {
    const { f, link } = await setup();
    await f.abuseReports.submit(
      users.anon,
      report({ address: "https://sho.rt/bad", details: "  Asks for my password " }),
    );
    expect(f.abuseReportRepo.rows).toHaveLength(1);
    expect(f.abuseReportRepo.rows[0]).toEqual({
      id: expect.any(String),
      target: { type: "link", id: link.id },
      label: "bad",
      reason: "scam",
      details: "Asks for my password",
      createdAt: f.clock.now(),
      closedAt: null,
      outcome: null,
      closedBy: null,
    });
    expect(JSON.stringify(f.abuseReportRepo.rows)).not.toContain("198.51.100");
  });

  it("finds bio pages by their handle, in any case", async () => {
    const { f } = await setup();
    await f.abuseReports.submit(users.anon, report({ address: "sho.rt/@YourName" }));
    expect(f.abuseReportRepo.rows[0]).toMatchObject({
      target: { type: "bio_page", id: "alice" },
      label: "yourname",
      details: null,
    });
  });

  it("counts a button of a bio page as a report about that page, and says which button", async () => {
    const { f } = await setup();
    await f.bio.addBlock(users.alice, {
      kind: "link",
      label: "Shop",
      url: "https://shop.example",
    });
    const button = defined((await f.linkRepo.listAllByUser("alice")).find((l) => l.kind === "bio_button"));
    await f.abuseReports.submit(users.anon, report({ address: button.code, details: "Fake shop" }));
    expect(f.abuseReportRepo.rows[0]).toMatchObject({
      target: { type: "bio_page", id: "alice" },
      details: `About the button /${button.code}\nFake shop`,
    });
  });

  it("says so when there is nothing at the address", async () => {
    const { f, link } = await setup();
    await f.bio.setPublished(users.alice, false);
    for (const address of [
      "nope",
      "@nobody",
      "@yourname",
      "https://elsewhere.example/bad",
      "sho.rt",
      "yourname",
    ]) {
      await expect(f.abuseReports.submit(users.anon, report({ address })), address).rejects.toBeInstanceOf(
        NotFoundError,
      );
    }
    await f.links.delete(users.alice, [link.id]);
    await expect(f.abuseReports.submit(users.anon, report())).rejects.toBeInstanceOf(NotFoundError);
    expect(f.abuseReportRepo.rows).toHaveLength(0);
  });

  it("knows the links on a verified custom domain, and only those", async () => {
    const { f } = await setup();
    const domain = await f.domains.add(users.alice, "go.brand.example");
    f.dns.txtRecords.set(verificationRecordName(domain.hostname), [
      verificationRecordValue(domain.verificationToken),
    ]);
    f.dns.cnames.set("go.brand.example", [DOMAINS_TARGET]);
    await f.domains.verify(users.alice, domain.id);
    await f.links.create(
      users.alice,
      { destinationUrl: "https://a.example", customCode: "branded", domainId: domain.id },
      { ip: null },
    );
    await f.abuseReports.submit(users.anon, report({ address: "go.brand.example/branded" }));
    expect(f.abuseReportRepo.rows[0]?.label).toBe("branded");
    for (const address of ["go.brand.example/bad", "go.brand.example/@yourname"]) {
      await expect(f.abuseReports.submit(users.anon, report({ address })), address).rejects.toBeInstanceOf(
        NotFoundError,
      );
    }
  });

  it("drops repeats, floods and bots without telling them", async () => {
    const { f } = await setup();
    await f.abuseReports.submit(users.anon, report({ website: "https://spam.example" }));
    expect(f.abuseReportRepo.rows).toHaveLength(0);

    await f.abuseReports.submit(users.anon, report({ ip: "203.0.113.9" }));
    await f.abuseReports.submit(users.anon, report({ ip: "203.0.113.9", reason: "spam" }));
    expect(f.abuseReportRepo.rows).toHaveLength(1);
    // Another thing, or the next day, counts again.
    await f.abuseReports.submit(users.anon, report({ ip: "203.0.113.9", address: "@yourname" }));
    f.clock.advance(RATE_LIMITS.abuseReportSame.windowMs + 1);
    await f.abuseReports.submit(users.anon, report({ ip: "203.0.113.9" }));
    expect(f.abuseReportRepo.rows).toHaveLength(3);

    for (let i = 0; i < RATE_LIMITS.abuseReportTarget.limit + 10; i++) {
      await f.abuseReports.submit(users.anon, report({ ip: `192.0.2.${i}` }));
    }
    const aboutLink = f.abuseReportRepo.rows.filter((row) => row.target.type === "link");
    expect(aboutLink.length).toBe(1 + RATE_LIMITS.abuseReportTarget.limit);
  });

  it("stops one address that reports everything it can find", async () => {
    const { f } = await setup();
    for (let i = 0; i < RATE_LIMITS.abuseReportIp.limit; i++) {
      await f.abuseReports.submit(users.anon, report({ ip: "203.0.113.9" }));
    }
    await expect(f.abuseReports.submit(users.anon, report({ ip: "203.0.113.9" }))).rejects.toBeInstanceOf(
      RateLimitedError,
    );
  });

  it("asks visitors for the captcha, and signed-in people for none", async () => {
    const captcha = { isEnabled: true, siteKey: "key", verify: async (token?: string) => token === "good" };
    const { f } = await setup({ captcha });
    await expect(f.abuseReports.submit(users.anon, report())).rejects.toBeInstanceOf(ValidationError);
    await f.abuseReports.submit(users.anon, report({ captchaToken: "good" }));
    await f.abuseReports.submit(users.bob, report());
    expect(f.abuseReportRepo.rows).toHaveLength(2);
  });
});

describe("the queue", () => {
  it("is for administrators only", async () => {
    const { f, link } = await setup();
    const target = { type: "link", id: link.id } as const;
    for (const call of [
      () => f.abuseReports.openCount(users.alice),
      () => f.abuseReports.listOpen(users.alice),
      () => f.abuseReports.dismiss(users.alice, target),
      () => f.abuseReports.deleteLink(users.alice, link.id),
      () => f.abuseReports.ownerBanned(users.alice, "bob"),
    ]) {
      await expect(call()).rejects.toBeInstanceOf(ForbiddenError);
    }
  });

  it("shows one entry per thing, the most reported first, with everywhere a link leads", async () => {
    const { f, link } = await setup();
    await f.links.update(users.alice, link.id, {
      routingRules: [
        { platform: "ios", url: "https://hidden.example/ios" },
        { countries: ["FR"], url: "https://bad.example/login" },
      ],
    });
    await f.abuseReports.submit(users.anon, report({ address: "@yourname", reason: "spam" }));
    f.clock.advance(1000);
    await f.abuseReports.submit(users.anon, report({ details: "first" }));
    f.clock.advance(1000);
    await f.abuseReports.submit(users.anon, report({ details: "second" }));
    await f.abuseReports.submit(users.anon, report({ reason: "malware" }));

    expect(await f.abuseReports.openCount(users.admin)).toBe(2);
    const { items, total } = await f.abuseReports.listOpen(users.admin);
    expect(total).toBe(2);
    expect(items[0]).toMatchObject({
      label: "bad",
      open: 3,
      closed: 0,
      state: "online",
      latestAt: f.clock.now().toISOString(),
      owner: { id: "alice", email: "alice@example.com", banned: false },
      reasons: [
        { reason: "scam", count: 2 },
        { reason: "malware", count: 1 },
      ],
      destinations: ["https://bad.example/login", "https://hidden.example/ios"],
      page: null,
    });
    expect(items[0]?.notes.map((note) => note.details)).toEqual(["second", "first"]);
    expect(items[1]).toMatchObject({
      label: "yourname",
      open: 1,
      state: "online",
      destinations: [],
      page: { displayName: "Your Name", bio: "Hello" },
    });
  });

  it("dismisses what is fine, writes it in the admin log, and remembers it when it comes back", async () => {
    const { f, link } = await setup();
    const target = { type: "link", id: link.id } as const;
    await f.abuseReports.submit(users.anon, report());
    await f.abuseReports.submit(users.anon, report({ address: "@yourname" }));
    await f.abuseReports.dismiss(users.admin, target);
    await f.abuseReports.dismiss(users.admin, { type: "bio_page", id: "alice" });
    // A second press, or a second administrator, changes and logs nothing.
    await f.abuseReports.dismiss(users.admin, target);
    expect(await f.abuseReports.openCount(users.admin)).toBe(0);
    expect(f.abuseReportRepo.rows[0]).toMatchObject({ outcome: "dismissed", closedBy: "root" });
    expect(await f.links.get(users.alice, link.id)).toMatchObject({ isEnabled: true });

    const log = await f.admin.log(users.admin);
    expect(
      log.items.map(({ action, targetType, targetLabel }) => ({ action, targetType, targetLabel })),
    ).toEqual(
      expect.arrayContaining([
        { action: "report.dismissed", targetType: "link", targetLabel: "bad" },
        { action: "report.dismissed", targetType: "user", targetLabel: "Your Name" },
      ]),
    );
    expect(log.total).toBe(2);

    await f.abuseReports.submit(users.anon, report());
    expect((await f.abuseReports.listOpen(users.admin)).items[0]).toMatchObject({ open: 1, closed: 1 });
  });

  it("deletes a reported link for good and closes its reports", async () => {
    const { f, link } = await setup();
    await f.abuseReports.submit(users.anon, report());
    await f.abuseReports.deleteLink(users.admin, link.id);
    expect(await f.linkRepo.findByCode("bad")).toBeNull();
    expect(await f.abuseReports.openCount(users.admin)).toBe(0);
    expect(f.abuseReportRepo.rows[0]).toMatchObject({ outcome: "acted", closedBy: "root" });
    expect((await f.admin.log(users.admin)).items.map((e) => e.action)).toEqual(["link.deleted"]);
    // The owner cannot switch it back on.
    await expect(f.links.setEnabled(users.alice, [link.id], true)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("closes the reports about a page when its owner is banned, and leaves their links to be judged", async () => {
    const { f } = await setup();
    await f.abuseReports.submit(users.anon, report());
    await f.abuseReports.submit(users.anon, report({ address: "@yourname" }));
    await f.abuseReports.ownerBanned(users.admin, "alice");
    const { items } = await f.abuseReports.listOpen(users.admin);
    expect(items.map((entry) => entry.label)).toEqual(["bad"]);
  });

  it("takes no reports about the page of someone who is banned already", async () => {
    const { f } = await setup();
    const alice = defined(f.userRepo.rows.find((row) => row.id === "alice"));
    alice.banned = true;
    await expect(f.abuseReports.submit(users.anon, report({ address: "@yourname" }))).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("says when there is nothing left to take offline", async () => {
    const { f, link } = await setup();
    await f.abuseReports.submit(users.anon, report());
    await f.abuseReports.submit(users.anon, report({ address: "@yourname" }));
    await f.links.setEnabled(users.alice, [link.id], false);
    await f.bio.setPublished(users.alice, false);
    const states = async () =>
      Object.fromEntries((await f.abuseReports.listOpen(users.admin)).items.map((e) => [e.label, e.state]));
    expect(await states()).toEqual({ bad: "offline", yourname: "offline" });
    await f.links.delete(users.alice, [link.id]);
    expect(await states()).toEqual({ bad: "deleted", yourname: "offline" });
  });
});
