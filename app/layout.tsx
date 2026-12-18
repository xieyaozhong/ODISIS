import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = "https://xieyaozhong.github.io/ODISIS/";
const socialImage = new URL("og-v7.jpg", siteUrl).toString();
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Odysseus｜64 幕互動冒險",
  description:
    "踏上 64 幕奧德修斯歸途：管理 0–10 的智謀、人心與神怒，招募 17 名船員，經歷個人事件、多人派遣、衝突與愛情結算。",
  applicationName: "Odysseus",
  authors: [{ name: "Odysseus" }],
  alternates: { canonical: siteUrl },
  icons: {
    icon: [{ url: basePath + "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: basePath + "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: basePath + "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Odysseus",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title: "Odysseus｜64 幕互動冒險",
    description:
      "三值觸及極限就會反噬；招募 17 名船員，派遣不同同伴迎戰危機，讓羈絆與愛情改寫歸途。",
    url: siteUrl,
    siteName: "Odysseus",
    locale: "zh_TW",
    type: "website",
    images: [
      {
        url: socialImage,
        width: 1536,
        height: 1024,
        type: "image/jpeg",
        alt: "Odysseus 船員在風暴海面迎戰巨怪的黑陶剪影",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Odysseus｜64 幕互動冒險",
    description:
      "0–10 三值反噬、17 名船員、12 個個人事件、3 個多人派遣，以及由存活者共同寫成的愛情結算。",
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
