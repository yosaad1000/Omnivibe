import Image from "next/image";
import Link from "next/link";
import { BoxIcon, Code2Icon, DownloadIcon, LayersIcon, ShieldCheckIcon, SparklesIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BUILDER_FEATURES } from "@/modules/home/constants";
import { ProjectForm } from "@/modules/home/ui/components/project-form";
import { ProjectsList } from "@/modules/home/ui/components/projects-list";

const FEATURE_ICONS = [BoxIcon, LayersIcon, ShieldCheckIcon, DownloadIcon] as const;

const Page = () => {
  return (
    <div className="flex flex-col max-w-5xl mx-auto w-full pb-20 space-y-16">
      <section className="space-y-6 pt-[13vh] 2xl:pt-36">
        <div className="flex flex-col items-center gap-3">
          <Image
            src="/logo.svg"
            alt="Omnivibe"
            width={48}
            height={48}
            className="hidden md:block"
          />
          <Badge
            variant="outline"
            className="gap-1.5 px-3 py-1 border-primary/30 bg-primary/5 text-primary"
          >
            <SparklesIcon className="size-3.5" />
            End-to-End 3D Websites Maker
          </Badge>
        </div>

        <div className="space-y-3 text-center">
          <h1 className="text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight">
            Turn prompts into interactive{" "}
            <span className="text-primary">3D websites</span>
          </h1>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            Describe your vision or pick a curated 3D preset. Omnivibe generates
            complete Next.js, Three.js, React Three Fiber, and Framer Motion
            websites with live sandbox previews and source code you own.
          </p>
        </div>

        <div className="max-w-3xl mx-auto w-full pt-2">
          <ProjectForm />
        </div>
      </section>

      <ProjectsList />

      <section className="space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
            Built for genuine WebGL experiences
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-xl mx-auto">
            Every generated project is structured as a modular, responsive
            Next.js application—not a static mockup.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BUILDER_FEATURES.map((feature, index) => {
            const Icon = FEATURE_ICONS[index] ?? Code2Icon;
            return (
              <Card key={feature.title} className="shadow-none bg-card/80">
                <CardHeader className="space-y-2">
                  <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Icon className="size-4.5" />
                  </div>
                  <CardTitle className="text-base">{feature.title}</CardTitle>
                  <CardDescription className="text-xs leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border bg-card/80 p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg md:text-xl font-semibold">
            Ready to ship your generated 3D code?
          </h3>
          <p className="text-sm text-muted-foreground">
            Start free with 2 credits every 30 days. Upgrade once to Pro for 100
            credits and 1-click full ZIP project export.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Button asChild variant="outline">
            <Link href="/pricing">View Pricing</Link>
          </Button>
        </div>
      </section>
    </div>
  );
};

export default Page;
