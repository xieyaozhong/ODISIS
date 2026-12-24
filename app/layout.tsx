import type { Metadata, Viewport } from "next";
import { OPENING_DISPLAY, OPENING_TEXT, STORY_DISPLAY, STORY_TEXT } from "./font-ranges";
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
  viewportFit: "cover",
  themeColor: "#090d10",
  colorScheme: "dark",
};

// The game's own fonts (see scripts/build-fonts.mjs). iPhone and iPad have no
// Chinese serif, so the page brings one. The opening page's characters are in
// small files that are fetched right away; the story's load as they are used.
const FONT_FACES = [
  { family: "Odysseus Display", file: "display-opening", range: OPENING_DISPLAY, early: true },
  { family: "Odysseus Display", file: "display", range: STORY_DISPLAY },
  { family: "Odysseus Text", file: "text-opening", range: OPENING_TEXT, early: true },
  { family: "Odysseus Text", file: "text", range: STORY_TEXT },
  { family: "Odysseus Greek", file: "greek-latin", range: "U+20-7e,U+2013,U+2019,U+2212", early: true },
  { family: "Odysseus Greek", file: "greek", range: "U+3b1-3c9" },
];

const fontUrl = (file: string) => `${basePath}/fonts/${file}.woff2`;

const fontStyles = FONT_FACES.map(
  ({ family, file, range }) =>
    `@font-face{font-family:"${family}";src:url("${fontUrl(file)}") format("woff2");font-weight:400;font-style:normal;font-display:swap;unicode-range:${range}}`,
).join("") + `:root{--paper-grain:url("${basePath}/images/paper.webp");--stone:url("${basePath}/images/trials/rock.webp")}`;

// A returning player goes straight back to the voyage; this keeps the title
// page from flashing by while the saved game loads.
const resumeScript = `try{if(JSON.parse(localStorage.getItem("odisis-voyage-v6")).started)document.documentElement.classList.add("resuming")}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: resumeScript }} />
        {FONT_FACES.filter((face) => face.early).map(({ file }) => (
          <link key={file} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={fontUrl(file)} />
        ))}
        <style dangerouslySetInnerHTML={{ __html: fontStyles }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
