"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/**
 * Picks up what somebody typed before the page came alive, which happens on slow phones: the browser keeps the text in
 * the field, but React never tells the component about it. Give the ref to the field.
 */
export function useEarlyInput(onFound: (value: string) => void) {
  const field = useRef<HTMLInputElement>(null);
  const found = useEffectEvent(onFound);
  useEffect(() => {
    const typed = field.current?.value;
    if (typed) found(typed);
  }, []);
  return field;
}
