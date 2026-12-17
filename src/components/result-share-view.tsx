"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Link2, Loader2, Trophy, Zap } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useApp } from "@/components/app-provider";
import { DualRaceChart } from "@/components/dual-race-chart";
import { MatchCardShareBar } from "@/components/share-action-bar";
import { TickerAvatar } from "@/components/ticker-avatar";
import { countryCodeToFlag } from "@/lib/countries";
import { computeBpsSpread, formatReturnPct, TIMEFRAME_CONFIG } from "@/lib/scoring";
import { playSound } from "@/lib/sound";
import type { PublicDuelResult } from "@/lib/types";
import { getAsset } from "@/lib/universe";

export function ResultShareView({
  duelId,
  initialResult,
}: {
  duelId: string;
  initialResult?: PublicDuelResult | null;
}) {
  const router = useRouter();
  const { theme, soundEnabled } = useApp();
  const [result, setResult] = useState<PublicDuelResult | null>(initialResult ?? null);
  const [loading, setLoading] = useState(!initialResult);
  const [launching, setLaunching] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialResult) return;
    let active = true;
    fetch(`/api/duels/${encodeURIComponent(duelId)}/public`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { result?: PublicDuelResult } | null) => {
        if (active) {
          setResult(d?.result ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [duelId, initialResult]);

  const handleBeatThisPick = async () => {
    if (launching) return;
    setLaunching(true);
    try {
      const tf = result?.timeframe === "1m" ? "1m" : "30s";
      const mode = result?.priceSource === "live_crypto" ? "crypto" : "auto";
      const joinRes = await fetch("/api/matchmaking/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeframe: tf, marketMode: mode }),
      });
      const joinData = (await joinRes.json()) as {
        matched?: boolean;
        queueId?: string;
        duelId?: string | null;
      };
      if (joinData.matched && joinData.duelId) {
        playSound("match", soundEnabled);
        router.push(`/duel/${joinData.duelId}`);
        return;
      }
      if (joinData.queueId) {
        setTimeout(async () => {
          const fbRes = await fetch("/api/matchmaking/fallback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ queueId: joinData.queueId }),
          });
          const fb = (await fbRes.json()) as { duelId?: string };
          if (fb.duelId) {
            playSound("match", soundEnabled);
            router.push(`/duel/${fb.duelId}`);
          } else {
            setLaunching(false);
          }
        }, 1200);
      } else {
        setLaunching(false);
      }
    } catch {
      setLaunching(false);
    }
  };

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Navbar />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading duel tape...</span>
          </div>
        </main>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Navbar />
        <main className="mx-auto flex max-w-[520px] flex-1 flex-col items-center justify-center px-5 text-center">
          <div className="tv-card w-full p-7">
            <h1 className="font-display text-xl font-bold">Duel result not found</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">
              This replay may have expired, or you can jump straight into a fresh live duel.
            </p>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="btn-coral mt-5 w-full"
            >
              <Zap className="h-4 w-4" />
              <span>Play a Live Duel</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  const spreadBps = Math.abs(computeBpsSpread(result.p1ReturnPct, result.p2ReturnPct));
  const p1Asset = getAsset(result.p1Symbol);
  const p2Asset = getAsset(result.p2Symbol);
  const racePoints = result.sparkline.map((pt) => ({
    t: pt.t,
    myRet: pt.p1,
    oppRet: pt.p2,
  }));

  const winnerLabel =
    result.winnerSide === "draw"
      ? "DEAD HEAT DRAW"
      : result.winnerSide === "p1"
        ? `${countryCodeToFlag(result.p1Country)} ${result.p1Handle} WON BY +${spreadBps} BPS`
        : `${countryCodeToFlag(result.p2Country)} ${result.p2Handle} WON BY +${spreadBps} BPS`;

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[740px] flex-1 flex-col gap-4 px-4 pb-12 pt-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="pill-control !h-8 !px-3 !text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Floor</span>
          </button>

          <button
            type="button"
            id="copy-public-result-btn"
            onClick={handleCopyUrl}
            className="pill-control !h-8 !px-3 !text-xs"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--up)]" /> Link Copied
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5" /> Copy Result Link
              </>
            )}
          </button>
        </div>

        {/* Hero Outcome Card */}
        <section id="public-result-card" className="tv-card animate-rise p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(var(--accent-rgb),0.14)] px-3 py-1 text-xs font-extrabold text-[var(--accent)]">
              <Trophy className="h-3.5 w-3.5" />
              <span>{winnerLabel}</span>
            </span>
            <span className="ticker-pill">
              {TIMEFRAME_CONFIG[result.timeframe].label}
              {result.replayTapeLabel ? ` · 📼 ${result.replayTapeLabel}` : ""}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className="rounded-xl border p-4"
              style={{
                borderColor:
                  result.winnerSide === "p1" ? "var(--up)" : "var(--line)",
                background: "var(--bg)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <TickerAvatar symbol={result.p1Symbol} size={36} />
                  <div>
                    <div className="text-xs font-bold text-[var(--muted)]">
                      {countryCodeToFlag(result.p1Country)} {result.p1Handle}
                      {result.winnerSide === "p1" ? " 🏆" : ""}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-bold">
                      <span>{p1Asset?.name ?? result.p1Symbol}</span>
                      <span className="ticker-pill">
                        {result.p1Symbol} {result.p1Direction === "up" ? "▲" : "▼"}
                      </span>
                    </div>
                  </div>
                </div>
                <div
                  className="tabular text-lg font-black"
                  style={{
                    color: result.p1ReturnPct >= 0 ? "var(--up)" : "var(--down)",
                  }}
                >
                  {formatReturnPct(result.p1ReturnPct)}
                </div>
              </div>
            </div>

            <div
              className="rounded-xl border p-4"
              style={{
                borderColor:
                  result.winnerSide === "p2" ? "var(--up)" : "var(--line)",
                background: "var(--bg)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <TickerAvatar symbol={result.p2Symbol} size={36} />
                  <div>
                    <div className="text-xs font-bold text-[var(--muted)]">
                      {countryCodeToFlag(result.p2Country)} {result.p2Handle}
                      {result.winnerSide === "p2" ? " 🏆" : ""}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-bold">
                      <span>{p2Asset?.name ?? result.p2Symbol}</span>
                      <span className="ticker-pill">
                        {result.p2Symbol} {result.p2Direction === "up" ? "▲" : "▼"}
                      </span>
                    </div>
                  </div>
                </div>
                <div
                  className="tabular text-lg font-black"
                  style={{
                    color: result.p2ReturnPct >= 0 ? "var(--up)" : "var(--down)",
                  }}
                >
                  {formatReturnPct(result.p2ReturnPct)}
                </div>
              </div>
            </div>
          </div>

          {/* Recorded Sparkline Chart */}
          <div className="mt-4">
            <DualRaceChart
              points={racePoints}
              myLabel={`${result.p1Handle} (${result.p1Symbol} ${result.p1Direction === "up" ? "▲" : "▼"})`}
              oppLabel={`${result.p2Handle} (${result.p2Symbol} ${result.p2Direction === "up" ? "▲" : "▼"})`}
              timeframeCaption={`${TIMEFRAME_CONFIG[result.timeframe].label.toLowerCase()} · ${
                result.priceSource === "replay"
                  ? "historical tape"
                  : result.priceSource === "live_crypto"
                    ? "crypto 24/7 settled"
                    : "settled tape"
              }`}
              theme={theme}
            />
          </div>

          {/* Shareable Matchup Card (WhatsApp, X, Native Share, PNG) */}
          <MatchCardShareBar
            showPreview={false}
            resultUrl={
              typeof window !== "undefined"
                ? window.location.href
                : `/r/${result.id}`
            }
            card={{
              timeframe: result.timeframe,
              priceSource: result.priceSource,
              replayTapeLabel: result.replayTapeLabel,
              myHandle: result.p1Handle,
              myCountry: result.p1Country,
              mySymbol: result.p1Symbol,
              myDirection: result.p1Direction,
              myReturnPct: result.p1ReturnPct,
              oppHandle: result.p2Handle,
              oppCountry: result.p2Country,
              oppSymbol: result.p2Symbol,
              oppDirection: result.p2Direction,
              oppReturnPct: result.p2ReturnPct,
              outcome:
                result.winnerSide === "p1"
                  ? "me"
                  : result.winnerSide === "p2"
                    ? "opponent"
                    : "draw",
              pointsDelta: result.pointsDelta,
              streak: 0,
            }}
          />

          {/* Huge Playable Viral CTA */}
          <div className="mt-5 flex flex-col items-center gap-2 text-center">
            <button
              type="button"
              id="beat-this-pick-btn"
              disabled={launching}
              onClick={handleBeatThisPick}
              className="btn-coral w-full"
            >
              {launching ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Entering Live Duel...</span>
                </>
              ) : (
                <>
                  <Zap className="h-5 w-5" strokeWidth={2.4} />
                  <span>Beat This Pick — Play a 30s Duel →</span>
                </>
              )}
            </button>
            <span className="text-xs text-[var(--muted)]">
              Instant matchmaking · 12s blind pick · Zero sign-up required.
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
