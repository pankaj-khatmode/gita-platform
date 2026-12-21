import type { Metadata, Viewport } from "next";
import "./globals.css";
import { inter, notoDeva, sourceSerif } from "./fonts";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Bhagavad Gītā — श्रीमद्भगवद्गीता", template: "%s · Bhagavad Gītā" },
  description:
    "Read all 18 chapters and 700 verses of the Bhagavad Gita in Sanskrit with transliteration, Marathi and English study aids, word meanings, topics, quizzes and an AI study assistant.",
  openGraph: { type: "website", siteName: "Bhagavad Gītā" },
};

export const viewport: Viewport = { themeColor: "#1b2a4a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable} ${notoDeva.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a href="#main" className="skip-link">Skip to content</a>
        <SiteHeader />
        <main id="main" className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
