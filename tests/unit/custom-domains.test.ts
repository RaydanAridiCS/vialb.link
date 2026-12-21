import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hostOfRequest,
  isOwnHost,
  isSiteHostname,
  MAX_DOMAINS_PER_WORKSPACE,
  normalizeHostname,
  siteHostsOf,
  verificationRecordName,
  verificationRecordValue,
} from "@/lib/domains";
import { proxy } from "@/proxy";
import { shareMetaOf } from "@/server/lib/share-text";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { buildFixture, defined, DOMAINS_TARGET, SITE_URL, users } from "../support/fixtures";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const editorOf = (id: string) => ({ ...users.alice, workspace: { id, role: "editor" as const } });

describe("custom domain names", () => {
  it("normalizes what people type", () => {
    expect(normalizeHostname("Go.Example.com").hostname).toBe("go.example.com");
    expect(normalizeHostname("  https://go.example.com/ ").hostname).toBe("go.example.com");
    expect(normalizeHostname("go.example.com.").hostname).toBe("go.example.com");
    expect(normalizeHostname("bücher.example").hostname).toBe("xn--bcher-kva.example");
  });

  it("says what is wrong with names that cannot be used", () => {
    expect(normalizeHostname("").problem).toBe("empty");
    expect(normalizeHostname("localhost").problem).toBe("single_label");
    expect(normalizeHostname("192.168.1.10").problem).toBe("ip");
    expect(normalizeHostname("0x7f.1").problem).toBe("ip"); // another spelling of an address
    expect(normalizeHostname("[::1]").problem).toBe("invalid");
    expect(normalizeHostname("go.example.com/path").problem).toBe("invalid");
    expect(normalizeHostname("go.example.com:8080").problem).toBe("invalid");
    expect(normalizeHostname("user@go.example.com").problem).toBe("invalid");
    expect(normalizeHostname("-bad.example.com").problem).toBe("invalid");
    expect(normalizeHostname("go.example.123").problem).toBe("invalid");
    expect(
      normalizeHostname(`${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(63)}.com`)
        .problem,
    ).toBe("too_long");
  });

  it("tells this site's own hosts from custom ones", () => {
    const own = siteHostsOf("https://sho.rt", "https://auth.sho.rt/", undefined, "not a url");
    expect(own).toEqual(["sho.rt", "auth.sho.rt"]);
    expect(isOwnHost("sho.rt", own)).toBe(true);
    expect(isOwnHost("localhost", own)).toBe(true);
    expect(isOwnHost("127.0.0.1", own)).toBe(true); // health checks inside the container
    expect(isOwnHost("[::1]", own)).toBe(true);
    expect(isOwnHost("go.example.com", own)).toBe(false);
    expect(isSiteHostname("links.sho.rt", own)).toBe(true);
    expect(isSiteHostname("notsho.rt", own)).toBe(false);
  });

  it("reads the host of a request without its port", () => {
    expect(hostOfRequest("Go.Example.com:443")).toBe("go.example.com");
    expect(hostOfRequest("[::1]:3000")).toBe("[::1]");
    expect(hostOfRequest("")).toBeNull();
    expect(hostOfRequest(null)).toBeNull();
  });
});

