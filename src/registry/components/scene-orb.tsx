"use client";

import { useEffect, useRef, useState } from "react";
import { displayType, kickerStyle, sectionShell } from "./theme-style";
import { usePrefersReducedMotion } from "./use-reduced-motion";

type FiberModule = typeof import("@react-three/fiber");

function Poster({ title, caption }: { title: string; caption: string }) {
  return (
    <div style={{ minHeight: 460, display: "grid", placeItems: "center", position: "relative" }}>
      <div
        aria-hidden
        style={{
          width: "min(46vw, 280px)",
          aspectRatio: "1",
          borderRadius: "42% 58% 48% 52%",
          background: "radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--ov-brand) 80%, white), var(--ov-brand) 42%, transparent 70%)",
        }}
      />
      <div style={{ position: "absolute", left: 0, bottom: 0, maxWidth: 360 }}>
        <h3 style={{ ...displayType, fontSize: "2rem" }}>{title}</h3>
        <p style={{ color: "var(--ov-muted-fg)" }}>{caption}</p>
      </div>
    </div>
  );
}

function OrbCanvas({ fiber, color }: { fiber: FiberModule; color: string }) {
  const { Canvas, useFrame } = fiber;

  function Spinning() {
    const ref = useRef<import("three").Mesh>(null);
    useFrame((_, delta) => {
      if (!ref.current) return;
      ref.current.rotation.y += delta * 0.35;
      ref.current.rotation.x += delta * 0.12;
    });
    return (
      <mesh ref={ref}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial color={color} roughness={0.34} metalness={0.12} flatShading />
      </mesh>
    );
  }

  return (
    <Canvas camera={{ position: [0, 0, 3.5], fov: 42 }} dpr={[1, 1.5]} style={{ height: 460 }}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[2.5, 2, 2]} intensity={1.7} />
      <Spinning />
    </Canvas>
  );
}

export function SceneOrb({
  kicker,
  title,
  caption,
}: {
  kicker: string;
  title: string;
  caption: string;
}) {
  const root = useRef<HTMLElement>(null);
  const reduce = usePrefersReducedMotion();
  const [narrow, setNarrow] = useState(false);
  const [fiber, setFiber] = useState<FiberModule | null>(null);
  const [color, setColor] = useState("#c4562a");

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!root.current) return;
    const value = getComputedStyle(root.current).getPropertyValue("--ov-brand").trim();
    if (value) setColor(value);
  }, []);

  useEffect(() => {
    if (reduce || narrow) return;
    let dead = false;
    import("@react-three/fiber").then((mod) => {
      if (!dead) setFiber(mod);
    }).catch(() => setFiber(null));
    return () => {
      dead = true;
    };
  }, [reduce, narrow]);

  const still = reduce || narrow || !fiber;

  return (
    <section id="scene" ref={root} style={sectionShell}>
      <div style={{ maxWidth: 1120, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "2rem", alignItems: "center" }}>
        <div>
          <p style={kickerStyle}>{kicker}</p>
          <h2 style={{ ...displayType, fontSize: "clamp(2.4rem, 5vw, 4.2rem)", marginTop: "0.7rem" }}>{title}</h2>
          <p style={{ color: "var(--ov-muted-fg)", maxWidth: 380 }}>{caption}</p>
        </div>
        {still ? <Poster title={title} caption={narrow ? "The solid rests on a small screen." : caption} /> : <OrbCanvas fiber={fiber} color={color} />}
      </div>
    </section>
  );
}
