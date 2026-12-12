import type { Metadata } from "next";

const socialPreview = {
  url: "/social-preview.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "CandleLab Interactive Candlestick Editor with a synthetic candlestick chart, an editable forecast candle, and OHLC controls.",
};

export function createPageMetadata(path: `/${string}`, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "CandleLab",
      title,
      description,
      url: path,
      images: [socialPreview],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialPreview],
    },
  };
}
