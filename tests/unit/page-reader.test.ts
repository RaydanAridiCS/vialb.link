import http from "node:http";
import type { AddressInfo } from "node:net";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { HttpPageReader, type HttpPageReaderOptions } from "@/server/adapters/page-reader";

let server: http.Server;
let origin = "";
let seen: http.IncomingMessage[] = [];

const PAGE = `<head><title>Zoë's page</title><meta property="og:image" content="https://cdn.example/a.png"></head>`;
const HTML = { "content-type": "text/html; charset=utf-8" };

beforeAll(async () => {
  server = http.createServer((request, response) => {
    seen.push(request);
    const to = (location: string) => void response.writeHead(302, { location }).end();
    switch (request.url) {
      case "/page":
        return void response.writeHead(200, HTML).end(PAGE);
      case "/gzip":
        return void response.writeHead(200, { ...HTML, "content-encoding": "gzip" }).end(gzipSync(PAGE));
      case "/brotli":
        return void response
          .writeHead(200, { ...HTML, "content-encoding": "br" })
          .end(brotliCompressSync(PAGE));
      case "/not-gzip":
        return void response.writeHead(200, { ...HTML, "content-encoding": "gzip" }).end("plain");
      case "/bomb":
        return void response
          .writeHead(200, { ...HTML, "content-encoding": "gzip" })
          .end(gzipSync(Buffer.alloc(50_000_000, "x")));
      case "/moved":
        return to("/page");
      case "/loop":
        return to("/loop");
      case "/inside":
        return to("http://169.254.169.254/latest/meta-data/");
      case "/file":
        return to("file:///etc/passwd");
      case "/json":
        return void response.writeHead(200, { "content-type": "application/json" }).end("{}");
      case "/refused":
        return void response.writeHead(403, HTML).end("<title>Just a moment...</title>");
      case "/endless": {
        response.writeHead(200, HTML).write(PAGE.replace("</head>", ""));
        const timer = setInterval(() => response.write("x".repeat(10_000)), 1);
        return void response.on("close", () => clearInterval(timer));
      }
      case "/head-then-silence":
        return void response.writeHead(200, HTML).write(PAGE);
      case "/silence":
        return void response.writeHead(200, HTML).write("<head>");
      default:
        return void response.writeHead(404, HTML).end("nothing");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});
beforeEach(() => {
  seen = [];
});

const reader = (options: Partial<HttpPageReaderOptions> = {}) =>
  new HttpPageReader({
    userAgent: "TestBot/1.0",
    allowPrivate: true,
    timeoutMs: 800,
    maxBytes: 200_000,
    ...options,
  });
const read = (path: string) => reader().read(origin + path);
const found = { ok: true, meta: { title: "Zoë's page", imageUrl: "https://cdn.example/a.png" } };

describe("HttpPageReader", () => {
  it("reads a page, packed or not, and says who is asking", async () => {
    for (const path of ["/page", "/gzip", "/brotli"]) expect(await read(path), path).toMatchObject(found);
    expect(seen[0]?.headers["user-agent"]).toBe("TestBot/1.0");
  });

  it("follows redirects, but not for ever", async () => {
    expect(await read("/moved")).toMatchObject(found);
    seen = [];
    expect(await read("/loop")).toEqual({ ok: false });
    expect(seen.length).toBeLessThanOrEqual(6);
  });

  it("stops at the end of the head, and at the size limit", async () => {
    expect(await read("/head-then-silence")).toMatchObject(found);
    expect(await read("/endless")).toMatchObject(found);
    expect(await read("/bomb")).toMatchObject({ ok: true, meta: { title: null } });
  });

  it("gives up on refusals, other kinds of files, silence and broken packing", async () => {
    for (const path of ["/refused", "/json", "/missing", "/silence", "/not-gzip", "/file"]) {
      expect(await read(path), path).toEqual({ ok: false });
    }
    expect(await reader().read("http://127.0.0.1:1/")).toEqual({ ok: false });
    expect(await reader().read("not an address")).toEqual({ ok: false });
  });

  it("never contacts a private address, whether typed, resolved or redirected to", async () => {
    const careful = reader({ allowPrivate: false });
    for (const url of [
      `${origin}/page`,
      "http://localhost/",
      "http://10.0.0.1/",
      "http://[::1]/",
      "http://2130706433/",
    ]) {
      expect(await careful.read(url), url).toEqual({ ok: false });
    }
    expect(seen).toEqual([]);
    expect(await careful.read("http://user:pass@example.com/")).toEqual({ ok: false });
  });

  it("checks every redirect again, not only the first address", async () => {
    // Only the first address is trusted here, so what follows has to pass the real check.
    class TrustsTheFirst extends HttpPageReader {
      private first = true;
      protected override allowed(value: string, base?: URL): URL | null {
        if (!this.first) return super.allowed(value, base);
        this.first = false;
        return new URL(value);
      }
    }
    const careful = new TrustsTheFirst({ userAgent: "t", allowPrivate: false, timeoutMs: 800 });
    expect(await careful.read(`${origin}/inside`)).toEqual({ ok: false });
    expect(await new TrustsTheFirst({ userAgent: "t", timeoutMs: 800 }).read(`${origin}/moved`)).toEqual({
      ok: false,
    });
    expect(seen.map((request) => request.url)).toEqual(["/inside", "/moved"]);
  });
});
