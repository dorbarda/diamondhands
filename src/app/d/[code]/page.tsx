import { Suspense } from "react";
import { InviteJoinView } from "@/components/invite-join-view";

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
    <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--muted)]">Loading challenge...</div>}>
      <InviteLoader params={params} />
    </Suspense>
  );
}
