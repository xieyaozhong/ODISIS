import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = "https://xieyaozhong.github.io/ODISIS/";
const socialImage = new URL("og-v6.png", siteUrl).toString();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Odysseus｜70 幕互動冒險",
  description:
    "踏上 70 幕奧德修斯歸途：管理 0–10 的智謀、人心與神怒，招募 17 名船員，處理貨艙、備糧、多人岔歌與七種結局。",
  applicationName: "Odysseus",
  authors: [{ name: "Odysseus" }],
  alternates: { canonical: siteUrl },
  openGraph: {
    title: "Odysseus｜70 幕互動冒險",
    description:
      "三值觸及極限就會反噬；招募 17 名船員，讓羈絆、愛情、備糧與貨艙壓力一起改寫歸途。",
    url: siteUrl,
    siteName: "Odysseus",
    locale: "zh_TW",
    type: "website",
    images: [
      {
        url: socialImage,
        width: 1536,
        height: 1024,
        alt: "Odysseus 船員在風暴海面迎戰巨怪的黑陶剪影",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Odysseus｜70 幕互動冒險",
    description:
      "0–10 三值反噬、17 名船員、12 個個人事件、5 段多人岔歌，以及由存活者共同寫成的愛情結算。",
    images: [socialImage],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090c0f",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
