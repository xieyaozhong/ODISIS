import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = "https://xieyaozhong.github.io/ODISIS/";
const socialImage = new URL("og.png", siteUrl).toString();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Odysseus｜互動冒險",
  description:
    "踏上奧德修斯的歸途。你的智謀、人心與眾神之怒，將決定伊薩卡是否仍是家。",
  applicationName: "Odysseus",
  authors: [{ name: "Odysseus" }],
  alternates: { canonical: siteUrl },
  openGraph: {
    title: "Odysseus",
    description: "戰爭結束了。回家，才是考驗。",
    url: siteUrl,
    siteName: "Odysseus",
    locale: "zh_TW",
    type: "website",
    images: [
      {
        url: socialImage,
        width: 1734,
        height: 907,
        alt: "Odysseus — The Long Way Home",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Odysseus",
    description: "戰爭結束了。回家，才是考驗。",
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
