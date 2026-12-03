import type { Resend } from "resend";
import { logger } from "@/lib/logger";
import type { MailMessage, Mailer } from "@/server/ports/mailer";

/** Development mailer: logs the message (including links) instead of sending it. */
export class ConsoleMailer implements Mailer {
  readonly isConfigured = false;

  async send(message: MailMessage): Promise<void> {
    logger.info({ to: message.to, subject: message.subject }, `[mail] ${message.subject}\n${message.text}`);
  }
}

export interface ResendConfig {
  apiKey: string;
  from: string;
}

export class ResendMailer implements Mailer {
  readonly isConfigured = true;
  private client: Promise<Resend> | null = null;

  constructor(private readonly config: ResendConfig) {}

  private getClient(): Promise<Resend> {
    this.client ??= import("resend").then(({ Resend }) => new Resend(this.config.apiKey));
    return this.client;
  }

  async send(message: MailMessage): Promise<void> {
    const client = await this.getClient();
    const { to, subject, text, html } = message;
    const { error } = await client.emails.send({ from: this.config.from, to, subject, text, html });
    // The SDK returns failures (even network ones) instead of throwing. Callers rely on a throw to retry or report.
    if (error) throw new Error(`Resend could not send the email (${error.name}): ${error.message}`);
  }
}
