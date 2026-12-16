import { describe, expect, it } from "vitest";
import { formatShareText } from "@/lib/share";

describe("share", () => {
  it("formats a shareable DiamondHands victory recap with streak and invite URL", () => {
    const text = formatShareText({
      timeframe: "30s",
      myCountry: "IL",
      mySymbol: "NVDA",
      myDirection: "up",
      myReturnPct: 0.42,
      oppCountry: "JP",
      oppSymbol: "TSLA",
      oppDirection: "down",
      oppReturnPct: -0.15,
      outcome: "me",
      pointsDelta: 1,
      streak: 4,
      inviteUrl: "https://diamondhands.gg",
    });

    expect(text).toContain("DiamondHands 💎 30s Duel");
    expect(text).toContain("$NVDA ▲ +0.42%");
    expect(text).toContain("$TSLA ▼ -0.15%");
    expect(text).toContain("💎 Won +1 pt · Streak 🔥 4");
    expect(text).toContain("Challenge me: https://diamondhands.gg");
  });

  it("formats draw recaps cleanly without streak suffix", () => {
    const text = formatShareText({
      timeframe: "1h",
      myCountry: "US",
      mySymbol: "BTC",
      myDirection: "up",
      myReturnPct: 0.1,
      oppCountry: "GB",
      oppSymbol: "ETH",
      oppDirection: "up",
      oppReturnPct: 0.1,
      outcome: "draw",
      pointsDelta: 2,
      streak: 0,
    });

    expect(text).toContain("🤝 Draw 0 pts");
    expect(text).not.toContain("Streak");
  });
});