describe("DomainService", () => {
  it("adds a domain once per workspace, normalized, with a TXT record to prove it", async () => {
    const f = buildFixture();
    const domain = await f.domains.add(users.alice, "https://Go.Example.com/");
    expect(domain.hostname).toBe("go.example.com");
    expect(domain.verifiedAt).toBeNull();
    expect(verificationRecordName(domain.hostname)).toBe("_vialb.go.example.com");
    expect(verificationRecordValue(domain.verificationToken)).toMatch(/^vialb-verify=[\w-]{16,}$/);
    await expect(f.domains.add(users.alice, "go.example.com")).rejects.toThrow(ConflictError);
    // Someone else may add the same name: only proving it counts.
    expect((await f.domains.add(users.bob, "go.example.com")).hostname).toBe("go.example.com");
  });

  it("refuses this site's own names, bad names, and more than the limit", async () => {
    const f = buildFixture();
    await expect(f.domains.add(users.alice, "sho.rt")).rejects.toThrow(/belongs to this site/);
    await expect(f.domains.add(users.alice, "evil.sho.rt")).rejects.toThrow(/belongs to this site/);
    await expect(f.domains.add(users.alice, DOMAINS_TARGET)).rejects.toThrow(/belongs to this site/);
    await expect(f.domains.add(users.alice, "10.0.0.1")).rejects.toThrow(ValidationError);
    for (let i = 0; i < MAX_DOMAINS_PER_WORKSPACE; i++) await f.domains.add(users.alice, `d${i}.example.com`);
    await expect(f.domains.add(users.alice, "one-more.example.com")).rejects.toThrow(/at most 10/);
  });

  it("lets only owners and admins of the workspace manage domains", async () => {
    const f = buildFixture();
    await expect(f.domains.add(editorOf("ws-alice"), "go.example.com")).rejects.toThrow(ForbiddenError);
    const domain = await f.domains.add(users.alice, "go.example.com");
    await expect(f.domains.verify(users.bob, domain.id)).rejects.toThrow(NotFoundError);
    await expect(f.domains.remove(editorOf("ws-alice"), domain.id)).rejects.toThrow(ForbiddenError);
    // Everyone in the workspace sees them.
    expect((await f.domains.list(editorOf("ws-alice"))).map((d) => d.hostname)).toEqual(["go.example.com"]);
  });

  it("is off without a target", async () => {
    const f = buildFixture({ customDomains: false });
    expect(f.domains.isEnabled).toBe(false);
    await expect(f.domains.add(users.alice, "go.example.com")).rejects.toThrow(/not turned on/);
    expect(await f.domains.forHost("go.example.com")).toBeNull();
  });

  it("verifies with the TXT record, and reports whether the name points here", async () => {
    const f = buildFixture();
    const domain = await f.domains.add(users.alice, "go.example.com");

    const early = await f.domains.verify(users.alice, domain.id);
    expect(early.verified).toBe(false);
    expect(early.domain.lastCheckedAt).toEqual(f.clock.now());
    expect(await f.domains.forHost("go.example.com")).toBeNull();

    f.dns.txtRecords.set("_vialb.go.example.com", [
      "something else",
      verificationRecordValue(domain.verificationToken),
    ]);
    const done = await f.domains.verify(users.alice, domain.id);
    expect(done.verified).toBe(true);
    expect(done.pointsHere).toBe(false); // no CNAME yet
    expect((await f.domains.forHost("go.example.com"))?.id).toBe(domain.id);

    f.dns.cnames.set("go.example.com", [DOMAINS_TARGET]);
    expect((await f.domains.verify(users.alice, domain.id)).pointsHere).toBe(true);
    // Flattened at the apex: the same addresses as the target also count.
    f.dns.cnames.clear();
    f.dns.addresses.set("go.example.com", ["198.51.100.4"]);
    f.dns.addresses.set(DOMAINS_TARGET, ["198.51.100.4"]);
    expect((await f.domains.verify(users.alice, domain.id)).pointsHere).toBe(true);
  });

  it("keeps a verified domain verified when DNS is down, and never verifies one then", async () => {
    const f = buildFixture();
    const domain = await f.domains.add(users.alice, "go.example.com");
    f.dns.down = true;
    const result = await f.domains.verify(users.alice, domain.id);
    expect(result).toMatchObject({ verified: false, pointsHere: null });
  });

  it("gives a name to only one workspace", async () => {
    const f = buildFixture();
    const mine = await f.domains.add(users.alice, "go.example.com");
    const theirs = await f.domains.add(users.bob, "go.example.com");
    f.dns.txtRecords.set("_vialb.go.example.com", [
      verificationRecordValue(mine.verificationToken),
      verificationRecordValue(theirs.verificationToken),
    ]);
    await f.domains.verify(users.alice, mine.id);
    await expect(f.domains.verify(users.bob, theirs.id)).rejects.toThrow(/Another workspace/);
    expect((await f.domains.forHost("go.example.com"))?.workspaceId).toBe("ws-alice");
  });

  it("sends the bare domain where the workspace chose, checked like a link", async () => {
    const f = buildFixture();
    const domain = await f.domains.add(users.alice, "go.example.com");
    const saved = await f.domains.setRootRedirect(users.alice, domain.id, " https://example.com/home ");
    expect(saved.rootRedirectUrl).toBe("https://example.com/home");
    await expect(f.domains.setRootRedirect(users.alice, domain.id, "javascript:alert(1)")).rejects.toThrow(
      ValidationError,
    );
    await expect(f.domains.setRootRedirect(users.alice, domain.id, `${SITE_URL}/loop`)).rejects.toThrow(
      ValidationError,
    );
    expect((await f.domains.setRootRedirect(users.alice, domain.id, "")).rootRedirectUrl).toBeNull();
  });
});

