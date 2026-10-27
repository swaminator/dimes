import type { Metadata } from "next";
import { Bungee, Geist, Geist_Mono, Press_Start_2P } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Arcade display type for headings, logo and buttons.
const bungee = Bungee({
  variable: "--font-bungee",
  weight: "400",
  subsets: ["latin"],
});

// Pixel type for scoreboards, prices and the LED ticker.
const pressStart = Press_Start_2P({
  variable: "--font-press-start",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Dimes", template: "%s · Dimes" },
  description: "Monthly fantasy basketball with a falling-price draft.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${bungee.variable} ${pressStart.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <div className="isolate flex flex-1 flex-col">
          <SiteHeader />
          <main className="flex flex-1 flex-col">{children}</main>
        </div>
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 scanlines" />
      </body>
    </html>
  );
}
