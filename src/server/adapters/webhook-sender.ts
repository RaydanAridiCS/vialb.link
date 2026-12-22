import http from "node:http";
import https from "node:https";
import type { WebhookRequest, WebhookResponse, WebhookSender } from "@/server/ports/webhook-sender";
import { guardedLookup, isBlockedTarget, mapNetworkError } from "./url-probe";

const DEFAULT_TIMEOUT_MS = 10_000;

export interface HttpWebhookSenderOptions {
  userAgent: string;
  /** Lets endpoints on private networks and plain http through (intranet deployments, local tests). */
  allowPrivate?: boolean;
  timeoutMs?: number;
}

const NETWORK_MESSAGES: Record<string, string> = {
  dns: "The host name could not be found",
  blocked_target: "The address is not on the public internet",
  tls: "The certificate was not accepted",
  network: "The connection failed",
};

/**
 * One POST, one deadline, no redirects (a moved endpoint must be updated, not followed). Like the link health
 * probe, addresses are checked when the socket connects, so a name that resolves to a private address is refused.
 */
export class HttpWebhookSender implements WebhookSender {
  constructor(private readonly options: HttpWebhookSenderOptions) {}

  send(request: WebhookRequest): Promise<WebhookResponse> {
    const allowPrivate = this.options.allowPrivate ?? false;
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return Promise.resolve(failed(null, "The address is not valid"));
    }
    if (url.protocol !== "https:" && !(allowPrivate && url.protocol === "http:")) {
      return Promise.resolve(failed(null, "Only https addresses are allowed"));
    }
    if (!allowPrivate && isBlockedTarget(url)) {
      return Promise.resolve(failed(null, NETWORK_MESSAGES.blocked_target ?? "Blocked"));
    }

    const body = Buffer.from(request.body, "utf8");
    const client = url.protocol === "https:" ? https : http;
    return new Promise<WebhookResponse>((resolve) => {
      const outgoing = client.request(
        url,
        {
          method: "POST",
          agent: false,
          signal: AbortSignal.timeout(this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
          headers: {
            ...request.headers,
            "content-type": "application/json",
            "content-length": String(body.length),
            "user-agent": this.options.userAgent,
          },
          ...(allowPrivate ? {} : { lookup: guardedLookup }),
        },
        (response) => {
          const status = response.statusCode ?? 0;
          // Only the status matters; the body is never read.
          response.destroy();
          if (status >= 200 && status < 300) resolve({ ok: true, status, error: null });
          else if (status >= 300 && status < 400)
            resolve(failed(status, `Answered ${status}: redirects are not followed`));
          else resolve(failed(status, `Answered ${status}`));
        },
      );
      outgoing.on("error", (error) => {
        const reason = mapNetworkError(error);
        if (reason === "timeout") {
          const seconds = Math.max(1, Math.round((this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS) / 1000));
          resolve(failed(null, `No answer within ${seconds} second${seconds === 1 ? "" : "s"}`));
        } else {
          resolve(failed(null, NETWORK_MESSAGES[reason] ?? "The connection failed"));
        }
      });
      outgoing.end(body);
    });
  }
}

function failed(status: number | null, error: string): WebhookResponse {
  return { ok: false, status, error };
}
