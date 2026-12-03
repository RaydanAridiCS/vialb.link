import { describe, expect, it } from "vitest";
import { actionMessage, waitText } from "@/lib/action-error";
import { ForbiddenError, RateLimitedError, ValidationError } from "@/server/errors";
import { actionError } from "@/server/http/error-mapper";

describe("what a failed action tells the browser", () => {
  it("names the field it is about, so forms do not have to guess", () => {
    expect(actionError(new ValidationError("This code is taken", { field: "customCode" }))).toEqual({
      message: "This code is taken",
      field: "customCode",
    });
    expect(actionError(new ForbiddenError("No"))).toEqual({ message: "No" });
  });

  it("says how long to wait after too many requests", () => {
    expect(actionError(new RateLimitedError(700))).toEqual({
      message: "Too many requests. Try again in 12 minutes.",
      retryAfterSeconds: 700,
    });
    expect([1, 59.2, 60, 3599, 3600, 7201].map(waitText)).toEqual([
      "in 1 second",
      "in 60 seconds",
      "in 1 minute",
      "in 60 minutes",
      "in 1 hour",
      "in 3 hours",
    ]);
  });

  it("keeps internals out of unexpected errors", () => {
    expect(actionError(new Error("password=secret")).message).not.toContain("secret");
  });

  it("falls back to the form's own wording", () => {
    expect(actionMessage({ serverError: { message: "a" } }, "b")).toBe("a");
    expect(actionMessage({}, "b")).toBe("b");
    expect(actionMessage(undefined, "b")).toBe("b");
  });
});
