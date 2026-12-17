import { Suspense } from "react";
import type { Metadata } from "next";
import { ArenaRoomViewClient } from "@/components/arena-room-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ogUrl = `/api/og?title=${encodeURIComponent("Join Party Duel")}&subtitle=${encodeURIComponent(`Battle up to 5 traders live in party /room/${slug} — pick a ticker, call UP or DOWN, take the podium.`)}&tag=${encodeURIComponent("PARTY DUEL")}`;
  return {
    title: `Party Duel /${slug} — DiamondHands`,
    description:
      "Join a live 1–5 player stock & crypto Party Duel on DiamondHands. Zero sign-up.",
    openGraph: {
      title: `Join Party Duel /${slug} — DiamondHands`,
      description:
        "Pick a ticker, call UP or DOWN, and race live against up to 5 players.",
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
  };
}

async function RoomLoader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ArenaRoomViewClient key={slug} slug={slug} />;
}

export default function ArenaRoomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--bg)]" />}>
      <RoomLoader params={params} />
    </Suspense>
  );
}
