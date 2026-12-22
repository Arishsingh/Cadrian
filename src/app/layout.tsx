import type { Metadata } from "next";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/inter";
import ClickSound from "@/components/ClickSound";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Opportunity Finder",
  description: "See where AI could save a business time first.",
  // Safari remembers tab icons by address. Rename the file if the logo ever changes.
  icons: { icon: { url: "/cadrian-tab.png", type: "image/png", sizes: "180x180" }, apple: "/cadrian-tab.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full">
        {children}
        <ClickSound />
      </body>
    </html>
  );
}
