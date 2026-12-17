import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Scene } from "@/features/marketing/components/scene";

type Report = (
  entries: { isIntersecting: boolean; boundingClientRect: { top: number; height: number } }[],
) => void;

let report: Report;
const disconnect = vi.fn();
let calm = false;

beforeEach(() => {
  calm = false;
  disconnect.mockReset();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: Report) {
        report = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.stubGlobal("matchMedia", () => ({ matches: calm }));
  window.innerHeight = 800;
});
afterEach(() => vi.unstubAllGlobals());

const seen = (isIntersecting: boolean, top: number, height = 300) =>
  act(() => report([{ isIntersecting, boundingClientRect: { top, height } }]));
const scene = () => screen.getByText("Report").parentElement as HTMLElement;

describe("a scene", () => {
  it("waits below the window and plays once when it is reached", () => {
    render(
      <Scene>
        <p style={{ opacity: "var(--p, 1)" }}>Report</p>
      </Scene>,
    );
    expect(scene().dataset.scene).toBeUndefined();
    seen(false, 2000);
    expect(scene().dataset.scene).toBe("wait");
    seen(true, 600);
    expect(scene().dataset.scene).toBe("play");
    expect(disconnect).toHaveBeenCalled();
  });

  it("never hides something that was already on the screen", () => {
    render(
      <Scene>
        <p style={{ opacity: "var(--p, 1)" }}>Report</p>
      </Scene>,
    );
    seen(true, 100);
    expect(scene().dataset.scene).toBeUndefined();
    expect(disconnect).toHaveBeenCalled();
  });

  it("also leaves alone what shows at the lower edge, where hiding it would be seen", () => {
    render(
      <Scene>
        <p style={{ opacity: "var(--p, 1)" }}>Report</p>
      </Scene>,
    );
    seen(false, 780);
    expect(scene().dataset.scene).toBeUndefined();
  });

  it("follows the scroll position, at once when it comes near", () => {
    render(
      <Scene follow={{ from: 0.9, to: 0.4 }}>
        <p style={{ opacity: "var(--p, 1)" }}>Report</p>
      </Scene>,
    );
    vi.spyOn(scene(), "getBoundingClientRect").mockReturnValue({ top: 520 } as DOMRect);
    seen(true, 520);
    // 520 of 800 is 0.65: half way from 0.9 to 0.4.
    expect(screen.getByText("Report").style.getPropertyValue("--p")).toBe("0.5000");
    expect(scene().getAttribute("style")).toBeNull();
  });

  it("leaves everything in place for people who asked for less motion", () => {
    calm = true;
    render(
      <Scene follow={{ from: 0.9, to: 0.4 }}>
        <p style={{ opacity: "var(--p, 1)" }}>Report</p>
      </Scene>,
    );
    expect(screen.getByText("Report").style.getPropertyValue("--p")).toBe("");
    expect(scene().dataset.scene).toBeUndefined();
  });
});
