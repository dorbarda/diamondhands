import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { AppProvider } from "@/components/app-provider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

function resolveMetadataBase(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    return new URL(`https://${process.env.RAILWAY_PUBLIC_DOMAIN}`);
  }
  if (process.env.RAILWAY_STATIC_URL) {
    const raw = process.env.RAILWAY_STATIC_URL;
    return new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  }
  if (process.env.VERCEL_URL) return new URL(`https://${process.env.VERCEL_URL}`);
  if (process.env.FLY_APP_NAME) return new URL(`https://${process.env.FLY_APP_NAME}.fly.dev`);
  if (process.env.NODE_ENV === "production") {
    return new URL("https://diamondhands-production.up.railway.app");
  }
  return new URL("http://localhost:3005");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "DiamondHands — Pick a stock. Hold your nerve.",
  description:
    "One tap matches you with a random rival worldwide for a 30-second, 1-minute, 1-hour, or 1-day stock & crypto duel. Call UP or DOWN, beat the tape, no sign-up.",
  openGraph: {
    title: "DiamondHands — Pick a stock. Hold your nerve.",
    description:
      "Fast 1v1 stock & crypto picking duels against players worldwide. Call UP or DOWN, climb the global board, collect country flags.",
    type: "website",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "DiamondHands — Pick a stock. Hold your nerve.",
    description:
      "Fast 1v1 stock & crypto picking duels against players worldwide.",
    images: ["/api/og"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f2" },
    { media: "(prefers-color-scheme: dark)", color: "#111110" },
  ],
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var saved = localStorage.getItem('diamondhands_theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = saved || (prefersDark ? 'dark' : 'light');
    if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  } catch(e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <div className="floor-wash" aria-hidden="true" />
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
