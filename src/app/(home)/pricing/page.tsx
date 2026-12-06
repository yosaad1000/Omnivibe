"use client";

import Link from "next/link";
import { dark } from "@clerk/themes";
import { PricingTable } from "@clerk/nextjs";

import { useCurrentTheme } from "@/hooks/use-current-theme";

const Page = () => {
  const currentTheme = useCurrentTheme();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col px-4 pb-24">
      <section className="space-y-6 pt-32">
        <p className="text-xs uppercase tracking-[0.28em] text-[#e7a27a]">Pricing</p>
        <h1 className="text-5xl text-[#f6efe6]" style={{ fontFamily: "var(--font-display), serif" }}>
          Ten tries. Then Pro.
        </h1>
        <p className="text-[#f3ecdf]/75">
          Free accounts get 10 generations every 30 days. Pro gets 100. A failed generation returns the credit.
          Template prompts are planned from the library without a model call.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <article className="rounded-2xl border border-white/10 p-4">
            <h2 className="text-lg">Free</h2>
            <p className="mt-2 text-sm text-[#f3ecdf]/70">10 credits / 30 days. Published pages keep a small Omnivibe badge.</p>
          </article>
          <article className="rounded-2xl border border-[#e7a27a]/40 p-4">
            <h2 className="text-lg">Pro</h2>
            <p className="mt-2 text-sm text-[#f3ecdf]/70">100 credits / 30 days. Publishing removes the badge.</p>
          </article>
        </div>
        <div className="rounded-2xl bg-white p-2 text-black">
          <PricingTable
            appearance={
              currentTheme === "dark"
                ? { ...dark, elements: { cardBox: "border! shadow-none! rounded-lg!" } }
                : { elements: { cardBox: "border! shadow-none! rounded-lg!" } }
            }
          />
        </div>
        <p className="text-sm text-[#f3ecdf]/60">
          The numbers above are what this app enforces. Match them in the Clerk Billing plan copy.{" "}
          <Link href="/gallery" className="text-[#e7a27a]">See the gallery first.</Link>
        </p>
      </section>
    </div>
  );
};

export default Page;
