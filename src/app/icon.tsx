import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "192px",
          height: "192px",
          borderRadius: "44px",
          background: "linear-gradient(180deg, #ff7048 0%, #ff5a2f 52%, #e6461d 100%)",
          border: "10px solid #151513",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "96px",
        }}
      >
        💎
      </div>
    ),
    { ...size }
  );
}
