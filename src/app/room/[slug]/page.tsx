import { Suspense } from "react";
import type { Metadata } from "next";
import { ArenaRoomViewClient } from "@/components/arena-room-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ogUrl = `/api/og?title=${encodeURIComponent("Join Live Arena Room")}&subtitle=${encodeURIComponent(`Battle traders live in room /room/${slug} — pick a ticker, call UP or DOWN, climb the room podium.`)}&tag=${encodeURIComponent("LIVE ARENA ROOM")}`;
  return {
    title: `Arena Room /${slug} — DiamondHands`,
    description:
      "Join a live multi-player stock & crypto picking room on DiamondHands. Zero sign-up.",
    openGraph: {
      title: `Join Live Arena Room /${slug} — DiamondHands`,
      description:
        "Pick a ticker, call UP or DOWN, and race live against everyone in the room.",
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
