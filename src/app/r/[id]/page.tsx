import { Suspense } from "react";
import type { Metadata } from "next";
import { ResultShareView } from "@/components/result-share-view";
import { countryCodeToFlag } from "@/lib/countries";
import { formatReturnPct } from "@/lib/scoring";
import { getGameStore } from "@/lib/store/game-store";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = getGameStore().getPublicDuelResult(id);

  if (!result) {
    return {
      title: "Duel Result — DiamondHands",
      description: "Pick a stock. Hold your nerve. Play a 30s 1v1 duel.",
    };
  }

  const p1Arrow = result.p1Direction === "up" ? "▲" : "▼";
  const p2Arrow = result.p2Direction === "up" ? "▲" : "▼";
  const title =
    result.winnerSide === "p1"
      ? `${result.p1Handle} beat ${result.p2Handle} with $${result.p1Symbol} ${p1Arrow} ${formatReturnPct(result.p1ReturnPct)} on DiamondHands`
      : result.winnerSide === "p2"
        ? `${result.p2Handle} beat ${result.p1Handle} with $${result.p2Symbol} ${p2Arrow} ${formatReturnPct(result.p2ReturnPct)} on DiamondHands`
        : `${countryCodeToFlag(result.p1Country)} ${result.p1Handle} tied ${countryCodeToFlag(result.p2Country)} ${result.p2Handle} ($${result.p1Symbol} vs $${result.p2Symbol}) on DiamondHands`;
  const description = `Settled ${result.timeframe} duel (${result.p1Handle} $${result.p1Symbol} ${formatReturnPct(result.p1ReturnPct)} vs ${result.p2Handle} $${result.p2Symbol} ${formatReturnPct(result.p2ReturnPct)}). Think you can beat this call? Play a 30s duel with zero sign-up.`;
  const ogUrl = `/api/og?duelId=${encodeURIComponent(id)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

async function ResultLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = getGameStore().getPublicDuelResult(id);
  return <ResultShareView key={id} duelId={id} initialResult={result} />;
}

export default function PublicResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--bg)]" />}>
      <ResultLoader params={params} />
    </Suspense>
  );
}
