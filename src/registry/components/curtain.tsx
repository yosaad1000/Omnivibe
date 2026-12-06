"use client";

import { useState } from "react";
import { usePrefersReducedMotion } from "./use-reduced-motion";

export function Curtain() {
  // Panels are not :last-child because the style tag follows them.
  const reduce = usePrefersReducedMotion();
  const [done, setDone] = useState(reduce);
  if (done) return null;

  return (
    <div aria-hidden className="ov-curtain" onAnimationEnd={() => setDone(true)}>
      <i className="ov-curtain-top" />
      <i className="ov-curtain-bottom" />
      <style>{`
        .ov-curtain { position: fixed; inset: 0; z-index: 40; display: grid; grid-template-rows: 1fr 1fr; pointer-events: none; }
        .ov-curtain i { display: block; background: var(--ov-fg); }
        .ov-curtain-top { transform-origin: top; animation: ov-curtain-up 0.9s 0.05s cubic-bezier(.7,0,.2,1) both; }
        .ov-curtain-bottom { animation: ov-curtain-down 0.9s 0.05s cubic-bezier(.7,0,.2,1) both; }
        @keyframes ov-curtain-up { to { transform: scaleY(0); } }
        @keyframes ov-curtain-down { to { transform: translateY(100%); } }
        @media (prefers-reduced-motion: reduce) { .ov-curtain { display: none; } }
      `}</style>
    </div>
  );
}
