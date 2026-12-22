export interface WebhookRequest {
  url: string;
  /** Sent as is: the signature covers these exact bytes. */
  body: string;
  headers: Record<string, string>;
}

export interface WebhookResponse {
  /** A 2xx answer arrived in time. */
  ok: boolean;
  /** The receiver's status code, when it answered. */
  status: number | null;
  /** Why it failed, in a few words people can act on; `null` when it worked. */
  error: string | null;
}

/** POSTs one webhook. Never follows redirects and never contacts a non-public address unless told to. */
export interface WebhookSender {
  send(request: WebhookRequest): Promise<WebhookResponse>;
}
