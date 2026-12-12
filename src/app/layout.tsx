import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "CandleLab | Interactive Candlestick Editor";
const description = "Explore synthetic OHLCV charts, place candlestick patterns, and edit the next candle directly on the chart or with synchronized price controls.";

export const metadata: Metadata = {
  applicationName: "CandleLab",
  title,
  description,
  openGraph: {
    type: "website",
    siteName: "CandleLab",
    title,
    description,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
