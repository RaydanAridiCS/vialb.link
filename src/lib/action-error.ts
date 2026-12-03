/** What a failed server action tells the browser. Validation problems of the input itself arrive separately. */
export interface ActionError {
  message: string;
  /** The form field the message is about, when there is one. */
  field?: string;
  /** Set when someone did too much too quickly. */
  retryAfterSeconds?: number;
}

/** The message to show for a failed action. */
export function actionMessage(
  error: { serverError?: ActionError } | null | undefined,
  fallback: string,
): string {
  return error?.serverError?.message ?? fallback;
}

/** "in 45 seconds", "in 12 minutes", "in 3 hours": rounded up, so the person does not come back too early. */
export function waitText(seconds: number): string {
  const say = (n: number, unit: string) => `in ${n} ${unit}${n === 1 ? "" : "s"}`;
  if (seconds < 60) return say(Math.max(1, Math.ceil(seconds)), "second");
  if (seconds < 3600) return say(Math.ceil(seconds / 60), "minute");
  return say(Math.ceil(seconds / 3600), "hour");
}
