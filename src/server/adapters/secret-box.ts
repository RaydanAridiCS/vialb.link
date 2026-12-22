import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { SecretBox } from "@/server/ports/secret-box";

const VERSION = "v1";
const TAG_BYTES = 16;

/**
 * AES-256-GCM with a key derived from the instance secret (`BETTER_AUTH_SECRET`) for one purpose. Changing the
 * instance secret makes sealed values unreadable: their owners then roll them.
 */
export class AesSecretBox implements SecretBox {
  private readonly key: Buffer;

  constructor(masterSecret: string, purpose: string) {
    this.key = Buffer.from(hkdfSync("sha256", masterSecret, "vialb", purpose, 32));
  }

  seal(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [VERSION, iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(
      ".",
    );
  }

  open(sealed: string): string | null {
    const [version, iv, tag, data] = sealed.split(".");
    if (version !== VERSION || !iv || !tag || data === undefined) return null;
    const authTag = Buffer.from(tag, "base64url");
    // A shortened tag would weaken the check: only the full 16 bytes are accepted.
    if (authTag.length !== TAG_BYTES) return null;
    try {
      const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(iv, "base64url"), {
        authTagLength: TAG_BYTES,
      });
      decipher.setAuthTag(authTag);
      return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString(
        "utf8",
      );
    } catch {
      return null;
    }
  }
}
