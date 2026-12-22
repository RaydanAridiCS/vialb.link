import { createHmac } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import { BROWSER_UA, createLinkViaForm } from "./helpers";

interface Received {
  headers: http.IncomingHttpHeaders;
  body: string;
}

/** A receiver on loopback, which the e2e server may reach (`WEBHOOKS_ALLOW_PRIVATE_TARGETS`). */
async function receiver() {
  const received: Received[] = [];
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString("utf8")));
    request.on("end", () => {
      received.push({ headers: request.headers, body });
      response.writeHead(200).end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/hooks/vialb`, received, close: () => server.close() };
}

/** The Standard Webhooks check, written out so the test does not trust the app's own code. */
function signatureIsValid(secret: string, message: Received): boolean {
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const signed = `${message.headers["webhook-id"]}.${message.headers["webhook-timestamp"]}.${message.body}`;
  const expected = `v1,${createHmac("sha256", key).update(signed).digest("base64")}`;
  return String(message.headers["webhook-signature"]).split(" ").includes(expected);
}

test.describe("webhooks", () => {
  test("an endpoint gets a signed test, then a click milestone, and shows both in its log", async ({
    page,
    request,
  }) => {
    const hook = await receiver();
    try {
      await page.goto("/dashboard/webhooks");
      await page.getByLabel("Endpoint address").fill(hook.url);
      await page.getByLabel("Description (optional)").fill("E2E receiver");
      // Defaults are the limit and expiry events; take milestones only.
      await page.getByRole("checkbox", { name: /Click limit reached/ }).click();
      await page.getByRole("checkbox", { name: /Link expired/ }).click();
      await page.getByRole("checkbox", { name: /Click milestones/ }).click();
      await page.getByRole("textbox", { name: "Click counts" }).fill("1");
      await page.getByRole("button", { name: "Add endpoint" }).click();

      const row = page.locator(`[data-testid="webhook-row"][data-url="${hook.url}"]`);
      await expect(row).toBeVisible();
      const secret = (await row.getByTestId("webhook-secret").textContent()) ?? "";
      expect(secret).toMatch(/^whsec_/);
      await expect(row.getByText("Click milestones: 1")).toBeVisible();

      await row.getByTestId("send-webhook-test").click();
      await expect(page.getByText("Test delivered (200)")).toBeVisible();
      expect(hook.received).toHaveLength(1);
      const test = hook.received[0];
      expect(test && JSON.parse(test.body)).toMatchObject({ type: "webhook.test" });
      expect(test && signatureIsValid(secret, test)).toBe(true);
      await expect(row.locator('[data-testid="webhook-delivery"][data-status="delivered"]')).toHaveCount(1);

      // Other specs click links in this workspace too, so look for this link's event only.
      const { code } = await createLinkViaForm(page, { url: "https://example.com/webhook-target" });
      const visit = await request.get(`/${code}`, { maxRedirects: 0, headers: { "user-agent": BROWSER_UA } });
      expect([302, 307]).toContain(visit.status());
      await expect
        .poll(
          () =>
            hook.received
              .map((message) => JSON.parse(message.body))
              .filter((body) => body.type === "link.clicks_reached" && body.data?.link?.code === code).length,
        )
        .toBe(1);
      const milestone = hook.received.find((message) => message.body.includes(`"code":"${code}"`));
      expect(milestone && signatureIsValid(secret, milestone)).toBe(true);
      expect(milestone && JSON.parse(milestone.body).data).toMatchObject({
        threshold: 1,
        link: { code, destinationUrl: "https://example.com/webhook-target", clickCount: 1 },
      });

      await page.goto("/dashboard/webhooks");
      await expect(row.getByText(`/${code}`, { exact: true })).toBeVisible();
      // The secret is shown once only.
      await expect(row.getByTestId("webhook-secret")).toHaveCount(0);

      await row.getByRole("button", { name: "Delete" }).click();
      await page.getByRole("button", { name: "Delete endpoint" }).click();
      await expect(page.getByText("Endpoint deleted")).toBeVisible();
      await expect(row).toHaveCount(0);
    } finally {
      hook.close();
    }
  });
});
