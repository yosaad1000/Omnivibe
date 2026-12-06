"use client";

import Link from "next/link";
import Image from "next/image";
import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";

import { cn } from "@/lib/utils";
import { useScroll } from "@/hooks/use-scroll";
import { Button } from "@/components/ui/button";
import { UserControl } from "@/components/user-control";

export const Navbar = () => {
  const isScrolled = useScroll();

  return (
    <nav
      className={cn(
        "p-4 fixed top-0 left-0 right-0 z-50 transition-all duration-200 border-b border-transparent text-[#f3ecdf]",
        isScrolled && "bg-[#100e0c]/90 border-white/10 backdrop-blur-md"
      )}
    >
      <div className="max-w-6xl mx-auto w-full flex justify-between items-center gap-4">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/logo.svg" alt="Omnivibe" width={28} height={28} />
          <span className="font-semibold text-lg tracking-tight">Omnivibe</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/gallery" className="text-sm text-[#f3ecdf]/80 hover:text-[#f3ecdf]">Gallery</Link>
          <Link href="/pricing" className="text-sm text-[#f3ecdf]/80 hover:text-[#f3ecdf]">Pricing</Link>
          <Show when="signed-out">
            <div className="flex gap-2">
              <SignUpButton>
                <Button variant="outline" size="sm" className="border-white/20 bg-transparent text-[#f3ecdf] hover:bg-white/10">
                  Sign up
                </Button>
              </SignUpButton>
              <SignInButton>
                <Button size="sm" className="bg-[#e7a27a] text-[#1a120c] hover:bg-[#f0b894]">
                  Sign in
                </Button>
              </SignInButton>
            </div>
          </Show>
          <Show when="signed-in">
            <UserControl showName />
          </Show>
        </div>
      </div>
    </nav>
  );
};
