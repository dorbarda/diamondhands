"use client";

import React, { useState } from "react";
import { ChevronRight, Flame, Globe, Swords } from "lucide-react";
import { TickerAvatar } from "@/components/ticker-avatar";
import { countryCodeToFlag } from "@/lib/countries";
import { formatReturnPct } from "@/lib/scoring";
import type {
  CountryStanding,
  LeaderboardEntry,
  TopPickConsensusItem,
} from "@/lib/types";
import { getAsset } from "@/lib/universe";

interface GlobalScoreBoardProps {
  topPlayers: LeaderboardEntry[];
  hotStreaks: LeaderboardEntry[];
  top10Consensus: TopPickConsensusItem[];
  countryStandings: CountryStanding[];
  currentPlayerId?: string | null;
  currentCountryCode?: string | null;
  fadingLeader?: boolean;
  onQuickTrade: (symbol: string, kind: "stock" | "crypto") => void;
  onFadeLeader: () => void;
}

export function GlobalScoreBoard({
  topPlayers,
  hotStreaks,
  top10Consensus,
  countryStandings,
  currentPlayerId,
  currentCountryCode,
  fadingLeader,
  onQuickTrade,
  onFadeLeader,
}: GlobalScoreBoardProps) {
  const [tab, setTab] = useState<"top10" | "worldcup" | "streaks">("top10");
  const rows = tab === "top10" ? topPlayers.slice(0, 10) : hotStreaks.slice(0, 10);
  const leader = topPlayers[0] ?? null;

  return (
    <section
      id="global-score-section"
      aria-label="Global score table, Country World Cup, and Top 10 daily picks"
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

        {/* Fade #1 Viral Callout */}
        {leader && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3">
            <div className="min-w-0">
              <div className="text-[0.75rem] font-bold text-[var(--ink)]">
                🗡️ Think #1 is wrong?
              </div>
              <div className="truncate text-[0.71rem] text-[var(--muted)]">
                Beat {countryCodeToFlag(leader.countryCode)} {leader.handle} ({leader.todayPickSymbol ?? "NVDA"}{" "}
                {leader.todayPickDirection === "down" ? "▼" : "▲"}) for Giant Killer badge
              </div>
            </div>
            <button
              type="button"
              id="fade-leader-btn"
              disabled={fadingLeader}
              onClick={onFadeLeader}
              className="btn-coral btn-coral-sm shrink-0 !min-h-[34px] !px-3 !text-xs"
            >
              <Swords className="h-3.5 w-3.5" />
              <span>{fadingLeader ? "..." : "Fade #1"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Right / Bottom: Global Score Table + Country World Cup (7 cols on lg) */}
      <div className="tv-card flex flex-col p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-heading m-0">
            <span>
              {tab === "worldcup" ? "Country World Cup" : "Global score table"}
            </span>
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
              id="board-worldcup-tab"
              onClick={() => setTab("worldcup")}
              className={`pill-control !h-7 !px-3 !text-xs ${
                tab === "worldcup" ? "pill-control-active" : ""
              }`}
            >
              <Globe className="h-3 w-3 text-[var(--accent)]" /> Countries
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
          {tab === "worldcup" ? (
            <table id="world-cup-table" className="w-full border-collapse text-left text-[0.83rem]">
              <thead>
                <tr className="border-b border-[var(--line)] text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-3">Nation</th>
                  <th className="py-2 pr-3 text-right">Traders</th>
                  <th className="hidden py-2 pr-3 text-right sm:table-cell">Wins</th>
                  <th className="py-2 text-right">Nation Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {countryStandings.slice(0, 10).map((c) => {
                  const isMyCountry =
                    currentCountryCode &&
                    c.countryCode.toUpperCase() === currentCountryCode.toUpperCase();
                  return (
                    <tr
                      key={c.countryCode}
                      className={
                        isMyCountry
                          ? "bg-[rgba(var(--accent-rgb),0.09)]"
                          : "hover:bg-[rgba(var(--ink-rgb),0.02)]"
                      }
                    >
                      <td className="tabular py-2.5 pr-2 font-bold text-[var(--muted)]">
                        {c.rank <= 3 ? (
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold"
                            style={{
                              background:
                                c.rank === 1
                                  ? "var(--accent)"
                                  : "rgba(var(--ink-rgb), 0.08)",
                              color: c.rank === 1 ? "#ffffff" : "var(--ink)",
                            }}
                          >
                            {c.rank}
                          </span>
                        ) : (
                          c.rank
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                          <span className="text-lg leading-none">
                            {countryCodeToFlag(c.countryCode)}
                          </span>
                          <span>{c.countryName}</span>
                          {isMyCountry && (
                            <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              YOUR TEAM
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="tabular py-2.5 pr-3 text-right text-[0.78rem] text-[var(--muted)]">
                        {c.players}
                      </td>
                      <td className="tabular hidden py-2.5 pr-3 text-right text-[0.78rem] text-[var(--muted)] sm:table-cell">
                        {c.wins}W
                      </td>
                      <td className="tabular py-2.5 text-right font-bold text-[var(--ink)]">
                        +{c.points}
                        <span className="unit-usd">PTS</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-[0.83rem]">
              <thead>
                <tr className="border-b border-[var(--line)] text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-3">Player</th>
                  <th className="py-2 pr-3">Today&apos;s Pick</th>
                  <th className="hidden py-2 pr-3 text-right sm:table-cell">W–L</th>
                  <th className="py-2 text-right">
                    {tab === "streaks" ? "Streak" : "Score"}
                  </th>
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
                        {tab === "streaks" ? (
                          <div>
                            <div className="text-[var(--accent)]">
                              🔥 {row.currentStreak}
                            </div>
                            <div className="text-[0.68rem] font-medium text-[var(--muted)]">
                              best {row.bestStreak}
                            </div>
                          </div>
                        ) : (
                          <>
                            {row.points >= 0 ? `+${row.points}` : row.points}
                            <span className="unit-usd">PTS</span>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
