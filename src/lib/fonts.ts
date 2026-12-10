import { Geist, Geist_Mono, Noto_Sans_Thai } from "next/font/google";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

/**
 * Thai glyphs. Geist has no Thai coverage, so without this each OS picked its own
 * fallback (Tahoma, Leelawadee, Thonburi…). Chained after Geist in Tailwind `font-sans`,
 * so Latin text keeps Geist and only Thai codepoints use Noto (unicode-range).
 * `preload: false`: English pages never download it; Thai pages fetch it once the
 * CSS is parsed, with a size-adjusted fallback to avoid layout shift on swap.
 */
const notoSansThai = Noto_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai"],
  display: "swap",
  preload: false,
});

export const rootFontClassName = `${geistSans.variable} ${geistMono.variable} ${notoSansThai.variable}`;