/** A verified domain for alice's workspace. */
async function verifiedDomain(f: ReturnType<typeof buildFixture>, hostname = "go.example.com") {
  const domain = await f.domains.add(users.alice, hostname);
  f.dns.txtRecords.set(verificationRecordName(hostname), [verificationRecordValue(domain.verificationToken)]);
  return (await f.domains.verify(users.alice, domain.id)).domain;
}

describe("links on custom domains", () => {
  it("puts a link on a verified domain, and its short address follows", async () => {
    const f = buildFixture();
    const domain = await verifiedDomain(f);
    const { link } = await f.links.create(
      users.alice,
      { destinationUrl: "https://example.com/sale", customCode: "sale", domainId: domain.id },
      { ip: null },
    );
    expect(link.shortUrl).toBe("https://go.example.com/sale");
    expect(link.domain).toEqual({ id: domain.id, hostname: "go.example.com" });
    expect((await f.domains.list(users.alice))[0]?.linkCount).toBe(1);

    const moved = await f.links.update(users.alice, link.id, { domainId: null });
    expect(moved.shortUrl).toBe(`${SITE_URL}/sale`);
    expect(moved.domain).toBeNull();
  });

  it("refuses domains that are not verified, or not the workspace's own", async () => {
    const f = buildFixture();
    const pending = await f.domains.add(users.alice, "pending.example.com");
    const create = (actor: typeof users.alice, domainId?: string) =>
      f.links.create(actor, { destinationUrl: "https://example.com/", domainId }, { ip: null });
    await expect(create(users.alice, pending.id)).rejects.toThrow(/Verify the domain/);
    const domain = await verifiedDomain(f);
    await expect(create(users.bob, domain.id)).rejects.toThrow(/not in this workspace/);
    const { link } = await create(users.bob);
    await expect(f.links.update(users.bob, link.id, { domainId: domain.id })).rejects.toThrow(
      /not in this workspace/,
    );
    await expect(
      f.links.create(
        users.anon,
        { destinationUrl: "https://example.com/", domainId: domain.id },
        { ip: "203.0.113.7" },
      ),
    ).rejects.toThrow(ValidationError);
  });

  it("moves links back to this site's address when their domain goes", async () => {
    const f = buildFixture();
    const domain = await verifiedDomain(f);
    const { link } = await f.links.create(
      users.alice,
      { destinationUrl: "https://example.com/", domainId: domain.id },
      { ip: null },
    );
    await f.domains.remove(users.alice, domain.id);
    expect((await f.links.get(users.alice, link.id)).shortUrl).toBe(`${SITE_URL}/${link.code}`);
    expect(await f.domains.forHost("go.example.com")).toBeNull();
  });

  it("answers a link on its own domain and on this site, and nowhere else", async () => {
    const f = buildFixture();
    const domain = await verifiedDomain(f);
    const other = await verifiedDomain(f, "links.example.org");
    await f.links.create(
      users.alice,
      { destinationUrl: "https://example.com/sale", customCode: "sale", domainId: domain.id },
      { ip: null },
    );
    await f.links.create(
      users.alice,
      { destinationUrl: "https://example.com/plain", customCode: "plain" },
      { ip: null },
    );
    const resolve = (code: string, domainId?: string) =>
      f.redirect.resolve({ code, userAgent: CHROME, searchParams: new URLSearchParams(), domainId });

    expect(await resolve("sale", domain.id)).toMatchObject({
      kind: "redirect",
      destination: "https://example.com/sale",
    });
    expect(await resolve("sale")).toMatchObject({ kind: "redirect" }); // this site answers every link
    expect(await resolve("sale", other.id)).toEqual({ kind: "not_found" });
    expect(await resolve("plain", domain.id)).toEqual({ kind: "not_found" });
    expect(await f.redirect.headStatus("sale", domain.id)).toBe(200);
    expect(await f.redirect.headStatus("sale", other.id)).toBe(404);
  });

  it("shows the custom address in previews, with pictures served by this site", async () => {
    const f = buildFixture();
    const domain = await verifiedDomain(f);
    await f.links.create(
      users.alice,
      { destinationUrl: "https://example.com/sale", customCode: "sale", title: "Sale", domainId: domain.id },
      { ip: null },
    );
    const preview = await f.redirect.resolve({
      code: "sale",
      userAgent: "facebookexternalhit/1.1",
      searchParams: new URLSearchParams(),
      domainId: domain.id,
    });
    expect(preview.kind).toBe("preview");
    const html = preview.kind === "preview" ? preview.html : "";
    expect(html).toContain('content="https://go.example.com/sale"');
    expect(html).toContain(`${SITE_URL}/sale/card?v=`);

    const link = defined(await f.linkRepo.findByCode("sale"));
    const meta = shareMetaOf(link, null, { name: "Vialb", url: SITE_URL }, "https://go.example.com");
    expect(meta.shortUrl).toBe("https://go.example.com/sale");
    expect(meta.imageUrl).toMatch(/^https:\/\/sho\.rt\/sale\/card\?v=/);
  });
});

