import { Suspense } from "react";
import { DuelArena } from "@/components/duel-arena";

async function DuelLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DuelArena key={id} duelId={id} />;
}

export default function DuelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Entering duel arena...
        </div>
      }
    >
      <DuelLoader params={params} />
    </Suspense>
  );
}
