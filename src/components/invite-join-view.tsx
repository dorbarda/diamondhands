"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Swords } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { countryCodeToFlag } from "@/lib/countries";
import { TIMEFRAME_CONFIG } from "@/lib/scoring";
import type { DuelView } from "@/lib/types";

export function InviteJoinView({ code }: { code: string }) {
  const router = useRouter();
  const [duel, setDuel] = useState<DuelView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    fetch(`/api/duels/invite?code=${encodeURIComponent(code)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("This challenge link has expired or doesn't exist.");
        const data = (await res.json()) as { duel?: DuelView };
        if (data.duel) setDuel(data.duel);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Challenge not found.");
      });
  }, [code]);

  const acceptChallenge = async () => {
    setJoining(true);
    try {
      const res = await fetch(`/api/duels/invite/${encodeURIComponent(code)}/join`, {
        method: "POST",
      });
      const data = (await res.json()) as { duelId?: string; error?: string };
      if (!res.ok || !data.duelId) {
        setError(data.error || "Unable to join challenge.");
        setJoining(false);
        return;
      }
      router.push(`/duel/${data.duelId}`);
    } catch {
      setError("Network error joining challenge.");
      setJoining(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <Navbar />
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center px-5 pb-16 text-center">
        <div className="paper-card animate-rise w-full p-7">
          {error ? (
            <>
              <h1 className="text-xl font-bold">Challenge unavailable</h1>
              <p className="mt-2 text-sm text-[var(--muted)]">{error}</p>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="btn-coral mt-6"
              >
                Back to DiamondHands
              </button>
            </>
          ) : !duel ? (
            <p className="py-6 text-sm text-[var(--muted)]">Loading challenge...</p>
          ) : (
            <>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--accent-edge)] bg-[var(--accent)] text-[var(--accent-ink)]">
                <Swords className="h-6 w-6" />
              </div>
              <div className="text-xs font-bold uppercase tracking-[0.09em] text-[var(--muted)]">
                Private {TIMEFRAME_CONFIG[duel.timeframe].label}
              </div>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
                {countryCodeToFlag(duel.me?.countryCode)} {duel.me?.handle || "A friend"}{" "}
                challenged you!
              </h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Pick a ticker, call UP or DOWN, and settle it in{" "}
                <strong>{duel.timeframe}</strong> for ±{duel.pointsDelta} pt.
              </p>
              <button
                type="button"
                id="accept-challenge-btn"
                disabled={joining}
                onClick={acceptChallenge}
                className="btn-coral mt-6 w-full"
              >
                {joining ? "Entering arena..." : "Accept Challenge"}
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
