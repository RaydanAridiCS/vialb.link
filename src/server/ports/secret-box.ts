/** Encrypts short secrets the server must read back later (webhook signing secrets), with a key only it holds. */
export interface SecretBox {
  seal(plain: string): string;
  /** The secret, or `null` when the value was sealed with another key or is damaged. */
  open(sealed: string): string | null;
}
