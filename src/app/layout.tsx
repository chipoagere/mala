import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "next-auth/react";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Mala — eat out, together.",
  description: "Find restaurants, post what you ate, and see where your friends have been.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-cream text-dark">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
