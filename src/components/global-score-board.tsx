"use client";

import React, { useState } from "react";
import { ChevronRight, Flame } from "lucide-react";
import { TickerAvatar } from "@/components/ticker-avatar";
import { countryCodeToFlag } from "@/lib/countries";
import { formatReturnPct } from "@/lib/scoring";
import type { LeaderboardEntry, TopPickConsensusItem } from "@/lib/types";
import { getAsset } from "@/lib/universe";

interface GlobalScoreBoardProps {
  topPlayers: LeaderboardEntry[];
  hotStreaks: LeaderboardEntry[];
  top10Consensus: TopPickConsensusItem[];
  currentPlayerId?: string | null;
  onQuickTrade: (symbol: string, kind: "stock" | "crypto") => void;
}

export function GlobalScoreBoard({
  topPlayers,
  hotStreaks,
  top10Consensus,
  currentPlayerId,
  onQuickTrade,
}: GlobalScoreBoardProps) {
  const [tab, setTab] = useState<"top10" | "streaks">("top10");
  const rows = tab === "top10" ? topPlayers.slice(0, 10) : hotStreaks.slice(0, 10);

  return (
    <section
      id="global-score-section"
      aria-label="Global score table and Top 10 daily picks"
      className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Left / Top: What the Top 10 Picked Today (5 cols on lg) */}
      <div className="tv-card flex flex-col justify-between p-5 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-heading m-0">
              <span>What Top 10 picked today</span>
              <ChevronRight className="h-4 w-4 text-[var(--muted)]" strokeWidth={2.5} />
            </h2>
          </div>
          <p className="mt-1 text-[0.76rem] text-[var(--muted)]">
            Live consensus from the #1–#10 highest-ranked players worldwide.
          </p>

          <div className="mt-3 divide-y divide-[var(--line)]">
            {top10Consensus.slice(0, 5).map((item) => {
              const asset = getAsset(item.symbol);
              const longShare = Math.round((item.longCount / Math.max(1, item.count)) * 100);
              const pos = item.avgReturnPct >= 0;

              return (
                <div key={item.symbol} className="py-3 first:pt-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TickerAvatar symbol={item.symbol} size={32} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[0.86rem] font-semibold text-[var(--ink)]">
                            {asset?.name ?? item.symbol}
                          </span>
                          <span className="ticker-pill">{item.symbol}</span>
                        </div>
                        <div className="mt-0.5 text-[0.72rem] text-[var(--muted)]">
                          <strong className="font-semibold text-[var(--ink)]">
                            {item.count} of Top 10
                          </strong>{" "}
                          · {item.longCount}▲ / {item.shortCount}▼
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <div
                          className="tabular text-[0.84rem] font-semibold"
                          style={{ color: pos ? "var(--up)" : "var(--down)" }}
                        >
                          {formatReturnPct(item.avgReturnPct)}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onQuickTrade(item.symbol, asset?.kind ?? "stock")
                          }
                          className="text-[0.7rem] font-semibold text-[var(--accent)] hover:underline"
                        >
                          Duel ›
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Long vs Short Consensus Split Bar */}
                  <div className="split-bar mt-2 !h-[5px]">
                    {item.longCount > 0 && (
                      <div
                        className="h-full rounded-l-full"
                        style={{ width: `${longShare}%`, background: "var(--up)" }}
                      />
                    )}
                    {item.shortCount > 0 && (
                      <div
                        className="h-full rounded-r-full"
                        style={{ width: `${100 - longShare}%`, background: "var(--down)" }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3 border-t border-[var(--line)] pt-3 text-[0.72rem] text-[var(--muted)]">
          Lock your Daily Duel pick to publish your call onto the board.
        </div>
      </div>

      {/* Right / Bottom: Global Score Table (7 cols on lg) */}
      <div className="tv-card flex flex-col p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-heading m-0">
            <span>Global score table</span>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" strokeWidth={2.5} />
          </h2>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              id="board-top10-tab"
              onClick={() => setTab("top10")}
              className={`pill-control !h-7 !px-3 !text-xs ${
                tab === "top10" ? "pill-control-active" : ""
              }`}
            >
              Top 10
            </button>
            <button
              type="button"
              id="board-streaks-tab"
              onClick={() => setTab("streaks")}
              className={`pill-control !h-7 !px-3 !text-xs ${
                tab === "streaks" ? "pill-control-active" : ""
              }`}
            >
              <Flame className="h-3 w-3 text-[var(--accent)]" /> Streaks
            </button>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[0.83rem]">
            <thead>
              <tr className="border-b border-[var(--line)] text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--muted)]">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-3">Player</th>
                <th className="py-2 pr-3">Today&apos;s Pick</th>
                <th className="hidden py-2 pr-3 text-right sm:table-cell">W–L</th>
                <th className="py-2 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {rows.map((row) => {
                const isMe = currentPlayerId === row.id;
                const ret = row.todayReturnPct;
                return (
                  <tr
                    key={row.id}
                    className={
                      isMe ? "bg-[rgba(var(--accent-rgb),0.09)]" : "hover:bg-[rgba(var(--ink-rgb),0.02)]"
                    }
                  >
                    <td className="tabular py-2.5 pr-2 font-bold text-[var(--muted)]">
                      {row.rank <= 3 ? (
                        <span
                          className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold"
                          style={{
                            background:
                              row.rank === 1
                                ? "var(--accent)"
                                : "rgba(var(--ink-rgb), 0.08)",
                            color: row.rank === 1 ? "#ffffff" : "var(--ink)",
                          }}
                        >
                          {row.rank}
                        </span>
                      ) : (
                        row.rank
                      )}
                    </td>

                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="text-base leading-none">
                          {countryCodeToFlag(row.countryCode)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                            <span className="truncate">{row.handle}</span>
                            {isMe && (
                              <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                YOU
                              </span>
                            )}
                          </div>
                          {row.currentStreak >= 2 && (
                            <div className="tabular text-[0.7rem] font-medium text-[var(--up)]">
                              🔥 {row.currentStreak} streak · Elo {row.elo}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 pr-3">
                      {row.todayPickSymbol ? (
                        <div className="flex items-center gap-2">
                          <TickerAvatar symbol={row.todayPickSymbol} size={22} />
                          <span className="ticker-pill">
                            {row.todayPickSymbol}{" "}
                            {row.todayPickDirection === "down" ? "▼" : "▲"}
                          </span>
                          {ret !== null && (
                            <span
                              className="tabular hidden text-[0.76rem] font-semibold md:inline"
                              style={{ color: ret >= 0 ? "var(--up)" : "var(--down)" }}
                            >
                              {formatReturnPct(ret)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--muted)]">—</span>
                      )}
                    </td>

                    <td className="tabular hidden py-2.5 pr-3 text-right text-[0.78rem] text-[var(--muted)] sm:table-cell">
                      {row.wins}–{row.losses}
                    </td>

                    <td className="tabular py-2.5 text-right font-bold text-[var(--ink)]">
                      {row.points >= 0 ? `+${row.points}` : row.points}
                      <span className="unit-usd">PTS</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