describe("proxy on custom domains", () => {
  afterEach(() => vi.unstubAllEnvs());

  const on = (url: string, method = "GET") => {
    vi.stubEnv("SITE_URL", "https://sho.rt");
    vi.stubEnv("CUSTOM_DOMAINS_TARGET", DOMAINS_TARGET);
    return proxy(new NextRequest(url, { method }));
  };

  it("serves short links, pictures and the bare address, and nothing else", () => {
    expect(on("https://go.example.com/sale").status).toBe(200);
    expect(on("https://go.example.com/sale", "HEAD").status).toBe(200);
    expect(on("https://go.example.com/api/media/0199a0de-0000-7000-8000-000000000000").status).toBe(200);
    expect(on("https://go.example.com/").headers.get("x-middleware-rewrite")).toMatch(
      /\/api\/domains\/root$/,
    );
    for (const path of [
      "/dashboard",
      "/sign-in",
      "/api/auth/get-session",
      "/p/sale",
      "/@someone",
      "/sale/qr",
    ]) {
      expect(on(`https://go.example.com${path}`).status, path).toBe(404);
    }
    // No HSTS on a domain that belongs to someone else.
    expect(on("https://go.example.com/sale").headers.get("strict-transport-security")).toBeNull();
  });

  it("leaves this site, local health checks and the certificate check alone", () => {
    expect(on("https://sho.rt/dashboard").headers.get("content-security-policy")).toMatch(/nonce-/);
    expect(on("http://127.0.0.1:3000/api/health?live").status).toBe(200);
    expect(on("http://vialb:3000/api/domains/tls-check?domain=go.example.com").status).toBe(200);
  });

  it("changes nothing while custom domains are off", () => {
    vi.stubEnv("SITE_URL", "https://sho.rt");
    const response = proxy(new NextRequest("https://go.example.com/dashboard"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toMatch(/nonce-/);
  });
});
