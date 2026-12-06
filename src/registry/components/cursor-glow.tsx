"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./use-reduced-motion";

export function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();

  useEffect(() => {
    if (reduce) return;
    const node = ref.current;
    if (!node) return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (!fine) return;
    const move = (event: PointerEvent) => {
      node.style.transform = `translate3d(${event.clientX - 140}px, ${event.clientY - 140}px, 0)`;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduce]);

  if (reduce) return null;

  return (
    <div
      ref={ref}
      aria-hidden
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        width: 280,
        height: 280,
        borderRadius: "50%",
        pointerEvents: "none",
        zIndex: 5,
        background: "color-mix(in srgb, var(--ov-brand) 28%, transparent)",
        filter: "blur(36px)",
      }}
    />
  );
}
