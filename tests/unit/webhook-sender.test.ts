import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { HttpWebhookSender } from "@/server/adapters/webhook-sender";

interface Received {
  method: string | undefined;
  headers: http.IncomingHttpHeaders;
  body: string;
}

const servers: http.Server[] = [];

/** A throwaway receiver on 127.0.0.1 that answers with `status` (and `location`), after `delayMs`. */
async function receiver(status: number, options: { location?: string; delayMs?: number } = {}) {
  const received: Received[] = [];
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString("utf8")));
    request.on("end", () => {
      received.push({ method: request.method, headers: request.headers, body });
      setTimeout(() => {
        response.writeHead(status, options.location ? { location: options.location } : {});
        response.end("ok");
      }, options.delayMs ?? 0);
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/hook`, received };
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((resolve) => s.close(resolve))));
});

const local = new HttpWebhookSender({
  userAgent: "Vialb-Webhooks/1.0 (+https://sho.rt)",
  allowPrivate: true,
});

describe("HttpWebhookSender", () => {
  it("POSTs the exact body with the given headers, JSON type and its own user agent", async () => {
    const { url, received } = await receiver(204);
    const result = await local.send({ url, body: '{"a":1}', headers: { "webhook-id": "msg_1" } });
    expect(result).toEqual({ ok: true, status: 204, error: null });
    expect(received[0]).toMatchObject({
      method: "POST",
      body: '{"a":1}',
      headers: {
        "webhook-id": "msg_1",
        "content-type": "application/json",
        "user-agent": "Vialb-Webhooks/1.0 (+https://sho.rt)",
      },
    });
  });

  it("reports non-2xx answers and does not follow redirects", async () => {
    const failing = await receiver(500);
    expect(await local.send({ url: failing.url, body: "{}", headers: {} })).toEqual({
      ok: false,
      status: 500,
      error: "Answered 500",
    });
    const target = await receiver(200);
    const moved = await receiver(302, { location: target.url });
    expect(await local.send({ url: moved.url, body: "{}", headers: {} })).toMatchObject({
      ok: false,
      status: 302,
    });
    expect(target.received).toHaveLength(0);
  });

  it("gives up after its deadline", async () => {
    const slow = await receiver(200, { delayMs: 500 });
    const impatient = new HttpWebhookSender({ userAgent: "t", allowPrivate: true, timeoutMs: 100 });
    expect(await impatient.send({ url: slow.url, body: "{}", headers: {} })).toEqual({
      ok: false,
      status: null,
      error: "No answer within 1 second",
    });
  });

  it("refuses private addresses and plain http unless allowed", async () => {
    const { url, received } = await receiver(200);
    const strict = new HttpWebhookSender({ userAgent: "t" });
    expect((await strict.send({ url, body: "{}", headers: {} })).error).toBe(
      "Only https addresses are allowed",
    );
    expect((await strict.send({ url: url.replace("http:", "https:"), body: "{}", headers: {} })).error).toBe(
      "The address is not on the public internet",
    );
    expect(received).toHaveLength(0);
  });
});
