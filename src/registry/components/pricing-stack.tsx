"use client";

import { displayType, kickerStyle, sectionShell } from "./theme-style";

export function PricingStack({
  kicker,
  title,
  plans,
}: {
  kicker: string;
  title: string;
  plans: { name: string; price: string; detail: string; featured: boolean; features: string[] }[];
}) {
  return (
    <section id="pricing" style={sectionShell}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <p style={kickerStyle}>{kicker}</p>
        <h2 style={{ ...displayType, fontSize: "clamp(2.4rem, 5vw, 4.2rem)", margin: "0.7rem 0 1.6rem" }}>{title}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12, alignItems: "stretch" }}>
          {plans.map((plan) => (
            <article
              key={plan.name}
              style={{
                borderRadius: 28,
                padding: "1.4rem",
                background: plan.featured ? "var(--ov-brand)" : "var(--ov-card)",
                color: plan.featured ? "var(--ov-brand-fg)" : "inherit",
                border: "1px solid var(--ov-border)",
                transform: plan.featured ? "translateY(-8px)" : undefined,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 14, letterSpacing: "0.16em", textTransform: "uppercase" }}>{plan.name}</h3>
              <p style={{ ...displayType, fontSize: "3rem", marginTop: "0.8rem" }}>{plan.price}</p>
              <p style={{ lineHeight: 1.45, minHeight: 48 }}>{plan.detail}</p>
              <ul style={{ padding: 0, margin: "1rem 0 0", listStyle: "none", display: "grid", gap: 8 }}>
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
