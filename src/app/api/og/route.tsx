import { ImageResponse } from "next/og";
import { countryCodeToFlag } from "@/lib/countries";
import { computeBpsSpread, formatReturnPct } from "@/lib/scoring";
import { getGameStore } from "@/lib/store/game-store";
import type { DuelSparkPoint } from "@/lib/types";

function buildSparkPath(
  pts: DuelSparkPoint[],
  key: "p1" | "p2",
  width: number,
  height: number,
  minVal: number,
  maxVal: number
): string {
  if (pts.length < 2) return `M 0 ${height / 2} L ${width} ${height / 2}`;
  const span = Math.max(0.05, maxVal - minVal);
  return pts
    .map((pt, idx) => {
      const x = Math.round(pt.t * width);
      const y = Math.round(height - ((pt[key] - minVal) / span) * (height - 16) - 8);
      return `${idx === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const duelId = searchParams.get("duelId");

  if (duelId) {
    const result = getGameStore().getPublicDuelResult(duelId);
    if (result) {
      const p1Flag = countryCodeToFlag(result.p1Country);
      const p2Flag = countryCodeToFlag(result.p2Country);
      const p1Arrow = result.p1Direction === "up" ? "▲" : "▼";
      const p2Arrow = result.p2Direction === "up" ? "▲" : "▼";
      const spread = Math.abs(computeBpsSpread(result.p1ReturnPct, result.p2ReturnPct));
      const p1Won = result.winnerSide === "p1";
      const p2Won = result.winnerSide === "p2";

      const allVals = result.sparkline.flatMap((p) => [p.p1, p.p2, 0]);
      const minVal = Math.min(...allVals);
      const maxVal = Math.max(...allVals);
      const chartW = 980;
      const chartH = 148;
      const p1Path = buildSparkPath(result.sparkline, "p1", chartW, chartH, minVal, maxVal);
      const p2Path = buildSparkPath(result.sparkline, "p2", chartW, chartH, minVal, maxVal);

      const modeText =
        result.priceSource === "replay"
          ? `${result.timeframe.toUpperCase()} HISTORICAL TAPE`
          : result.priceSource === "live_crypto"
            ? `${result.timeframe.toUpperCase()} CRYPTO 24/7`
            : `${result.timeframe.toUpperCase()} LIVE DUEL`;
      const tagText = `${modeText} · ${spread} BPS SPREAD`;
      const outcomeText =
        result.winnerSide === "draw"
          ? "DRAW · 0 PTS"
          : `${p1Won ? result.p1Handle : result.p2Handle} WON +${result.pointsDelta} PT${result.pointsDelta > 1 ? "S" : ""}`;
      const p1HeaderText = `${p1Flag} ${result.p1Handle}${p1Won ? " 🏆" : ""}`;
      const p2HeaderText = `${p2Won ? "🏆 " : ""}${result.p2Handle} ${p2Flag}`;
      const p1PickText = `$${result.p1Symbol} ${p1Arrow}`;
      const p2PickText = `$${result.p2Symbol} ${p2Arrow}`;
      const p1RetText = formatReturnPct(result.p1ReturnPct);
      const p2RetText = formatReturnPct(result.p2ReturnPct);

      return new ImageResponse(
        (
          <div
            style={{
              width: "1200px",
              height: "630px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              background: "#f7f6f2",
              padding: "46px 54px",
              fontFamily: "sans-serif",
              color: "#151513",
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "12px",
                    background: "#ff5a2f",
                    border: "3px solid #151513",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "24px",
                  }}
                >
                  💎
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "32px",
                    fontWeight: 800,
                    letterSpacing: "-0.03em",
                  }}
                >
                  DiamondHands
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  background: "#ffffff",
                  border: "2px solid #151513",
                  borderRadius: "12px",
                  padding: "8px 18px",
                  fontSize: "19px",
                  fontWeight: 700,
                  color: "#ff5a2f",
                }}
              >
                {tagText}
              </div>
            </div>

            {/* Main Scoreboard + Sparkline Card */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                background: "#ffffff",
                border: "4px solid #151513",
                borderRadius: "24px",
                padding: "30px 38px",
                boxShadow: "0 8px 0 #151513",
                gap: "18px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                {/* Player 1 */}
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div style={{ display: "flex", fontSize: "22px", fontWeight: 700, color: "#68655e" }}>
                    {p1HeaderText}
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "14px" }}>
                    <span style={{ fontSize: "46px", fontWeight: 900, letterSpacing: "-0.03em" }}>
                      {p1PickText}
                    </span>
                    <span
                      style={{
                        fontSize: "34px",
                        fontWeight: 800,
                        color: result.p1ReturnPct >= 0 ? "#0f8a52" : "#d6362c",
                      }}
                    >
                      {p1RetText}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    width: "54px",
                    height: "54px",
                    borderRadius: "999px",
                    background: "#ff5a2f",
                    border: "3px solid #151513",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "20px",
                    fontWeight: 900,
                  }}
                >
                  VS
                </div>

                {/* Player 2 */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: "4px",
                  }}
                >
                  <div style={{ display: "flex", fontSize: "22px", fontWeight: 700, color: "#68655e" }}>
                    {p2HeaderText}
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "14px" }}>
                    <span
                      style={{
                        fontSize: "34px",
                        fontWeight: 800,
                        color: result.p2ReturnPct >= 0 ? "#0f8a52" : "#d6362c",
                      }}
                    >
                      {p2RetText}
                    </span>
                    <span style={{ fontSize: "46px", fontWeight: 900, letterSpacing: "-0.03em" }}>
                      {p2PickText}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dual-Line SVG Sparkline */}
              <div
                style={{
                  display: "flex",
                  background: "#f7f6f2",
                  borderRadius: "14px",
                  border: "1px solid #e6e3db",
                  padding: "10px 14px",
                }}
              >
                <svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
                  <line
                    x1="0"
                    y1={Math.round(chartH / 2)}
                    x2={chartW}
                    y2={Math.round(chartH / 2)}
                    stroke="#d6d2c7"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                  />
                  <path
                    d={p2Path}
                    fill="none"
                    stroke="#d6362c"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={p1Path}
                    fill="none"
                    stroke="#0f8a52"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* Footer CTA */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "22px",
                color: "#68655e",
                fontWeight: 700,
              }}
            >
              <div style={{ display: "flex", color: "#0f8a52", fontWeight: 800 }}>
                {outcomeText}
              </div>
              <div style={{ display: "flex", color: "#ff5a2f", fontWeight: 800 }}>
                Beat This Pick on DiamondHands →
              </div>
            </div>
          </div>
        ),
        { width: 1200, height: 630 }
      );
    }
  }

  const title = searchParams.get("title") || "Pick a stock. Hold your nerve.";
  const subtitle =
    searchParams.get("subtitle") ||
    "1v1 stock & crypto picking duels against rivals worldwide. 30s, 1m, 1h, or 1d.";
  const tag = searchParams.get("tag") || "1V1 MARKET DUEL";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f7f6f2",
          padding: "56px",
          fontFamily: "sans-serif",
          color: "#151513",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "54px",
                height: "54px",
                borderRadius: "14px",
                background: "#ff5a2f",
                border: "4px solid #151513",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
              }}
            >
              💎
            </div>
            <div style={{ fontSize: "36px", fontWeight: 800, letterSpacing: "-0.03em" }}>
              DiamondHands
            </div>
          </div>

          <div
            style={{
              background: "#ffffff",
              border: "2px solid #151513",
              borderRadius: "12px",
              padding: "10px 20px",
              fontSize: "20px",
              fontWeight: 700,
              color: "#ff5a2f",
            }}
          >
            {tag}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#ffffff",
            border: "4px solid #151513",
            borderRadius: "28px",
            padding: "46px 52px",
            boxShadow: "0 10px 0 #151513",
          }}
        >
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.04em",
              color: "#151513",
            }}
          >
            {title}
          </div>
          <div
            style={{
              marginTop: "20px",
              fontSize: "28px",
              color: "#68655e",
              lineHeight: 1.4,
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#68655e",
            fontWeight: 600,
          }}
        >
          <div style={{ display: "flex", gap: "20px" }}>
            <span style={{ color: "#0f8a52" }}>▲ LONG</span>
            <span>vs</span>
            <span style={{ color: "#d6362c" }}>▼ SHORT</span>
            <span>·</span>
            <span>Zero sign-up</span>
          </div>
          <div style={{ color: "#151513", fontWeight: 700 }}>
            Accept &amp; Play Now →
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
