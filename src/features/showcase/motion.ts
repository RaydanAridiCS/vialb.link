import type { CSSProperties } from "react";

/**
 * Everything in the kit moves with one number, the CSS variable `--p`, from 0 (nothing there yet) to 1 (in place).
 * At the top of a page a CSS animation moves it once (`play-in` in globals.css), without any JavaScript; further down
 * `Scene` moves it as people scroll (features/marketing/components/scene.tsx). In a video the frame decides: pass
 * `progress` and the same markup draws that moment, so one frame always looks the same.
 */
export function progressStyle(progress?: number): CSSProperties {
  return progress === undefined ? {} : ({ "--p": clamp01(progress) } as CSSProperties);
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** The part of the sequence between two moments as its own 0 to 1, for text that has to change with it. */
export function part(progress: number, from: number, to: number): number {
  return clamp01((progress - from) / (to - from));
}

/** The same in CSS, at an even pace. */
export function steady(from: number, to: number): string {
  return `clamp(0, (var(--p, 1) - ${round(from)}) / ${round(to - from)}, 1)`;
}

/** The same in CSS, quick at first and settling softly. */
export function eased(from: number, to: number): string {
  return `(1 - pow(1 - ${steady(from, to)}, 3))`;
}

/**
 * How far a piece of the stage moves with the page and the mouse, in pixels: more for what lies closer. `StageDepth`
 * sets the numbers; without it nothing moves.
 */
export function depth(scroll: number, mouse: number): CSSProperties {
  return {
    translate: `calc(var(--mx, 0) * ${mouse}px) calc(var(--drift, 0) * ${scroll}px + var(--my, 0) * ${mouse}px)`,
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Arrives from an offset (any CSS lengths) while fading in, and ends at `rotate` degrees. */
export function arrive(
  from: number,
  to: number,
  { x = "0px", y = "0px", rotate = 0 }: { x?: string; y?: string; rotate?: number } = {},
): CSSProperties {
  const t = eased(from, to);
  return {
    opacity: steady(from, from + (to - from) * 0.45),
    transform: `translate(calc((1 - ${t}) * ${x}), calc((1 - ${t}) * ${y}))${rotate ? ` rotate(${rotate}deg)` : ""}`,
  };
}
