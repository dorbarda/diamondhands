import { countryCodeToFlag } from "@/lib/countries";
import { computeBpsSpread, formatReturnPct } from "@/lib/scoring";
import type { Direction, PriceSource, Timeframe } from "@/lib/types";

export interface ShareCardInput {
  timeframe: Timeframe;
  priceSource?: PriceSource;
  replayTapeLabel?: string | null;
  myHandle?: string;
  myCountry: string;
  mySymbol: string;
  myDirection: Direction;
  myReturnPct: number;
  myPoints?: number;
  myElo?: number;
  oppHandle?: string;
  oppCountry: string;
  oppSymbol: string;
  oppDirection: Direction;
  oppReturnPct: number;
  outcome: "me" | "opponent" | "draw";
  pointsDelta: number;
  streak: number;
  inviteUrl?: string;
}

export function getWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function getXShareUrl(text?: string, url?: string): string {
  const params = new URLSearchParams();
  if (text) params.set("text", text);
  if (url) params.set("url", url);
  return `https://x.com/intent/tweet?${params.toString()}`;
}

export function getTelegramShareUrl(text: string, url: string): string {
  const params = new URLSearchParams({ url, text });
  return `https://t.me/share/url?${params.toString()}`;
}

export function formatShareText(input: ShareCardInput): string {
  const myFlag = countryCodeToFlag(input.myCountry);
  const oppFlag = countryCodeToFlag(input.oppCountry);
  const myArrow = input.myDirection === "up" ? "▲" : "▼";
  const oppArrow = input.oppDirection === "up" ? "▲" : "▼";
  const myName = input.myHandle || "You";
  const oppName = input.oppHandle || "Rival";
  const spread = Math.abs(computeBpsSpread(input.myReturnPct, input.oppReturnPct));

  const headline =
    input.outcome === "me"
      ? `💎 ${myName} won +${input.pointsDelta} pt${input.pointsDelta > 1 ? "s" : ""} (+${spread} bps)`
      : input.outcome === "opponent"
        ? `💀 ${oppName} edged ${myName} by ${spread} bps`
        : `🤝 Draw vs ${oppName} (0 pts)`;

  const scorePart =
    typeof input.myPoints === "number"
      ? ` · Score: ${input.myPoints >= 0 ? "+" : ""}${input.myPoints} pts`
      : "";
  const streakPart = input.streak >= 2 ? ` · 🔥 ${input.streak} streak` : "";
  const linkPart = input.inviteUrl ? `\nBeat this pick → ${input.inviteUrl}` : "";

  return [
    `DiamondHands 💎 ${input.timeframe} Duel`,
    `${myFlag} ${myName}: $${input.mySymbol} ${myArrow} ${formatReturnPct(input.myReturnPct)}  vs  ${oppFlag} ${oppName}: $${input.oppSymbol} ${oppArrow} ${formatReturnPct(input.oppReturnPct)}`,
    `${headline}${scorePart}${streakPart}${linkPart}`,
  ].join("\n");
}

