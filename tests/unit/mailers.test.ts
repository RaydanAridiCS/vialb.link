import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResendMailer } from "@/server/adapters/mailers";

const { send, created } = vi.hoisted(() => ({ send: vi.fn(), created: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
    constructor(key: string) {
      created(key);
    }
  },
}));

const message = { to: "ada@example.com", subject: "Hello", text: "Hi Ada", html: "<p>Hi Ada</p>" };

describe("ResendMailer", () => {
  beforeEach(() => {
    send.mockReset();
    created.mockReset();
  });

  it("sends the message from the configured address and reuses one client", async () => {
    send.mockResolvedValue({ data: { id: "1" }, error: null, headers: null });
    const mailer = new ResendMailer({ apiKey: "re_test", from: "Vialb <no-reply@example.com>" });

    await mailer.send(message);
    await mailer.send(message);

    expect(mailer.isConfigured).toBe(true);
    expect(created).toHaveBeenCalledTimes(1);
    expect(created).toHaveBeenCalledWith("re_test");
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith({ from: "Vialb <no-reply@example.com>", ...message });
  });

  it("throws when Resend returns an error, so callers can retry or report it", async () => {
    send.mockResolvedValue({
      data: null,
      error: { name: "rate_limit_exceeded", statusCode: 429, message: "Too many requests" },
      headers: null,
    });
    const mailer = new ResendMailer({ apiKey: "re_test", from: "no-reply@example.com" });

    await expect(mailer.send(message)).rejects.toThrow(/rate_limit_exceeded.*Too many requests/);
  });
});
