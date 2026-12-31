import type { Metadata } from "next";
import { Barlow_Condensed, Inter, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { VolleyStoreProvider } from "@/lib/data/store";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VolleyScore Arena — Live Volleyball Scoring & Tournament Management",
  description:
    "Energetic varsity sports-club live volleyball scoreboard, FIVB 6-position rotation tracker, toss & timeout manager, round-robin pools, standings, QR spectator view, and knockout brackets.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${barlowCondensed.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="font-sans min-h-screen bg-arena-900 text-chalk selection:bg-volt/30 selection:text-volt">
        <VolleyStoreProvider>
          <AppShell>{children}</AppShell>
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              className:
                "!bg-arena-850 !border !border-arena-700 !text-chalk !shadow-xl !rounded-2xl",
            }}
          />
        </VolleyStoreProvider>
      </body>
    </html>
  );
}
