import type { Metadata } from "next";
import { Suspense } from "react";
import { InviteJoinView } from "@/components/invite-join-view";
import { getGameStore } from "@/lib/store/game-store";
import { TIMEFRAME_CONFIG } from "@/lib/scoring";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const store = getGameStore();
  const duel = store.getDuelByInviteCode(code);
  const host = duel ? store.getPlayer(duel.player1Id) : null;
  const tfLabel = duel ? TIMEFRAME_CONFIG[duel.timeframe].label : "30s Blitz";
  const title = host
    ? `${host.handle} challenged you to a ${tfLabel} DiamondHands duel`
    : "You've been challenged to a DiamondHands duel";
  const subtitle =
    "Pick a stock or crypto, call UP ▲ or DOWN ▼, and race live on the chart. Zero sign-up.";
  const ogUrl = `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(subtitle)}&tag=${encodeURIComponent(`PRIVATE ${tfLabel.toUpperCase()}`)}`;

  return {
    title: `${title} — DiamondHands`,
    description: subtitle,
    openGraph: {
      title,
      description: subtitle,
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: subtitle,
      images: [ogUrl],
    },
  };
}

async function InviteLoader({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <InviteJoinView code={code} />;
}

export default function InvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Loading challenge...
        </div>
      }
    >
      <InviteLoader params={params} />
    </Suspense>
  );
}
