import { Fraunces, Outfit } from "next/font/google";

import { Navbar } from "@/modules/home/ui/components/navbar";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const body = Outfit({
  subsets: ["latin"],
  variable: "--font-body",
});

interface Props {
  children: React.ReactNode;
}

const Layout = ({ children }: Props) => {
  return (
    <main
      className={`${display.variable} ${body.variable} flex min-h-screen flex-col bg-[#100e0c] text-[#f3ecdf]`}
      style={{ fontFamily: "var(--font-body), sans-serif" }}
    >
      <Navbar />
      <div className="flex flex-1 flex-col">
        {children}
      </div>
    </main>
  );
};

export default Layout;
