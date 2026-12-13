import type { Metadata } from "next";
import Link from "next/link";
import { Atkinson_Hyperlegible, Bricolage_Grotesque, Charis_SIL } from "next/font/google";
import "./globals.css";

const body = Atkinson_Hyperlegible({ variable: "--font-body", subsets: ["latin"], weight: ["400", "700"] });
const heading = Bricolage_Grotesque({ variable: "--font-heading", subsets: ["latin"], weight: ["500", "700", "800"] });
const phonetic = Charis_SIL({ variable: "--font-phonetic", subsets: ["latin", "latin-ext"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "AccentTrainer",
  description: "Practice English pronunciation one sound at a time.",
};

const NAV = [
  { href: "/", label: "Practice" },
  { href: "/courses", label: "Courses" },
  { href: "/profile", label: "Profile" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} ${phonetic.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line">
          <div className="mx-auto flex min-h-16 w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
            <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-secondary-200 font-ipa text-xl font-bold text-white">
                ð
              </span>
              AccentTrainer
            </Link>
            <nav className="ml-auto flex items-center gap-1 text-sm font-bold">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-ink-soft hover:bg-line/50 hover:text-ink">
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-8 pb-16">{children}</main>
      </body>
    </html>
  );
}
