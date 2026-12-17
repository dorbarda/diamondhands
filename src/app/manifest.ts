import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DiamondHands — 1v1 Stock & Crypto Duels",
    short_name: "DiamondHands",
    description:
      "Pick a stock. Hold your nerve. Fast 1v1 stock & crypto picking duels against rivals worldwide.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: "#ff5a2f",
    orientation: "portrait",
    categories: ["games", "finance", "entertainment"],
    icons: [
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
      },
    ],
  };
}
