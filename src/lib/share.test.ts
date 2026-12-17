import { describe, expect, it } from "vitest";
import {
  formatDailySpoilerFreeShareText,
  formatShareText,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  getXShareUrl,
} from "@/lib/share";

describe("share", () => {
  it("formats a shareable DiamondHands victory recap with handles, score, bps spread, streak, and URL", () => {
    const text = formatShareText({
      timeframe: "30s",
      myHandle: "DorBarda",
      myCountry: "IL",
      mySymbol: "NVDA",
      myDirection: "up",
      myReturnPct: 0.42,
      myPoints: 14,
      oppHandle: "TokyoTape",
      oppCountry: "JP",
      oppSymbol: "TSLA",
      oppDirection: "down",
      oppReturnPct: -0.15,
      outcome: "me",
      pointsDelta: 1,
      streak: 4,
      inviteUrl: "https://diamondhands.gg/r/123",
    });

    expect(text).toContain("DiamondHands 💎 30s Duel");
    expect(text).toContain("DorBarda: $NVDA ▲ +0.42%");
    expect(text).toContain("TokyoTape: $TSLA ▼ -0.15%");
    expect(text).toContain("💎 DorBarda won +1 pt (+57 bps)");
    expect(text).toContain("Score: +14 pts");
    expect(text).toContain("🔥 4 streak");
    expect(text).toContain("Beat this pick → https://diamondhands.gg/r/123");
  });

  it("formats draw recaps cleanly without streak suffix", () => {
    const text = formatShareText({
      timeframe: "1h",
      myHandle: "TraderA",
      myCountry: "US",
      mySymbol: "BTC",
      myDirection: "up",
      myReturnPct: 0.1,
      oppHandle: "TraderB",
      oppCountry: "GB",
      oppSymbol: "ETH",
      oppDirection: "up",
      oppReturnPct: 0.1,
      outcome: "draw",
      pointsDelta: 2,
      streak: 0,
    });

    expect(text).toContain("🤝 Draw vs TraderB (0 pts)");
    expect(text).not.toContain("streak");
  });

  it("formats spoiler-free Daily Duel share text without revealing the ticker symbol", () => {
    const text = formatDailySpoilerFreeShareText({
      dateKey: "2026-12-17",
      emojiGrid: "⬜⬜🟩🟥🟩🟩🟩",
      dailyStreak: 5,
      beatingBenchmark: true,
      spreadBps: 84,
      benchmarkSymbol: "SPY",
      origin: "https://diamondhands.gg",
    });

    expect(text).toContain("DiamondHands 💎 Daily Duel (2026-12-17)");
    expect(text).toContain("⬜⬜🟩🟥🟩🟩🟩  🔥 5-day streak");
    expect(text).toContain("Beating $SPY by +84 bps (pick hidden 👀)");
    expect(text).not.toContain("$NVDA");
    expect(text).not.toContain("$TSLA");
  });

  it("builds valid WhatsApp, X, and Telegram share URLs", () => {
    expect(getWhatsAppShareUrl("hello world")).toBe("https://wa.me/?text=hello%20world");
    expect(getXShareUrl("beat me", "https://dh.gg/r/1")).toContain("https://x.com/intent/tweet?");
    expect(getXShareUrl(undefined, "https://dh.gg/r/1")).toBe(
      "https://x.com/intent/tweet?url=https%3A%2F%2Fdh.gg%2Fr%2F1"
    );
    expect(getTelegramShareUrl("join", "https://dh.gg/d/ABC123")).toContain("https://t.me/share/url?");
  });
});
