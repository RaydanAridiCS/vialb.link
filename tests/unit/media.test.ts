import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { LIMITS, RATE_LIMITS } from "@/lib/constants";
import { SharpImageProcessor, sniffImage } from "@/server/adapters/sharp-image-processor";
import { ForbiddenError, NotFoundError, RateLimitedError, ValidationError } from "@/server/errors";
import { readLimitedBody } from "@/server/http/read-body";
import { buildFixture, userActor, users } from "../support/fixtures";

const red = { r: 200, g: 30, b: 30 };
const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: red } });
const bytes = (buffer: Buffer) => new Uint8Array(buffer);
const text = (value: string) => new TextEncoder().encode(value.padEnd(64, " "));

describe("SharpImageProcessor", () => {
  const images = new SharpImageProcessor();

  it("re-encodes every accepted type to a small WebP", async () => {
    for (const format of ["png", "jpeg", "webp", "gif", "avif"] as const) {
      const input = bytes(await picture(2000, 1000).toFormat(format).toBuffer());
      const out = await images.process(input, "preview");
      expect([out.contentType, out.width, out.height], format).toEqual(["image/webp", 1200, 600]);
      expect(sniffImage(out.data), format).toBe("webp");
    }
  });

  it("crops avatars to a square and never enlarges previews", async () => {
    const small = bytes(await picture(90, 60).png().toBuffer());
    expect(await images.process(small, "preview")).toMatchObject({ width: 90, height: 60 });
    expect(await images.process(small, "avatar")).toMatchObject({ width: 800, height: 800 });
  });

  it("turns the picture upright and drops camera and location data", async () => {
    const input = bytes(
      await picture(80, 40)
        .withExif({ IFD0: { Copyright: "Someone" }, IFD3: { GPSLatitude: "33/1 53/1 0/1" } })
        .withMetadata({ orientation: 6 })
        .jpeg()
        .toBuffer(),
    );
    const before = await sharp(input).metadata();
    expect(before.orientation).toBe(6);
    expect(before.exif).toBeDefined();
    const out = await images.process(input, "preview");
    expect([out.width, out.height]).toEqual([40, 80]);
    const after = await sharp(out.data).metadata();
    expect([after.exif, after.xmp, after.iptc, after.orientation]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("refuses files that are not pictures, whatever they claim to be", async () => {
    const svg = text(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`);
    const html = text("<!doctype html><script>alert(1)</script>");
    const heic = new Uint8Array([0, 0, 0, 24, ...text("ftypheic")]);
    for (const input of [svg, html, text("%PDF-1.7")]) {
      await expect(images.process(input, "preview")).rejects.toThrow(/PNG, JPEG, WebP/);
    }
    await expect(images.process(heic, "preview")).rejects.toThrow(/HEIC/);

    // The right first bytes with nothing usable behind them.
    const fake = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...text("not a jpeg")]);
    await expect(images.process(fake, "preview")).rejects.toThrow(ValidationError);
    const whole = await picture(400, 400).png({ compressionLevel: 0 }).toBuffer();
    await expect(images.process(bytes(whole.subarray(0, 5000)), "preview")).rejects.toThrow(/damaged/);
  });

  it("refuses a picture with too many pixels before decoding it", async () => {
    const bomb = bytes(await picture(9000, 9000).png().toBuffer());
    expect(bomb.byteLength).toBeLessThan(LIMITS.mediaUploadMaxBytes);
    await expect(images.process(bomb, "preview")).rejects.toThrow(/too many pixels/);
  });

  it("keeps working after a bad file", async () => {
    const good = bytes(await picture(10, 10).png().toBuffer());
    const results = await Promise.allSettled([
      images.process(text("nope"), "preview"),
      images.process(good, "preview"),
    ]);
    expect(results.map((r) => r.status)).toEqual(["rejected", "fulfilled"]);
  });
});

describe("MediaService", () => {
  const file = new Uint8Array([1, 2, 3]);

  it("stores link pictures in the workspace being shown and bio pictures in the personal one", async () => {
    const f = buildFixture();
    const team = userActor("alice", "user", { id: "ws-team", role: "editor" });
    const preview = await f.media.upload(team, "preview", file);
    const avatar = await f.media.upload(team, "avatar", file);
    expect(preview.url).toBe(`/api/media/${preview.id}`);
    expect((await f.mediaRepo.findById(preview.id))?.workspaceId).toBe("ws-team");
    expect((await f.mediaRepo.findById(avatar.id))?.workspaceId).toBe("ws-alice");
  });

  it("follows the link rules: viewers and signed-out people cannot upload link pictures", async () => {
    const f = buildFixture();
    const viewer = userActor("alice", "user", { id: "ws-team", role: "viewer" });
    await expect(f.media.upload(viewer, "preview", file)).rejects.toThrow(ForbiddenError);
    await expect(f.media.upload(users.anon, "avatar", file)).rejects.toThrow(/Authentication/);
    expect(f.images.calls).toEqual([]);
  });

  it("refuses empty and oversized files, and stops at the workspace's and the site's limit", async () => {
    const f = buildFixture();
    const tooLarge = new Uint8Array(LIMITS.mediaUploadMaxBytes + 1);
    await expect(f.media.upload(users.alice, "preview", new Uint8Array())).rejects.toThrow(ValidationError);
    await expect(f.media.upload(users.alice, "preview", tooLarge)).rejects.toThrow(/at most 5 MB/);

    const saved = await f.media.upload(users.alice, "preview", file);
    const row = f.mediaRepo.rows.get(saved.id);
    if (!row) throw new Error("missing row");
    row.byteSize = LIMITS.mediaWorkspaceMaxBytes - 2;
    await expect(f.media.upload(users.alice, "preview", file)).rejects.toThrow(/20 MB for pictures/);
    await expect(f.media.upload(users.bob, "preview", file)).resolves.toBeDefined();
    row.byteSize = LIMITS.mediaInstanceMaxBytes;
    await expect(f.media.upload(users.bob, "preview", file)).rejects.toThrow(/administrator/);
  });

  it("limits how often one person can upload", async () => {
    const f = buildFixture();
    for (let i = 0; i < RATE_LIMITS.mediaUpload.limit; i++)
      await f.media.upload(users.alice, "preview", file);
    await expect(f.media.upload(users.alice, "preview", file)).rejects.toThrow(RateLimitedError);
  });

  it("serves a picture until its owner is banned, and keeps it when the owner has left", async () => {
    const f = buildFixture();
    f.userRepo.rows.push({ id: "alice", email: "a@x.io", name: "Alice", role: "user", banned: false });
    const saved = await f.media.upload(users.alice, "preview", file);
    expect((await f.media.open(saved.id)).data).toEqual(file);

    const alice = f.userRepo.rows.find((u) => u.id === "alice");
    if (alice) alice.banned = true;
    await expect(f.media.open(saved.id)).rejects.toThrow(NotFoundError);

    const row = f.mediaRepo.rows.get(saved.id);
    if (row) row.createdBy = null;
    expect((await f.media.open(saved.id)).data).toEqual(file);
    await expect(f.media.open("00000000-0000-4000-8000-000000000000")).rejects.toThrow(NotFoundError);
  });
});

describe("readLimitedBody", () => {
  const post = (body: BodyInit, headers: Record<string, string> = {}) =>
    new Request("http://x.test", { method: "POST", body, headers });

  it("returns the bytes when they fit and nothing when they do not", async () => {
    expect(await readLimitedBody(post(new Uint8Array([1, 2, 3])), 3)).toEqual(new Uint8Array([1, 2, 3]));
    expect(await readLimitedBody(post(new Uint8Array(4)), 3)).toBeNull();
    expect(await readLimitedBody(post("x", { "content-length": "99" }), 3)).toBeNull();
  });

  it("counts the real bytes when no length was declared", async () => {
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array(2));
      },
    });
    const request = new Request("http://x.test", {
      method: "POST",
      body: stream,
      duplex: "half",
    } as RequestInit);
    expect(await readLimitedBody(request, 5)).toBeNull();
  });
});
