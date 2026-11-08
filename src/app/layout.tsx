import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { ChatWidget } from "@/components/chat/chat-widget";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Mala — find food you can trust",
  description:
    "Mala helps you find halal-aware restaurants worth the trip, vetted in person before they ever show up on the map.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-cream text-dark">
        {children}
        <ChatWidget />
      </body>
    </html>
  );
}