export function formatDailySpoilerFreeShareText(params: {
  dateKey: string;
  emojiGrid: string;
  dailyStreak: number;
  beatingBenchmark: boolean;
  spreadBps: number;
  benchmarkSymbol: string;
  origin?: string;
}): string {
  const status = params.beatingBenchmark
    ? `✅ Beating $${params.benchmarkSymbol} by +${Math.abs(params.spreadBps)} bps`
    : `⚔️ ${Math.abs(params.spreadBps)} bps behind $${params.benchmarkSymbol}`;

  return [
    `DiamondHands 💎 Daily Duel (${params.dateKey})`,
    params.emojiGrid
      ? `${params.emojiGrid}  🔥 ${params.dailyStreak}-day streak`
      : `🔥 ${params.dailyStreak}-day streak`,
    `${status} (pick hidden 👀)`,
    params.origin ? `Play Daily Duel → ${params.origin}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function renderMatchCardCanvas(input: ShareCardInput): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 620;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const spread = Math.abs(computeBpsSpread(input.myReturnPct, input.oppReturnPct));
  const myLabel = (input.myHandle || "YOU").slice(0, 18);
  const oppLabel = (input.oppHandle || "RIVAL").slice(0, 18);
  const modeTag =
    input.priceSource === "replay"
      ? `${input.timeframe.toUpperCase()} HISTORICAL TAPE`
      : input.priceSource === "live_crypto"
        ? `${input.timeframe.toUpperCase()} CRYPTO 24/7`
        : `${input.timeframe.toUpperCase()} MARKET DUEL`;

  // Clean Trading Floor stone background + coral aura
  ctx.fillStyle = "#f7f6f2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const glow = ctx.createRadialGradient(880, -30, 40, 880, -30, 560);
  glow.addColorStop(0, "rgba(255, 90, 47, 0.24)");
  glow.addColorStop(1, "rgba(255, 90, 47, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer obsidian-framed floor ticket card with subtle hard shadow
  ctx.fillStyle = "#151513";
  roundRect(ctx, 50, 50, 984, 524, 24);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#151513";
  ctx.lineWidth = 4;
  roundRect(ctx, 44, 42, 984, 524, 24);
  ctx.fill();
  ctx.stroke();

  // Brand header
  ctx.fillStyle = "#151513";
  ctx.font = "800 30px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("💎 DiamondHands", 88, 106);

  // Right-side mode pill
  ctx.fillStyle = "#68655e";
  ctx.font = "700 19px 'JetBrains Mono', ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.fillText(modeTag, 984, 104);
  ctx.textAlign = "left";

  // Outcome headline + bps spread badge
  const statusText =
    input.outcome === "me"
      ? `VICTORY  +${input.pointsDelta} PT${input.pointsDelta > 1 ? "S" : ""}`
      : input.outcome === "opponent"
        ? `DEFEAT  -${input.pointsDelta} PT${input.pointsDelta > 1 ? "S" : ""}`
        : "DRAW  0 PTS";

  ctx.fillStyle =
    input.outcome === "me"
      ? "#0f8a52"
      : input.outcome === "opponent"
        ? "#d6362c"
        : "#151513";
  ctx.font = "800 50px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(statusText, 88, 182);

  // Spread pill on right of headline
  const spreadLabel = input.outcome === "draw" ? "0 BPS" : `${spread} BPS SPREAD`;
  ctx.font = "700 18px 'JetBrains Mono', ui-monospace, monospace";
  const pillW = Math.max(150, ctx.measureText(spreadLabel).width + 32);
  ctx.fillStyle = input.outcome === "me" ? "#e7f6ee" : input.outcome === "opponent" ? "#fdeceb" : "#f7f6f2";
  ctx.strokeStyle = input.outcome === "me" ? "#0f8a52" : input.outcome === "opponent" ? "#d6362c" : "#dedbd2";
  ctx.lineWidth = 2;
  roundRect(ctx, 984 - pillW, 145, pillW, 40, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = input.outcome === "me" ? "#0f8a52" : input.outcome === "opponent" ? "#d6362c" : "#151513";
  ctx.textAlign = "center";
  ctx.fillText(spreadLabel, 984 - pillW / 2, 171);
  ctx.textAlign = "left";

  // Two matchup boxes (showing actual player handles, flags, tickers, returns & winner crown)
  const drawSide = (
    x: number,
    handle: string,
    roleTag: string,
    country: string,
    symbol: string,
    dir: Direction,
    ret: number,
    isWinner: boolean
  ) => {
    ctx.fillStyle = isWinner ? "#fff3ef" : "#f7f6f2";
    ctx.strokeStyle = isWinner ? "#151513" : "#dedbd2";
    ctx.lineWidth = isWinner ? 3.5 : 2;
    roundRect(ctx, x, 218, 424, 232, 18);
    ctx.fill();
    ctx.stroke();

    // Flag + Handle
    ctx.fillStyle = "#151513";
    ctx.font = "700 22px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${countryCodeToFlag(country)}  ${handle}`, x + 26, 262);

    // Subtle role / winner badge top-right inside card
    ctx.fillStyle = isWinner ? "#ff5a2f" : "#68655e";
    ctx.font = "800 15px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText(isWinner ? "🏆 WINNER" : roleTag, x + 398, 260);
    ctx.textAlign = "left";

    // Ticker + Direction
    ctx.fillStyle = "#151513";
    ctx.font = "800 46px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`$${symbol} ${dir === "up" ? "▲" : "▼"}`, x + 26, 336);

    // Directional label
    ctx.fillStyle = dir === "up" ? "#0f8a52" : "#d6362c";
    ctx.font = "700 16px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(dir === "up" ? "LONG" : "SHORT", x + 28, 366);

    // Return %
    ctx.fillStyle = ret >= 0 ? "#0f8a52" : "#d6362c";
    ctx.font = "800 42px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(formatReturnPct(ret), x + 26, 424);
  };

  drawSide(
    88,
    myLabel,
    "YOU",
    input.myCountry,
    input.mySymbol,
    input.myDirection,
    input.myReturnPct,
    input.outcome === "me"
  );
  drawSide(
    560,
    oppLabel,
    "RIVAL",
    input.oppCountry,
    input.oppSymbol,
    input.oppDirection,
    input.oppReturnPct,
    input.outcome === "opponent"
  );

  // Coral VS badge
  ctx.fillStyle = "#ff5a2f";
  ctx.strokeStyle = "#151513";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(536, 334, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 22px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("VS", 536, 342);
  ctx.textAlign = "left";

  // Footer divider
  ctx.strokeStyle = "#e6e3db";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(88, 480);
  ctx.lineTo(984, 480);
  ctx.stroke();

  // Footer left: Your Score + Elo + Streak
  const statsParts: string[] = [];
  if (typeof input.myPoints === "number") {
    statsParts.push(`SCORE ${input.myPoints >= 0 ? "+" : ""}${input.myPoints} PTS`);
  }
  if (typeof input.myElo === "number") {
    statsParts.push(`ELO ${input.myElo}`);
  }
  if (input.streak >= 2) {
    statsParts.push(`🔥 ${input.streak} STREAK`);
  }
  const footerLeft =
    statsParts.length > 0
      ? statsParts.join("  ·  ")
      : "Pick a stock. Hold your nerve.";

  ctx.fillStyle = "#151513";
  ctx.font = "700 20px 'JetBrains Mono', ui-monospace, monospace";
  ctx.fillText(footerLeft, 88, 526);

  // Footer right: CTA
  ctx.fillStyle = "#ff5a2f";
  ctx.font = "800 20px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("Beat my pick on DiamondHands →", 984, 526);
  ctx.textAlign = "left";

  return canvas;
}

