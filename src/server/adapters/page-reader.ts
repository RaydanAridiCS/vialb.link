import http from "node:http";
import https from "node:https";
import type { Readable } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { decodePage, readPageMeta } from "@/server/lib/page-meta";
import type { PageRead, PageReader } from "@/server/ports/page-reader";
import { guardedLookup, isBlockedTarget } from "./url-probe";

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 6000;
/** Some large sites put their share tags after half a megabyte of scripts. */
const MAX_BYTES = 1536 * 1024;
const FAILED: PageRead = { ok: false };

export interface HttpPageReaderOptions {
  userAgent: string;
  /** Skips the public-address checks (intranet deployments, local tests). */
  allowPrivate?: boolean;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
}

type Step = { kind: "redirect"; location: string } | { kind: "page"; html: string } | { kind: "failed" };

/**
 * Reads the start of any web page. The address is chosen by whoever makes a link, so it is treated like the link
 * health check does: public addresses only, checked again on every redirect and at connect time, one deadline for the
 * whole chain, and a limit on how much is read (after unpacking).
 */
export class HttpPageReader implements PageReader {
  constructor(private readonly options: HttpPageReaderOptions) {}

  async read(startUrl: string): Promise<PageRead> {
    const signal = AbortSignal.timeout(this.options.timeoutMs ?? TIMEOUT_MS);
    const maxRedirects = this.options.maxRedirects ?? MAX_REDIRECTS;
    let current = this.allowed(startUrl);
    for (let hop = 0; current && hop <= maxRedirects; hop++) {
      const url: URL = current;
      const step = await this.request(url, signal);
      if (step.kind === "failed") return FAILED;
      if (step.kind === "page") {
        const allowImage = (image: URL) => this.options.allowPrivate === true || !isBlockedTarget(image);
        return { ok: true, meta: readPageMeta(step.html, url.href, allowImage) };
      }
      current = this.allowed(step.location, url);
    }
    return FAILED;
  }

  /** The address to contact, or `null` when it may not be. Asked again for every redirect. */
  protected allowed(value: string, base?: URL): URL | null {
    try {
      const url = new URL(value, base);
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      if (url.username || url.password) return null;
      return this.options.allowPrivate || !isBlockedTarget(url) ? url : null;
    } catch {
      return null;
    }
  }

  private request(url: URL, signal: AbortSignal): Promise<Step> {
    const { userAgent, allowPrivate, maxBytes = MAX_BYTES } = this.options;
    const client = url.protocol === "https:" ? https : http;
    return new Promise((resolve) => {
      const request = client.get(
        url,
        {
          agent: false,
          signal,
          headers: {
            "user-agent": userAgent,
            accept: "text/html,application/xhtml+xml;q=0.9",
            "accept-language": "en;q=0.8,*;q=0.5",
            "accept-encoding": "gzip, deflate, br",
          },
          ...(allowPrivate ? {} : { lookup: guardedLookup }),
        },
        (response) => {
          const { statusCode = 0, headers } = response;
          let body: Readable = response;
          let finished = false;
          const finish = (step: Step) => {
            finished = true;
            body.destroy();
            response.destroy();
            resolve(step);
          };
          response.on("error", () => finish({ kind: "failed" }));
          if (statusCode >= 300 && statusCode < 400 && headers.location) {
            return finish({ kind: "redirect", location: headers.location });
          }
          const type = headers["content-type"];
          if (statusCode !== 200 || !/^\s*(text\/html|application\/xhtml\+xml)/i.test(type ?? "")) {
            return finish({ kind: "failed" });
          }

          const chunks: Buffer[] = [];
          let size = 0;
          // What has arrived is enough: the tags are near the top, and a cut-off page still has them.
          const done = () => finish({ kind: "page", html: decodePage(Buffer.concat(chunks), type) });
          body = unpacked(response, headers["content-encoding"]);
          if (body !== response) body.on("error", () => finish({ kind: "failed" }));
          body.on("data", (chunk: Buffer) => {
            if (finished) return;
            chunks.push(chunk.subarray(0, maxBytes - size));
            size += chunk.length;
            if (size >= maxBytes || chunk.includes("</head>")) done();
          });
          body.on("end", done);
        },
      );
      request.on("error", () => resolve({ kind: "failed" }));
    });
  }
}

function unpacked(response: http.IncomingMessage, encoding: string | undefined): Readable {
  switch (encoding?.trim().toLowerCase()) {
    case "gzip":
    case "x-gzip":
      return response.pipe(createGunzip());
    case "deflate":
      return response.pipe(createInflate());
    case "br":
      return response.pipe(createBrotliDecompress());
    default:
      return response;
  }
}
