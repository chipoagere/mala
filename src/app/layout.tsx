import type { Metadata, Viewport } from "next";
import { Inter, Playwrite_AU_SA } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { Analytics } from "@vercel/analytics/next";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  adjustFontFallback: false,
});

// Playwrite AU (SA) only ships weights up to 400 — there's no native bold cut
// — so the "mala" wordmark's bold look comes from font-weight: 700 in
// globals.css faux-bolding this weight.
const playwriteAuSa = Playwrite_AU_SA({
  variable: "--font-playwrite-au",
  weight: "400",
});

export const metadata: Metadata = {
  title: "Mala — eat out, together.",
  description: "Find restaurants, post what you ate, and see where your friends have been.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mala",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#1a1a1a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${playwriteAuSa.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-cream text-dark">
        <SessionProvider>{children}</SessionProvider>
        <Analytics />
      </body>
    </html>
  );
}
