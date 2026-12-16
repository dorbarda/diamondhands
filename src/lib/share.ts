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
      ? `💎 Won +${input.pointsDelta} pt${input.pointsDelta > 1 ? "s" : ""}`
      : input.outcome === "opponent"
        ? `💀 Lost -${input.pointsDelta} pt${input.pointsDelta > 1 ? "s" : ""}`
        : `🤝 Draw 0 pts`;

  const streakPart = input.streak >= 2 ? ` · Streak 🔥 ${input.streak}` : "";
  const linkPart = input.inviteUrl ? `\nChallenge me: ${input.inviteUrl}` : "";

  return [
    `DiamondHands 💎 ${input.timeframe} Duel`,
    `${myFlag} $${input.mySymbol} ${myArrow} ${formatReturnPct(input.myReturnPct)}  vs  ${oppFlag} $${input.oppSymbol} ${oppArrow} ${formatReturnPct(input.oppReturnPct)}`,
    `${headline}${streakPart}${linkPart}`,
  ].join("\n");
}

/**
 * Renders a crisp Trading Floor Coral PNG match card directly in the browser for sharing on X/WhatsApp.
 */
export function renderMatchCardDataUrl(input: ShareCardInput): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Clean Trading Floor stone background + subtle coral top-right aura
  ctx.fillStyle = "#f7f6f2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const glow = ctx.createRadialGradient(860, -20, 40, 860, -20, 520);
  glow.addColorStop(0, "rgba(255, 90, 47, 0.22)");
  glow.addColorStop(1, "rgba(255, 90, 47, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer obsidian-framed floor ticket card
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#151513";
  ctx.lineWidth = 4;
  roundRect(ctx, 48, 48, 984, 504, 24);
  ctx.fill();
  ctx.stroke();

  // Brand header
  ctx.fillStyle = "#151513";
  ctx.font = "700 30px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("💎 DiamondHands", 92, 114);

  ctx.fillStyle = "#68655e";
  ctx.font = "700 21px 'JetBrains Mono', ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.fillText(`${input.timeframe.toUpperCase()} MARKET DUEL`, 988, 114);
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
      ? "#0f8a52"
      : input.outcome === "opponent"
        ? "#d6362c"
        : "#151513";
  ctx.font = "800 54px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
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
    ctx.fillStyle = isWinner ? "#fff3ef" : "#f7f6f2";
    ctx.strokeStyle = isWinner ? "#151513" : "#dedbd2";
    ctx.lineWidth = isWinner ? 3 : 2;
    roundRect(ctx, x, 244, 424, 210, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#68655e";
    ctx.font = "700 20px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${countryCodeToFlag(country)}  ${label}`, x + 28, 290);

    ctx.fillStyle = "#151513";
    ctx.font = "800 46px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`$${symbol} ${dir === "up" ? "▲" : "▼"}`, x + 28, 358);

    ctx.fillStyle = ret >= 0 ? "#0f8a52" : "#d6362c";
    ctx.font = "800 40px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(formatReturnPct(ret), x + 28, 420);
  };

  drawSide(92, "YOU", input.myCountry, input.mySymbol, input.myDirection, input.myReturnPct, input.outcome === "me");
  drawSide(564, "RIVAL", input.oppCountry, input.oppSymbol, input.oppDirection, input.oppReturnPct, input.outcome === "opponent");

  // Coral VS badge
  ctx.fillStyle = "#ff5a2f";
  ctx.strokeStyle = "#151513";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(540, 349, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 22px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("VS", 540, 357);

  // Footer
  ctx.fillStyle = "#68655e";
  ctx.font = "600 22px 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "left";
  const streakLabel = input.streak >= 2 ? `🔥 ${input.streak}-win streak  ·  ` : "";
  ctx.fillText(`${streakLabel}Pick a stock. Hold your nerve.`, 92, 514);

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
