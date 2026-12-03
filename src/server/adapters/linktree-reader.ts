import http from "node:http";
import https from "node:https";
import type { LinktreeRead, LinktreeReader } from "@/server/ports/linktree-reader";
import { guardedLookup } from "./url-probe";

const TIMEOUT_MS = 8000;
/** The largest real pages seen were a little over half a megabyte. */
const MAX_BYTES = 3 * 1024 * 1024;

export interface HttpLinktreeReaderOptions {
  userAgent: string;
  timeoutMs?: number;
  maxBytes?: number;
  /** Only for tests, which run their own server on this machine. */
  origin?: string;
}

/**
 * The host is fixed and redirects are not followed, so what someone types can only ever choose a page on Linktree.
 * The whole request has one deadline and the body a size limit.
 */
export class HttpLinktreeReader implements LinktreeReader {
  constructor(private readonly options: HttpLinktreeReaderOptions) {}

  read(name: string): Promise<LinktreeRead> {
    const { userAgent, origin, timeoutMs = TIMEOUT_MS, maxBytes = MAX_BYTES } = this.options;
    const url = new URL(`/${encodeURIComponent(name)}`, origin ?? "https://linktr.ee");
    const client = url.protocol === "https:" ? https : http;
    return new Promise((resolve) => {
      const request = client.get(
        url,
        {
          agent: false,
          signal: AbortSignal.timeout(timeoutMs),
          headers: { "user-agent": userAgent, accept: "text/html", "accept-encoding": "identity" },
          ...(origin ? {} : { lookup: guardedLookup }),
        },
        (response) => {
          const { statusCode = 0, headers } = response;
          const finish = (result: LinktreeRead) => {
            response.destroy();
            resolve(result);
          };
          response.on("error", () => finish({ status: "failed" }));
          if (statusCode === 404 || statusCode === 410) return finish({ status: "not_found" });
          if (statusCode !== 200 || !headers["content-type"]?.includes("text/html")) {
            return finish({ status: "failed" });
          }
          const chunks: Buffer[] = [];
          let size = 0;
          response.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > maxBytes) return finish({ status: "failed" });
            chunks.push(chunk);
          });
          response.on("end", () => finish({ status: "ok", html: Buffer.concat(chunks).toString("utf8") }));
        },
      );
      request.on("error", () => resolve({ status: "failed" }));
    });
  }
}
