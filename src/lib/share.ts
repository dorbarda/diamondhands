import { countryCodeToFlag } from "@/lib/countries";
import { formatReturnPct } from "@/lib/scoring";
import type { Direction, Timeframe } from "@/lib/types";

export interface ShareCardInput {
  timeframe: Timeframe;
  myCountry: string;
  mySymbol: string;
  myDirection: Direction;
  myReturnPct: number;
  oppCountry: string;
  oppSymbol: string;
  oppDirection: Direction;
  oppReturnPct: number;
  outcome: "me" | "opponent" | "draw";
  pointsDelta: number;
  streak: number;
  inviteUrl?: string;
}

export function formatShareText(input: ShareCardInput): string {
  const myFlag = countryCodeToFlag(input.myCountry);
  const oppFlag = countryCodeToFlag(input.oppCountry);
  const myArrow = input.myDirection === "up" ? "▲" : "▼";
  const oppArrow = input.oppDirection === "up" ? "▲" : "▼";

  const headline =
    input.outcome === "me"
      ? `🏆 Won +${input.pointsDelta} pt${input.pointsDelta > 1 ? "s" : ""}`
      : input.outcome === "opponent"
        ? `💀 Lost -${input.pointsDelta} pt${input.pointsDelta > 1 ? "s" : ""}`
        : `🤝 Draw 0 pts`;

  const streakPart = input.streak >= 2 ? ` · Streak 🔥 ${input.streak}` : "";
  const linkPart = input.inviteUrl ? `\nPlay me: ${input.inviteUrl}` : "";

  return [
    `TwoTickers ⚡ ${input.timeframe} Duel`,
    `${myFlag} $${input.mySymbol} ${myArrow} ${formatReturnPct(input.myReturnPct)}  vs  ${oppFlag} $${input.oppSymbol} ${oppArrow} ${formatReturnPct(input.oppReturnPct)}`,
    `${headline}${streakPart}${linkPart}`,
  ].join("\n");
}

/**
 * Renders a crisp warm-parchment PNG match card directly in the browser for sharing on X/WhatsApp.
 */
export function renderMatchCardDataUrl(input: ShareCardInput): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Warm parchment background + top amber aurora
  ctx.fillStyle = "#fdf6e6";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const glow = ctx.createRadialGradient(540, 0, 40, 540, 0, 520);
  glow.addColorStop(0, "rgba(246, 196, 69, 0.42)");
  glow.addColorStop(1, "rgba(246, 196, 69, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer tactile border card
  ctx.fillStyle = "#fffdf7";
  ctx.strokeStyle = "#3b2b21";
  ctx.lineWidth = 4;
  roundRect(ctx, 48, 48, 984, 504, 28);
  ctx.fill();
  ctx.stroke();

  // Brand header
  ctx.fillStyle = "#3b2b21";
  ctx.font = "700 30px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("TwoTickers", 92, 114);

  ctx.fillStyle = "#7a6958";
  ctx.font = "600 22px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`${input.timeframe.toUpperCase()} STOCK DUEL`, 988, 114);
  ctx.textAlign = "left";

  // Outcome headline
  const statusText =
    input.outcome === "me"
      ? `VICTORY  +${input.pointsDelta} PT${input.pointsDelta > 1 ? "S" : ""}`
      : input.outcome === "opponent"
        ? `DEFEAT  -${input.pointsDelta} PT${input.pointsDelta > 1 ? "S" : ""}`
        : "DRAW  0 PTS";

  ctx.fillStyle =
    input.outcome === "me"
      ? "#1e7a4c"
      : input.outcome === "opponent"
        ? "#b83227"
        : "#3b2b21";
  ctx.font = "800 54px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(statusText, 92, 196);

  // Two matchup cards
  const drawSide = (
    x: number,
    label: string,
    country: string,
    symbol: string,
    dir: Direction,
    ret: number,
    isWinner: boolean
  ) => {
    ctx.fillStyle = isWinner ? "#fff7dc" : "#fdf6e6";
    ctx.strokeStyle = isWinner ? "#3b2b21" : "#e0d2b6";
    ctx.lineWidth = isWinner ? 3 : 2;
    roundRect(ctx, x, 244, 424, 210, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#7a6958";
    ctx.font = "700 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${countryCodeToFlag(country)}  ${label}`, x + 28, 290);

    ctx.fillStyle = "#3b2b21";
    ctx.font = "800 46px ui-monospace, Menlo, monospace";
    ctx.fillText(`$${symbol} ${dir === "up" ? "▲" : "▼"}`, x + 28, 358);

    ctx.fillStyle = ret >= 0 ? "#1e7a4c" : "#b83227";
    ctx.font = "800 40px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(formatReturnPct(ret), x + 28, 420);
  };

  drawSide(92, "YOU", input.myCountry, input.mySymbol, input.myDirection, input.myReturnPct, input.outcome === "me");
  drawSide(564, "STRANGER", input.oppCountry, input.oppSymbol, input.oppDirection, input.oppReturnPct, input.outcome === "opponent");

  // VS badge
  ctx.fillStyle = "#f6c445";
  ctx.strokeStyle = "#3b2b21";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(540, 349, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#3b2b21";
  ctx.font = "800 22px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("VS", 540, 357);

  // Footer
  ctx.fillStyle = "#7a6958";
  ctx.font = "600 22px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "left";
  const streakLabel = input.streak >= 2 ? `🔥 ${input.streak}-win streak  ·  ` : "";
  ctx.fillText(`${streakLabel}Pick a stock. Beat a stranger.`, 92, 514);

  return canvas.toDataURL("image/png");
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
