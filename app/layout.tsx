import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";

export const metadata: Metadata = {
  title: "World of Paths — Family Tree",
  openGraph: { title: "World of Paths — Family Tree", description: "Grow your family tree as a glowing World of Paths.", type: "website" },
  description: "Grow your family tree as a glowing World of Paths. Sign in with Google, add generations as branches, and share with family — view-only or editor, you decide.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen flex-col overflow-x-clip font-sans">
        <Nav />
        <main className="min-w-0 flex-1">{children}</main>
        <footer className="border-t border-border/60 py-8">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 text-sm text-muted-foreground">
            <span>🌌 World of Paths — Family Tree</span>
            <span className="ml-auto">Every family is a world. Grow yours.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