/**
 * Renders a crisp Trading Floor Coral PNG match card directly in the browser for sharing on X/WhatsApp.
 */
export function renderMatchCardDataUrl(input: ShareCardInput): string | null {
  const canvas = renderMatchCardCanvas(input);
  return canvas ? canvas.toDataURL("image/png") : null;
}

export async function renderMatchCardBlob(input: ShareCardInput): Promise<Blob | null> {
  const canvas = renderMatchCardCanvas(input);
  if (!canvas) return null;
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export function downloadMatchCardPng(input: ShareCardInput): boolean {
  const dataUrl = renderMatchCardDataUrl(input);
  if (!dataUrl) return false;
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `diamondhands-${input.mySymbol}-vs-${input.oppSymbol}.png`;
  a.click();
  return true;
}

/**
 * Uses the native Web Share API with the rendered PNG image attached when supported
 * (iOS Safari, Android Chrome, macOS Safari), falling back gracefully to downloading the PNG
 * and copying the recap link on desktop browsers.
 */
export async function shareMatchCardNative(
  input: ShareCardInput
): Promise<"shared_file" | "shared_link" | "downloaded"> {
  const gameUrl =
    input.inviteUrl ||
    (typeof window !== "undefined" ? window.location.origin : "");

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const blob = await renderMatchCardBlob(input);
      if (blob && typeof File !== "undefined") {
        const file = new File(
          [blob],
          `diamondhands-${input.mySymbol}-vs-${input.oppSymbol}.png`,
          { type: "image/png" }
        );
        if (
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          // Share ONLY the matchup PNG image + clean link to the game
          await navigator.share({
            files: [file],
            text: gameUrl || undefined,
          });
          return "shared_file";
        }
      }
      await navigator.share({ url: gameUrl || undefined });
      return "shared_link";
    } catch (err) {
      // User cancelled native share sheet — do not force download
      if (err instanceof DOMException && err.name === "AbortError") {
        return "shared_link";
      }
    }
  }

  downloadMatchCardPng(input);
  if (gameUrl && typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(gameUrl).catch(() => {});
  }
  return "downloaded";
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
