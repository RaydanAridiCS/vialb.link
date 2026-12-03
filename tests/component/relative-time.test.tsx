// @vitest-environment jsdom
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RelativeTime } from "@/components/relative-time";
import { formatDate, formatDateTime } from "@/lib/format";

describe("RelativeTime", () => {
  afterEach(() => vi.useRealTimers());

  it("hydrates without a mismatch when the clock moved on after the server render", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-16T18:00:14Z"));
    const element = <RelativeTime value="2026-06-16T18:00:00Z" />;
    const container = document.createElement("div");
    container.innerHTML = renderToString(element);
    expect(container.textContent).toBe("14 seconds ago");

    vi.setSystemTime(new Date("2026-06-16T18:00:17Z"));
    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(container, element, { onRecoverableError }));
    expect(onRecoverableError).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });
});

describe("absolute dates", () => {
  it("are written in UTC, so the server and every browser agree", () => {
    expect(formatDateTime("2026-06-16T23:30:00Z")).toMatch(/^Jun 16, 2026, 11:30\sPM$/);
    expect(formatDate("2026-06-16T23:30:00Z")).toBe("Jun 16, 2026");
    expect(formatDate("2026-06-16T00:30:00Z")).toBe("Jun 16, 2026");
  });
});
