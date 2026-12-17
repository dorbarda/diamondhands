"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Clock, History } from "lucide-react";
import { TickerAvatar } from "@/components/ticker-avatar";
import { countryCodeToFlag } from "@/lib/countries";
import { computeBpsSpread, formatReturnPct, TIMEFRAME_CONFIG } from "@/lib/scoring";
import type { DuelView } from "@/lib/types";

interface ActiveContestsStripProps {
  onOpenHistory: () => void;
  refreshTrigger?: number;
}

function formatRemaining(endsAt: string | null, nowMs: number): string {
  if (!endsAt) return "Live";
  const diff = Math.max(0, new Date(endsAt).getTime() - nowMs);
  if (diff <= 0) return "Settling...";
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export function ActiveContestsStrip({
  onOpenHistory,
  refreshTrigger = 0,
}: ActiveContestsStripProps) {
  const router = useRouter();
  const [duels, setDuels] = useState<DuelView[]>([]);
  const [nowMs, setNowMs] = useState<number>(0);

  const loadActive = useCallback(() => {
    fetch("/api/duels/async", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { duels?: DuelView[] } | null) => {
        if (d?.duels) setDuels(d.duels);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadActive();
    const pollId = setInterval(loadActive, 10_000);
    return () => clearInterval(pollId);
  }, [loadActive, refreshTrigger]);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const init = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, []);

  const liveDuels = duels.filter(
    (d) => d.status === "live" || d.status === "picking" || d.status === "waiting_async"
  );
  const settledCount = duels.filter((d) => d.status === "settled").length;

  if (liveDuels.length === 0) return null;

  return (
    <section
      id="active-contests-section"
      aria-label="Your active live contests"
      className="animate-rise delay-4 mt-8 w-full"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="section-heading m-0">
            <span className="inline-block h-2 w-2 rounded-full bg-[var(--up)]" />
            <span>Your active contests</span>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" strokeWidth={2.5} />
          </h2>
          <span className="tabular rounded-md bg-[rgba(var(--accent-rgb),0.14)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
            {liveDuels.length} live
          </span>
        </div>

        {settledCount > 0 && (
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--ink)]"
          >
            <History className="h-3.5 w-3.5" />
            <span>Recent settled ({settledCount})</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {liveDuels.map((d) => {
          const myRet = d.myPick.returnPct ?? 0;
          const oppRet = d.opponentPick.returnPct ?? 0;
          const spreadBps = computeBpsSpread(myRet, oppRet);
          const leading = spreadBps > 0;
          const trailing = spreadBps < 0;
          const fillPct = Math.min(86, Math.max(14, 50 + spreadBps * 0.45));
          const tfMeta = TIMEFRAME_CONFIG[d.timeframe];

          return (
            <button
              key={d.id}
              type="button"
              data-active-contest={d.id}
              onClick={() => router.push(`/duel/${d.id}`)}
              className="tv-card group flex flex-col justify-between gap-3 p-4 text-left transition hover:border-[var(--accent-edge)]"
            >
              {/* Top Row: Timeframe + Countdown + Spread Badge */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="ticker-pill">
                    {tfMeta.shortLabel} · ±{tfMeta.points}pt
                  </span>
                  <span className="tabular inline-flex items-center gap-1 text-[0.72rem] font-semibold text-[var(--muted)]">
                    <Clock className="h-3 w-3" />
                    {nowMs > 0 ? formatRemaining(d.endsAt, nowMs) : "Live"}
                  </span>
                </div>

                <span
                  className="tabular rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    background: leading
                      ? "var(--up-bg)"
                      : trailing
                        ? "var(--down-bg)"
                        : "rgba(var(--ink-rgb), 0.06)",
                    color: leading
                      ? "var(--up)"
                      : trailing
                        ? "var(--down)"
                        : "var(--muted)",
                  }}
                >
                  {leading
                    ? `+${spreadBps} bps`
                    : trailing
                      ? `${spreadBps} bps`
                      : "EVEN"}
                </span>
              </div>

              {/* Middle Row: You vs Rival */}
              <div className="flex items-center justify-between gap-2">
                {/* My Pick */}
                <div className="flex min-w-0 items-center gap-2">
                  {d.myPick.symbol && <TickerAvatar symbol={d.myPick.symbol} size={30} />}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[0.84rem] font-bold text-[var(--ink)]">
                      <span>{d.myPick.symbol ?? "—"}</span>
                      <span
                        style={{
                          color: d.myPick.direction === "down" ? "var(--down)" : "var(--up)",
                        }}
                      >
                        {d.myPick.direction === "down" ? "▼" : "▲"}
                      </span>
                    </div>
                    <div
                      className="tabular text-[0.76rem] font-semibold"
                      style={{ color: myRet >= 0 ? "var(--up)" : "var(--down)" }}
                    >
                      {formatReturnPct(myRet)}
                    </div>
                  </div>
                </div>

                <span className="text-[11px] font-bold text-[var(--muted)]">vs</span>

                {/* Rival Pick (only username + country flag shown) */}
                <div className="flex min-w-0 items-center gap-2 text-right">
                  <div className="min-w-0">
                    <div className="flex items-center justify-end gap-1 text-[0.84rem] font-bold text-[var(--ink)]">
                      <span>{d.opponentPick.symbol ?? "???"}</span>
                      {d.opponentPick.direction && (
                        <span
                          style={{
                            color:
                              d.opponentPick.direction === "down"
                                ? "var(--down)"
                                : "var(--up)",
                          }}
                        >
                          {d.opponentPick.direction === "down" ? "▼" : "▲"}
                        </span>
                      )}
                    </div>
                    <div
                      className="tabular text-[0.76rem] font-semibold"
                      style={{ color: oppRet >= 0 ? "var(--up)" : "var(--down)" }}
                    >
                      {formatReturnPct(oppRet)}
                    </div>
                  </div>
                  {d.opponentPick.symbol && (
                    <TickerAvatar symbol={d.opponentPick.symbol} size={30} />
                  )}
                </div>
              </div>

              {/* Bottom: Rival identity + live momentum bar */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[0.7rem] text-[var(--muted)]">
                  <span className="truncate font-medium">
                    vs {countryCodeToFlag(d.opponent?.countryCode)}{" "}
                    {d.opponent?.handle ?? "Rival"}
                  </span>
                  <span className="font-semibold text-[var(--accent)] group-hover:underline">
                    Open Arena ›
                  </span>
                </div>
                <div className="split-bar !h-[5px]">
                  <div
                    className="h-full rounded-l-full transition-all duration-300"
                    style={{ width: `${fillPct}%`, background: "var(--up)" }}
                  />
                  <div
                    className="h-full flex-1 rounded-r-full transition-all duration-300"
                    style={{ background: "var(--accent)" }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
