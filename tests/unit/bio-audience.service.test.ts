import { describe, expect, it } from "vitest";
import { LIMITS, RATE_LIMITS } from "@/lib/constants";
import { NotFoundError, RateLimitedError, UnauthorizedError, ValidationError } from "@/server/errors";
import { SUBSCRIBERS_PAGE_SIZE, type SignUpCommand } from "@/server/services/bio-audience.service";
import { buildFixture, users } from "../support/fixtures";

async function setup(options: Parameters<typeof buildFixture>[0] = {}) {
  const f = buildFixture(options);
  for (const id of ["alice", "bob"]) {
    f.userRepo.rows.push({ id, email: `${id}@example.com`, name: id, role: "user", banned: false });
    await f.bio.saveProfile(users[id as "alice" | "bob"], {
      handle: id === "alice" ? "alice" : "bobby",
      displayName: id === "alice" ? "Alice" : null,
      bio: null,
      avatarUrl: null,
      theme: "paper",
      socials: [],
      showBadge: true,
      isPublished: true,
    });
  }
  const form = await f.bio.addBlock(users.alice, {
    kind: "signup",
    label: "Stay in touch",
    content: { text: "", button: "Sign up" },
  });
  const signUp = (email: string, over: Partial<SignUpCommand> = {}) =>
    f.bioAudience.signUp({
      handle: "alice",
      blockId: form.id,
      email,
      consent: true,
      website: "",
      ip: "203.0.113.7",
      ...over,
    });
  return { f, form, signUp };
}

describe("BioAudienceService.signUp", () => {
  it("keeps the address, when it came and what was agreed to", async () => {
    const { f, signUp } = await setup();
    await signUp("  Someone@Example.com ");
    expect(f.bioSubscriberRepo.rows).toEqual([
      {
        id: expect.any(String),
        userId: "alice",
        email: "someone@example.com",
        consentText: "I agree that Alice keeps my address and may email me.",
        createdAt: f.clock.now(),
      },
    ]);
    expect(f.mailer.sent).toHaveLength(0);
  });

  it("answers the same for an address that is already there", async () => {
    const { f, signUp } = await setup();
    await expect(signUp("a@example.com")).resolves.toBeUndefined();
    await expect(signUp("A@example.com")).resolves.toBeUndefined();
    expect(f.bioSubscriberRepo.rows).toHaveLength(1);
  });

  it("drops what a bot filled in, without telling it", async () => {
    const { f, signUp } = await setup();
    await expect(signUp("bot@example.com", { website: "https://spam.example" })).resolves.toBeUndefined();
    expect(f.bioSubscriberRepo.rows).toHaveLength(0);
  });

  it("needs a real address and a ticked box", async () => {
    const { f, signUp } = await setup();
    await expect(signUp("not an address")).rejects.toMatchObject({ details: { field: "email" } });
    await expect(signUp(`${"a".repeat(250)}@example.com`)).rejects.toBeInstanceOf(ValidationError);
    await expect(signUp("a@example.com", { consent: false })).rejects.toMatchObject({
      details: { field: "consent" },
    });
    expect(f.bioSubscriberRepo.rows).toHaveLength(0);
  });

  it("only works through a form that visitors can see", async () => {
    const { f, form, signUp } = await setup();
    const text = await f.bio.addBlock(users.alice, { kind: "heading", label: "Hello" });
    await expect(signUp("a@example.com", { blockId: text.id })).rejects.toBeInstanceOf(NotFoundError);
    await expect(signUp("a@example.com", { handle: "bobby" })).rejects.toBeInstanceOf(NotFoundError);
    await f.bio.updateBlock(users.alice, form.id, { isVisible: false });
    await expect(signUp("a@example.com")).rejects.toBeInstanceOf(NotFoundError);
    await f.bio.updateBlock(users.alice, form.id, { isVisible: true });
    await f.bio.setPublished(users.alice, false);
    await expect(signUp("a@example.com")).rejects.toBeInstanceOf(NotFoundError);
    expect(f.bioSubscriberRepo.rows).toHaveLength(0);
  });

  it("limits one visitor and one page", async () => {
    const { signUp } = await setup();
    for (let i = 0; i < RATE_LIMITS.bioSignupIp.limit; i++) await signUp(`p${i}@example.com`);
    await expect(signUp("more@example.com")).rejects.toBeInstanceOf(RateLimitedError);
    for (let i = RATE_LIMITS.bioSignupIp.limit; i < RATE_LIMITS.bioSignupPage.limit; i++) {
      await signUp(`p${i}@example.com`, { ip: `198.51.100.${i}` });
    }
    await expect(signUp("more@example.com", { ip: "192.0.2.1" })).rejects.toBeInstanceOf(RateLimitedError);
  });

  it("asks for the captcha where there is one", async () => {
    const { f, signUp } = await setup({
      captcha: { isEnabled: true, siteKey: "key", verify: async (token) => token === "good" },
    });
    await expect(signUp("a@example.com")).rejects.toMatchObject({ details: { field: "captcha" } });
    await signUp("a@example.com", { captchaToken: "good" });
    expect(f.bioSubscriberRepo.rows).toHaveLength(1);
  });

  it("stops at the size limit", async () => {
    const { f, signUp } = await setup();
    f.bioSubscriberRepo.count = async () => LIMITS.bioSubscribersMax;
    await expect(signUp("a@example.com")).rejects.toThrow("This list is full right now");
  });
});

describe("the owner's list", () => {
  it("shows the newest first, finds addresses and goes page by page", async () => {
    const { f, signUp } = await setup();
    for (let i = 0; i < SUBSCRIBERS_PAGE_SIZE + 1; i++) {
      await signUp(`p${i}@example.com`, { ip: `198.51.100.${i}` });
      f.clock.advance(1000);
    }
    const first = await f.bioAudience.list(users.alice);
    expect(first).toMatchObject({ total: SUBSCRIBERS_PAGE_SIZE + 1, page: 1, pages: 2 });
    expect(first.items[0]?.email).toBe(`p${SUBSCRIBERS_PAGE_SIZE}@example.com`);
    expect((await f.bioAudience.list(users.alice, { page: 2 })).items.map((s) => s.email)).toEqual([
      "p0@example.com",
    ]);
    expect(await f.bioAudience.list(users.alice, { query: " P33@ " })).toMatchObject({
      total: 1,
      all: SUBSCRIBERS_PAGE_SIZE + 1,
      items: [{ email: "p33@example.com" }],
    });
  });

  it("is nobody else's", async () => {
    const { f, signUp } = await setup();
    await signUp("a@example.com");
    const id = f.bioSubscriberRepo.rows[0]?.id ?? "";
    expect(await f.bioAudience.list(users.bob)).toMatchObject({ total: 0, items: [] });
    expect(await f.bioAudience.exportCsv(users.bob)).not.toContain("a@example.com");
    await f.bioAudience.remove(users.bob, id);
    expect(f.bioSubscriberRepo.rows).toHaveLength(1);
    await expect(f.bioAudience.list(users.anon)).rejects.toBeInstanceOf(UnauthorizedError);
    await f.bioAudience.remove(users.alice, id);
    expect(f.bioSubscriberRepo.rows).toHaveLength(0);
  });

  it("exports a file a spreadsheet cannot be tricked with", async () => {
    const { f, signUp } = await setup();
    await signUp("+cmd@example.com");
    expect(await f.bioAudience.exportCsv(users.alice)).toBe(
      "email,signed_up_at,agreed_to\r\n" +
        `'+cmd@example.com,${f.clock.now().toISOString()},I agree that Alice keeps my address and may email me.\r\n`,
    );
  });
});
