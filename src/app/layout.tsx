import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/components/app-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "TwoTickers — Pick a stock. Beat a stranger.",
  description:
    "One tap matches you with a random player worldwide for a 30-second, 1-minute, 1-hour, or 1-day stock & crypto picking duel. No sign-up required.",
  openGraph: {
    title: "TwoTickers — Pick a stock. Beat a stranger.",
    description:
      "Fast 1v1 stock & crypto picking duels against random strangers worldwide. Call UP or DOWN, beat the tape, collect country flags.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdf6e6" },
    { media: "(prefers-color-scheme: dark)", color: "#16120f" },
  ],
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var saved = localStorage.getItem('twotickers_theme');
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <div className="aurora-bg" aria-hidden="true" />
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
