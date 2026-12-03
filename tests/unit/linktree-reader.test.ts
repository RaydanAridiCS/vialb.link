import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { HttpLinktreeReader } from "@/server/adapters/linktree-reader";

let server: http.Server;
let origin = "";
let seen: string[] = [];

beforeAll(async () => {
  server = http.createServer((request, response) => {
    seen.push(request.url ?? "");
    const html = { "content-type": "text/html; charset=utf-8" };
    switch (request.url) {
      case "/alice":
        return response.writeHead(200, html).end("<p>Zoë</p>");
      case "/moved":
        return response.writeHead(302, { location: `${origin}/alice` }).end();
      case "/json":
        return response.writeHead(200, { "content-type": "application/json" }).end("{}");
      case "/large":
        return response.writeHead(200, html).end("x".repeat(5000));
      case "/slow":
        return void response.writeHead(200, html).write("<p>");
      case "/refused":
        return response.writeHead(403, html).end("no");
      default:
        return response.writeHead(404, html).end("nothing");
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

const read = (name: string) =>
  new HttpLinktreeReader({ userAgent: "test", origin, timeoutMs: 400, maxBytes: 1000 }).read(name);

describe("HttpLinktreeReader", () => {
  it("returns the page", async () => {
    expect(await read("alice")).toEqual({ status: "ok", html: "<p>Zoë</p>" });
  });

  it("says when there is no such page", async () => {
    expect(await read("nobody")).toEqual({ status: "not_found" });
  });

  it("does not follow redirects", async () => {
    expect(await read("moved")).toEqual({ status: "failed" });
    expect(seen).toEqual(["/moved"]);
  });

  it("gives up on a refusal, another kind of file, a huge page and a server that never finishes", async () => {
    for (const name of ["refused", "json", "large", "slow"]) {
      expect(await read(name), name).toEqual({ status: "failed" });
    }
  });

  it("cannot be led to another path", async () => {
    await read("../alice");
    expect(seen).toEqual(["/..%2Falice"]);
  });

  it("does not throw when nothing answers", async () => {
    const reader = new HttpLinktreeReader({
      userAgent: "test",
      origin: "http://127.0.0.1:1",
      timeoutMs: 400,
    });
    expect(await reader.read("alice")).toEqual({ status: "failed" });
  });
});
