import { ImageResponse } from "next/og";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title") || "Pick a stock. Hold your nerve.";
  const subtitle =
    searchParams.get("subtitle") ||
    "1v1 stock & crypto picking duels against rivals worldwide. 30s, 1m, 1h, or 1d.";
  const tag = searchParams.get("tag") || "LIVE MARKET DUEL";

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
