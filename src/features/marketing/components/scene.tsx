"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/** What is drawn with `--p` says so in its own style. The stylesheet finds it the same way. */
const PIECES = '[style*="var(--p,"]';

function setAll(elements: readonly HTMLElement[], property: string, value: number) {
  for (const element of elements) element.style.setProperty(property, value.toFixed(4));
}

/**
 * Moves the pieces of the showcase kit while a page is read. Each piece is drawn from one number, `--p` (see
 * features/showcase/motion.ts); this only decides when that number changes. Until the script runs, without it, and for
 * people who asked for less motion, everything is simply in place.
 */
export function Scene({
  as: Tag = "div",
  follow,
  target = PIECES,
  property = "--p",
  className,
  style,
  children,
}: {
  as?: "div" | "li" | "ul";
  /**
   * Ties the number to scrolling: 0 when the top of this element is at `from`, 1 when it is at `to`, both as parts of
   * the window's height. Left out, the scene plays once, when it comes into view.
   */
  follow?: { from: number; to: number };
  /** The elements inside that the number is set on: by default the ones drawn with it. */
  target?: string;
  property?: `--${string}`;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const from = follow?.from;
  const to = follow?.to;

  useEffect(() => {
    const element = ref.current;
    if (!element || !motionWelcome()) return;
    if (from === undefined || to === undefined) return playOnce(element);
    const pieces = [...element.querySelectorAll<HTMLElement>(target)];
    return followScroll(
      element,
      () => (from - element.getBoundingClientRect().top / window.innerHeight) / (from - to),
      (value) => setAll(pieces, property, value),
      (near) => pieces.forEach((one) => (one.style.willChange = near ? "transform" : "")),
    );
  }, [from, to, target, property]);

  return (
    // @ts-expect-error -- one ref for the three kinds of element this can be
    <Tag ref={ref} className={className} style={style}>
      {children}
    </Tag>
  );
}

/**
 * Depth for the stage at the top of the page: its pieces drift apart a little as the page scrolls (`--drift`) and lean
 * towards the mouse (`--mx`, `--my`). Only with a mouse: on a small screen it is hardly seen and not worth the work.
 */
export function StageDepth({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || !motionWelcome()) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const pieces = [...element.querySelectorAll<HTMLElement>('[style*="var(--drift,"]')];
    const stopScroll = followScroll(
      element,
      () => window.scrollY / window.innerHeight,
      (value) => setAll(pieces, "--drift", value),
      (near) => pieces.forEach((one) => (one.style.willChange = near ? "translate" : "")),
    );
    const x = glide((value) => setAll(pieces, "--mx", value));
    const y = glide((value) => setAll(pieces, "--my", value));
    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      x.to(((event.clientX - box.left) / box.width) * 2 - 1);
      y.to(((event.clientY - box.top) / box.height) * 2 - 1);
    };
    const leave = () => {
      x.to(0);
      y.to(0);
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      stopScroll();
      x.stop();
      y.stop();
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <div ref={ref}>{children}</div>;
}

function motionWelcome(): boolean {
  return (
    typeof IntersectionObserver !== "undefined" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** As long as `[data-scene="play"]` in globals.css. */
const PLAY_MS = 2200;

/** Waits at the beginning while below the window, and plays when about a fifth of the window has gone past its top. */
function playOnce(element: HTMLElement): () => void {
  let first = true;
  let end: ReturnType<typeof setTimeout> | undefined;
  const play = () => {
    element.dataset.scene = "play";
    // Everything is in place then, and needs nothing from here any more.
    end = setTimeout(() => delete element.dataset.scene, PLAY_MS + 300);
  };
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry) return;
      if (entry.isIntersecting) {
        // In view from the start: it has been seen in place, so it stays that way.
        if (!first) play();
        observer.disconnect();
      } else if (first) {
        // A part the browser has not laid out yet (`render-later`) has no size, and is out of view.
        const { height, top } = entry.boundingClientRect;
        if (height > 0 && top < window.innerHeight) observer.disconnect();
        else element.dataset.scene = "wait";
      }
      first = false;
    },
    { rootMargin: "0px 0px -20% 0px" },
  );
  observer.observe(element);
  return () => {
    observer.disconnect();
    clearTimeout(end);
    delete element.dataset.scene;
  };
}

/** Calls `set` with a number from 0 to 1 that glides after the scroll position, only while the element is near. */
function followScroll(
  element: HTMLElement,
  read: () => number,
  set: (value: number) => void,
  onNear: (near: boolean) => void,
): () => void {
  const value = glide(set);
  let near = false;
  const update = () => {
    if (near) value.to(Math.min(1, Math.max(0, read())));
  };
  const observer = new IntersectionObserver(
    ([entry]) => {
      const was = near;
      near = entry?.isIntersecting ?? false;
      if (near !== was) onNear(near);
      // Just outside the window, so the jump to where it belongs is not seen.
      if (near && !was) value.jump(Math.min(1, Math.max(0, read())));
    },
    { rootMargin: "20% 0px 20% 0px" },
  );
  observer.observe(element);
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    value.stop();
  };
}

/** How long a value takes to cover most of the way to where it is sent, in milliseconds. */
const GLIDE_MS = 110;

/** A number that moves softly to wherever it is sent, and costs nothing once it has arrived. */
function glide(set: (value: number) => void) {
  let current = 0;
  let goal = 0;
  let frame = 0;
  let last = 0;
  const step = (now: number) => {
    current += (goal - current) * (1 - Math.exp(-Math.min(64, now - last) / GLIDE_MS));
    last = now;
    if (Math.abs(goal - current) < 0.0005) current = goal;
    set(current);
    frame = current === goal ? 0 : requestAnimationFrame(step);
  };
  return {
    to(value: number) {
      goal = value;
      if (frame || goal === current) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    },
    jump(value: number) {
      cancelAnimationFrame(frame);
      frame = 0;
      current = goal = value;
      set(value);
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
