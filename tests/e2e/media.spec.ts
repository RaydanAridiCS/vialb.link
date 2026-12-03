import { expect, test } from "@playwright/test";
import sharp from "sharp";

test.describe("uploaded pictures", () => {
  test("are re-encoded, public and locked down; other sites cannot upload", async ({
    page,
    request,
    baseURL,
  }) => {
    const origin = baseURL ?? "";
    const png = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#0f7a55" } })
      .png()
      .toBuffer();
    const upload = (headers: Record<string, string>, data = png) =>
      page.request.post("/api/app/media?purpose=preview", {
        headers: { "content-type": "image/png", ...headers },
        data,
      });

    expect((await upload({ origin: "https://evil.example" })).status()).toBe(403);
    expect((await upload({ origin }, Buffer.from("<svg onload=alert(1)>".padEnd(64)))).status()).toBe(400);
    const saved = await upload({ origin });
    expect(saved.status()).toBe(201);
    const { url, width, height } = await saved.json();
    expect([width, height]).toEqual([300, 200]);

    // Signed-out visitors can see it, and it can do nothing but be a picture.
    const picture = await request.get(url, { headers: { cookie: "" } });
    expect(picture.status()).toBe(200);
    const headers = picture.headers();
    expect(headers["content-type"]).toBe("image/webp");
    expect(headers["content-security-policy"]).toBe("default-src 'none'; sandbox");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["cache-control"]).toBe("public, max-age=86400");
    expect((await request.get(url, { headers: { "if-none-match": headers["etag"] ?? "" } })).status()).toBe(
      304,
    );
    for (const missing of ["/api/media/nope", "/api/media/00000000-0000-4000-8000-000000000000"]) {
      expect((await request.get(missing)).status(), missing).toBe(404);
    }
  });

  test("need a session", async ({ playwright, baseURL }) => {
    const guest = await playwright.request.newContext({
      baseURL,
      storageState: { cookies: [], origins: [] },
    });
    const response = await guest.post("/api/app/media?purpose=avatar", {
      headers: { origin: baseURL ?? "", "content-type": "image/png" },
      data: Buffer.from("x"),
    });
    expect(response.status()).toBe(401);
    await guest.dispose();
  });
});
