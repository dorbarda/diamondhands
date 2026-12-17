"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Check, ChevronRight, Clock, Share2, X } from "lucide-react";
import { TickerAvatar } from "@/components/ticker-avatar";
import { TickerPicker } from "@/components/ticker-picker";
import { formatReturnPct } from "@/lib/scoring";
import type { DailyDayCell, DailyDuelState, Direction } from "@/lib/types";
import { formatNumericPrice, getAsset } from "@/lib/universe";

interface DailyDuelCardProps {
  daily: DailyDuelState | null;
  onDailyUpdated: (daily: DailyDuelState) => void;
}

function formatTimeUntil(iso: string | undefined, nowMs: number): string {
  if (!iso) return "";
  const diff = Math.max(0, new Date(iso).getTime() - nowMs);
  const totalMin = Math.floor(diff / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function cellToEmoji(cell: DailyDayCell, isTodayBeating: boolean | null): string {
  if (cell.status === "win") return "🟩";
  if (cell.status === "loss") return "🟥";
  if (cell.status === "pending") {
    return isTodayBeating ? "🟩" : "🟨";
  }
  return "⬜";
}

export function DailyDuelCard({ daily, onDailyUpdated }: DailyDuelCardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [pickAssetType, setPickAssetType] = useState<"stocks" | "crypto">("stocks");
  const [symbol, setSymbol] = useState<string | null>("NVDA");
  const [direction, setDirection] = useState<Direction>("up");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    const update = () => setNowMs(Date.now());
    const initTimer = setTimeout(update, 0);
    const id = setInterval(update, 60_000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(id);
    };
  }, []);

  if (!daily) return null;

  const lockDailyPick = async () => {
    if (!symbol) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, direction }),
      });
      if (res.ok) {
        const data = (await res.json()) as { daily?: DailyDuelState };
        if (data.daily) {
          onDailyUpdated(data.daily);
          setModalOpen(false);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const weekCells = daily.weekGrid ?? [];
  const emojiGrid = weekCells
    .map((c) => cellToEmoji(c, daily.myPick ? daily.myPick.beatingBenchmark : null))
    .join("");

  const shareDaily = async () => {
    if (!daily.myPick) return;
    const arrow = daily.myPick.direction === "up" ? "▲" : "▼";
    const status = daily.myPick.beatingBenchmark
      ? `✅ Beating ${daily.benchmarkSymbol} by +${daily.myPick.spreadBps} bps`
      : `⏳ Tracking vs ${daily.benchmarkSymbol} (${daily.myPick.spreadBps} bps)`;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const text = [
      `DiamondHands 💎 Daily Duel (${daily.dateKey})`,
      emojiGrid ? `${emojiGrid}  🔥 ${daily.dailyStreak}-day streak` : `🔥 ${daily.dailyStreak}-day streak`,
      `My Pick: $${daily.myPick.symbol} ${arrow} ${formatReturnPct(daily.myPick.returnPct)}  vs  $${daily.benchmarkSymbol} ${formatReturnPct(daily.benchmarkReturnPct)}`,
      status,
      origin ? `Play Daily Duel → ${origin}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const pickAsset = daily.myPick ? getAsset(daily.myPick.symbol) : null;
  const countdownText = nowMs > 0 ? formatTimeUntil(daily.nextSettleAt, nowMs) : "";

  return (
    <>
      <section
        id="daily-duel-card"
        aria-label="Daily Duel challenge"
        className="tv-card mt-5 p-5"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-heading m-0">
                <span>Daily Duel · Beat {daily.benchmarkSymbol}</span>
                <ChevronRight className="h-4 w-4 text-[var(--muted)]" strokeWidth={2.5} />
              </h2>
              <span className="ticker-pill">
                <Calendar className="mr-1 h-3 w-3" /> {daily.dateKey}
              </span>
              {countdownText && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[rgba(var(--ink-rgb),0.06)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted)]">
                  <Clock className="h-3 w-3" /> Settles in {countdownText}
                </span>
              )}
              {daily.dailyStreak > 0 && (
                <span className="rounded-md bg-[rgba(var(--accent-rgb),0.12)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                  🔥 {daily.dailyStreak}-day streak
                </span>
              )}
            </div>
            <p className="mt-1 text-[0.82rem] text-[var(--muted)]">
              One global pick every day to beat{" "}
              <strong className="font-semibold text-[var(--ink)]">
                S&amp;P 500 ({formatReturnPct(daily.benchmarkReturnPct)})
              </strong>
              . {daily.totalParticipants.toLocaleString()} players locked in today (+2 pts if you beat SPY).
            </p>

            {/* Wordle-style 7-Day Streak Grid */}
            {weekCells.length > 0 && (
              <div
                id="daily-wordle-grid"
                className="mt-2.5 flex flex-wrap items-center gap-1.5"
                aria-label="Last 7 days Daily Duel results"
              >
                <span className="mr-1 text-[11px] font-semibold text-[var(--muted)]">
                  7-Day Tape:
                </span>
                {weekCells.map((cell) => {
                  const bg =
                    cell.status === "win"
                      ? "var(--up)"
                      : cell.status === "loss"
                        ? "var(--down)"
                        : cell.status === "pending"
                          ? daily.myPick?.beatingBenchmark
                            ? "var(--up)"
                            : "var(--accent)"
                          : "rgba(var(--ink-rgb), 0.1)";
                  const title =
                    cell.status === "win"
                      ? `${cell.dateKey}: Beat SPY`
                      : cell.status === "loss"
                        ? `${cell.dateKey}: Trailed SPY`
                        : cell.status === "pending"
                          ? `${cell.dateKey}: Active today`
                          : `${cell.dateKey}: No pick`;
                  return (
                    <span
                      key={cell.dateKey}
                      title={title}
                      className="inline-block h-4 w-4 rounded-[4px] border border-[rgba(var(--ink-rgb),0.1)]"
                      style={{ background: bg }}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {!daily.myPick ? (
            <button
              type="button"
              id="open-daily-pick-btn"
              onClick={() => setModalOpen(true)}
              className="btn-coral btn-coral-sm shrink-0"
            >
              Lock Today&apos;s Pick (+1 pt)
            </button>
          ) : (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                id="share-daily-btn"
                onClick={shareDaily}
                className="pill-control !h-9 !text-xs"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--up)]" /> Copied Grid
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" /> Share Daily
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="pill-control !h-9 !text-xs"
              >
                Switch Pick
              </button>
            </div>
          )}
        </div>

        {/* Active Daily Pick Scorecard */}
        {daily.myPick && (
          <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <TickerAvatar symbol={daily.myPick.symbol} size={34} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[0.88rem] font-semibold text-[var(--ink)]">
                      {pickAsset?.name ?? daily.myPick.symbol}
                    </span>
                    <span className="ticker-pill">
                      {daily.myPick.symbol}{" "}
                      {daily.myPick.direction === "up" ? "▲" : "▼"}
                    </span>
                  </div>
                  <div className="tabular text-[0.74rem] text-[var(--muted)]">
                    Last {formatNumericPrice(daily.myPick.currentPrice)} USD · vs{" "}
                    {daily.benchmarkSymbol} {formatReturnPct(daily.benchmarkReturnPct)}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div
                  className="tabular text-[0.98rem] font-bold"
                  style={{
                    color: daily.myPick.returnPct >= 0 ? "var(--up)" : "var(--down)",
                  }}
                >
                  {formatReturnPct(daily.myPick.returnPct)}
                </div>
                <div
                  className="tabular text-[0.74rem] font-semibold"
                  style={{
                    color: daily.myPick.beatingBenchmark ? "var(--up)" : "var(--accent)",
                  }}
                >
                  {daily.myPick.beatingBenchmark
                    ? `Beating ${daily.benchmarkSymbol} by +${daily.myPick.spreadBps} bps`
                    : `${daily.myPick.spreadBps} bps vs ${daily.benchmarkSymbol}`}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Daily Duel Picker Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(17,17,16,0.52)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Lock Today's Daily Duel Pick"
            className="animate-sheet w-full max-w-[560px] rounded-t-[20px] border border-[var(--line)] bg-[var(--card)] p-5 text-[var(--ink)] shadow-2xl sm:rounded-[16px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold">
                  Daily Duel · Beat {daily.benchmarkSymbol} ({daily.dateKey})
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Pick any stock or crypto to beat today&apos;s benchmark and appear on the board.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="icon-circle !h-8 !w-8"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPickAssetType("stocks");
                  setSymbol("NVDA");
                }}
                className={`pill-control !h-8 !px-3.5 !text-xs ${
                  pickAssetType === "stocks" ? "pill-control-active" : ""
                }`}
              >
                US Stocks
              </button>
              <button
                type="button"
                onClick={() => {
                  setPickAssetType("crypto");
                  setSymbol("BTC");
                }}
                className={`pill-control !h-8 !px-3.5 !text-xs ${
                  pickAssetType === "crypto" ? "pill-control-active" : ""
                }`}
              >
                Crypto 24/7
              </button>
            </div>

            <TickerPicker
              priceSource={pickAssetType === "crypto" ? "live_crypto" : "live_stocks"}
              selectedSymbol={symbol}
              direction={direction}
              onSelectSymbol={setSymbol}
              onChangeDirection={setDirection}
              onConfirm={lockDailyPick}
              submitting={submitting}
              confirmLabel={
                symbol
                  ? `Lock Daily Pick: ${symbol} ${direction === "up" ? "▲ LONG" : "▼ SHORT"}`
                  : "Select a ticker"
              }
            />
          </div>
        </div>
      )}
    </>
  );
}
