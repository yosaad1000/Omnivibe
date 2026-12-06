"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { CursorGlow } from "./cursor-glow";
import { Curtain } from "./curtain";
import { MadeWith } from "./made-with";
import { fontHref, shellStyle, type GlobalConfig, type ThemeTokens } from "./theme-style";

export function SiteShell({
  theme,
  globalConfig,
  embed = false,
  badgeHref = "/",
  children,
}: {
  theme: ThemeTokens;
  globalConfig: GlobalConfig;
  embed?: boolean;
  badgeHref?: string;
  children: ReactNode;
}) {
  const smooth = !embed && globalConfig.smoothScroll === "lenis";
  const showCursor = !embed && globalConfig.cursor === "glow";
  const showCurtain = !embed && globalConfig.pageTransition === "curtain";
  const showBadge = !embed && globalConfig.badge;

  useEffect(() => {
    if (!smooth) return;
    let dead = false;
    let frame = 0;
    let destroy: (() => void) | undefined;
    (async () => {
      const { default: Lenis } = await import("lenis");
      if (dead) return;
      const lenis = new Lenis({ lerp: 0.085 });
      const loop = (time: number) => {
        lenis.raf(time);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      destroy = () => lenis.destroy();
    })();
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      destroy?.();
    };
  }, [smooth]);

  return (
    <div style={shellStyle(theme)}>
      <link rel="stylesheet" href={fontHref(theme.fonts.display, theme.fonts.body)} />
      {showCurtain ? <Curtain /> : null}
      {showCursor ? <CursorGlow /> : null}
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
      {showBadge ? <MadeWith href={badgeHref} /> : null}
      <style>{`
        a:focus-visible, button:focus-visible { outline: 2px solid var(--ov-brand); outline-offset: 3px; }
        ${embed ? "#top { padding: 1.4rem 1.2rem 0.4rem; } #top h1 { font-size: clamp(2.1rem, 4vw, 3.4rem) !important; }" : ""}
      `}</style>
    </div>
  );
}
