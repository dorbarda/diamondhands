"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Globe,
  Link2,
  Loader2,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useApp } from "@/components/app-provider";
import { TickerPicker } from "@/components/ticker-picker";
import { countryCodeToFlag } from "@/lib/countries";
import { resolvePriceSource } from "@/lib/market-hours";
import { formatReturnPct, TIMEFRAME_CONFIG } from "@/lib/scoring";
import { playSound } from "@/lib/sound";
import type { Direction, MarketMode, RecentDuelItem, Timeframe } from "@/lib/types";

const TIMEFRAMES: { id: Timeframe; label: string; pts: string }[] = [
  { id: "30s", label: "30s", pts: "+1" },
  { id: "1m", label: "1m", pts: "+1" },
  { id: "1h", label: "1h", pts: "+2" },
  { id: "1d", label: "1d", pts: "+3" },
];

const MARKETS: { id: MarketMode; label: string }[] = [
  { id: "auto", label: "Auto 24/7" },
  { id: "stocks", label: "US Stocks" },
  { id: "crypto", label: "Crypto" },
  { id: "replay", label: "Replay Tape" },
];

export function LandingView() {
  const router = useRouter();
  const { marketStatus, soundEnabled, refreshSession } = useApp();

  const [timeframe, setTimeframe] = useState<Timeframe>("30s");
  const [marketMode, setMarketMode] = useState<MarketMode>("auto");
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("Looking for a stranger...");
  const [recentDuels, setRecentDuels] = useState<RecentDuelItem[]>([]);

  // Friend Invite state
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviteDuelId, setInviteDuelId] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [creatingInvite, setCreatingInvite] = useState(false);

  // Async 1h/1d Pick Modal state
  const [asyncModalOpen, setAsyncModalOpen] = useState(false);
  const [asyncSymbol, setAsyncSymbol] = useState<string | null>("BTC");
  const [asyncDirection, setAsyncDirection] = useState<Direction>("up");
  const [asyncSubmitting, setAsyncSubmitting] = useState(false);

  const queueIdRef = useRef<string | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanupSearch = useCallback(() => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    fetch("/api/leaderboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { recentDuels?: RecentDuelItem[] }) => {
        if (d.recentDuels) setRecentDuels(d.recentDuels.slice(0, 6));
      })
      .catch(() => {});

    return () => {
      cleanupSearch();
    };
  }, [cleanupSearch]);

  const navigateToDuel = useCallback(
    (duelId: string) => {
      cleanupSearch();
      queueIdRef.current = null;
      playSound("match", soundEnabled);
      router.push(`/duel/${duelId}`);
    },
    [cleanupSearch, router, soundEnabled]
  );

  const cancelSearch = async () => {
    cleanupSearch();
    const qid = queueIdRef.current;
    queueIdRef.current = null;
    setSearching(false);
    if (qid) {
      await fetch("/api/matchmaking/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueId: qid }),
      }).catch(() => {});
    }
  };

  const startDuel = async () => {
    if (timeframe === "1h" || timeframe === "1d") {
      const resolved = resolvePriceSource(marketMode, timeframe);
      setAsyncSymbol(resolved === "live_crypto" ? "BTC" : "NVDA");
      setAsyncDirection("up");
      setAsyncModalOpen(true);
      return;
    }

    setSearching(true);
    setSearchMessage("Matching with a rival worldwide...");

    try {
      const res = await fetch("/api/matchmaking/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeframe, marketMode }),
      });
      const data = (await res.json()) as {
        matched?: boolean;
        queueId?: string;
        duelId?: string | null;
      };

      if (data.matched && data.duelId) {
        navigateToDuel(data.duelId);
        return;
      }

      if (!data.queueId) {
        setSearching(false);
        return;
      }

      const qid = data.queueId;
      queueIdRef.current = qid;

      // Subscribe via SSE for instant human match push
      const es = new EventSource(`/api/events?queueId=${encodeURIComponent(qid)}`);
      sseRef.current = es;
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type?: string; duelId?: string };
          if (msg.type === "queue_matched" && msg.duelId) {
            navigateToDuel(msg.duelId);
          }
        } catch {
          // ignore
        }
      };

      // Heartbeat + poll backup every 900ms
      pollTimerRef.current = setInterval(async () => {
        if (!queueIdRef.current) return;
        try {
          const checkRes = await fetch(
            `/api/matchmaking/join?queueId=${encodeURIComponent(qid)}`,
            { cache: "no-store" }
          );
          const check = (await checkRes.json()) as {
            status?: string;
            duelId?: string | null;
          };
          if (check.status === "matched" && check.duelId) {
            navigateToDuel(check.duelId);
          }
        } catch {
          // retry next tick
        }
      }, 900);

      // 4-second Ghost/Bot fallback so players NEVER wait in a dead lobby
      fallbackTimerRef.current = setTimeout(async () => {
        if (queueIdRef.current !== qid) return;
        setSearchMessage("Locking in rival...");
        try {
          const fbRes = await fetch("/api/matchmaking/fallback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ queueId: qid }),
          });
          const fb = (await fbRes.json()) as { duelId?: string | null };
          if (fb.duelId) {
            navigateToDuel(fb.duelId);
            return;
          }
        } catch {
          // ignore
        }
        setSearching(false);
      }, 3600);
    } catch {
      setSearching(false);
    }
  };

  const launchAsyncDuel = async () => {
    if (!asyncSymbol || (timeframe !== "1h" && timeframe !== "1d")) return;
    setAsyncSubmitting(true);
    try {
      const res = await fetch("/api/duels/async", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeframe,
          marketMode,
          symbol: asyncSymbol,
          direction: asyncDirection,
        }),
      });
      const data = (await res.json()) as { duelId?: string };
      if (data.duelId) {
        setAsyncModalOpen(false);
        void refreshSession();
        navigateToDuel(data.duelId);
      }
    } finally {
      setAsyncSubmitting(false);
    }
  };

  const handleCreateInvite = async () => {
    setCreatingInvite(true);
    try {
      const res = await fetch("/api/duels/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeframe: timeframe === "1h" || timeframe === "1d" ? "30s" : timeframe,
          marketMode,
        }),
      });
      const data = (await res.json()) as { duelId?: string; inviteCode?: string };
      if (data.inviteCode && data.duelId) {
        setInviteCode(data.inviteCode);
        setInviteDuelId(data.duelId);
        const url = `${window.location.origin}/d/${data.inviteCode}`;
        await navigator.clipboard.writeText(url).catch(() => {});
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 2400);
      }
    } finally {
      setCreatingInvite(false);
    }
  };

  const copyInviteAgain = async () => {
    if (!inviteCode) return;
    const url = `${window.location.origin}/d/${inviteCode}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setInviteCopied(true);
    setTimeout(() => setInviteCopied(false), 2000);
  };

  const marketOpen = marketStatus?.isOpen ?? false;
  const resolvedPreviewSource =
    marketMode === "crypto"
      ? "live_crypto"
      : marketMode === "replay"
        ? "replay"
        : marketMode === "stocks"
          ? marketOpen
            ? "live_stocks"
            : "replay"
          : marketOpen
            ? "live_stocks"
            : timeframe === "1h" || timeframe === "1d"
              ? "live_crypto"
              : "replay";
  const modeHint =
    resolvedPreviewSource === "live_stocks"
      ? "Live NYSE/NASDAQ quotes"
      : resolvedPreviewSource === "live_crypto"
        ? "Live 24/7 crypto quotes"
        : "Real historical 1m stock tape (date hidden until bell)";

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <Navbar />

      {/* Main single-column centered Trading Floor hero */}
      <main className="mx-auto flex w-full max-w-[660px] flex-1 flex-col items-center px-5 pb-14 pt-8 text-center sm:pt-12">
        {/* Crisp Trading Floor Market Status Ticket */}
        <div className="animate-rise inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-1 text-[0.74rem] font-medium text-[var(--muted)] shadow-xs">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ background: marketStatus?.isOpen ? "var(--up)" : "var(--accent)" }}
          />
          <span>
            {marketStatus?.isOpen
              ? `NYSE / NASDAQ Open (${marketStatus.etTime})`
              : "US Markets Closed"}
          </span>
          <span className="text-[var(--line)]">|</span>
          <span className="font-mono-ticker font-bold text-[var(--ink)]">{modeHint}</span>
        </div>

        <h1 className="hero-title animate-rise delay-1 m-0 mt-5">
          Pick a stock.{" "}
          <span className="hero-accent-word">Hold your nerve.</span>
        </h1>

        <p className="animate-rise delay-2 mt-4 max-w-[46ch] text-[0.98rem] leading-[1.65] text-[var(--muted)]">
          One tap pairs you with a rival anywhere in the world. Blind-pick a stock or crypto, call{" "}
          <strong className="font-bold text-[var(--up)]">UP ▲</strong> or{" "}
          <strong className="font-bold text-[var(--down)]">DOWN ▼</strong>, and race live on the tape. Zero sign-up.
        </p>

        {/* Primary Coral CTA + Segmented Control Console */}
        <div className="paper-card animate-rise delay-3 mt-7 flex w-full max-w-[500px] flex-col items-center gap-4 p-4 sm:p-5">
          {/* Segmented Timeframe Selector */}
          <div className="flex w-full flex-col items-center gap-2.5">
            <div
              className="segment-bar w-full justify-between"
              role="group"
              aria-label="Duel timeframe"
            >
              {TIMEFRAMES.map((tf) => {
                const active = timeframe === tf.id;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    id={`tf-${tf.id}-btn`}
                    disabled={searching}
                    onClick={() => setTimeframe(tf.id)}
                    className={`segment-item flex-1 ${
                      active ? "segment-item-active" : ""
                    }`}
                  >
                    <span className="tabular font-mono-ticker font-bold">{tf.label}</span>
                    <span className="tabular hidden text-[0.7rem] opacity-70 sm:inline">
                      {tf.pts}pt
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Market Mode Pills */}
            <div
              className="flex flex-wrap items-center justify-center gap-1.5"
              role="group"
              aria-label="Market mode"
            >
              {MARKETS.map((m) => {
                const active = marketMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    id={`market-${m.id}-btn`}
                    disabled={searching}
                    onClick={() => setMarketMode(m.id)}
                    className={`pill-control !h-8 !px-3 !text-[0.78rem] ${
                      active ? "pill-control-active" : ""
                    }`}
                  >
                    {m.id === "auto" && <Globe className="h-3.5 w-3.5" />}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Action Slot */}
          <div className="flex min-h-[58px] w-full items-center justify-center">
            {!searching ? (
              <button
                type="button"
                id="start-duel-btn"
                onClick={startDuel}
                className="btn-coral w-full"
              >
                <Zap className="h-5 w-5" strokeWidth={2.4} />
                <span>
                  {timeframe === "1h" || timeframe === "1d"
                    ? `Pick & Start ${timeframe} Contest`
                    : "Enter a Duel"}
                </span>
              </button>
            ) : (
              <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm font-bold">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                  <span>{searchMessage}</span>
                </div>
                <button
                  type="button"
                  id="cancel-search-btn"
                  onClick={cancelSearch}
                  className="pill-control !h-8 !px-3 !text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <p className="animate-rise delay-3 mt-3 max-w-[44ch] text-[0.78rem] text-[var(--muted)]">
          For fun &amp; bragging rights only — zero real money, not financial advice.
        </p>

        {/* 2-Column Live Tape Feed */}
        <section
          aria-label="Recent global duels"
          className="animate-rise delay-4 mt-9 w-full text-left"
        >
          <div className="mb-2.5 flex items-center justify-between px-1">
            <span className="font-mono-ticker text-[0.68rem] font-bold uppercase tracking-[0.09em] text-[var(--muted)]">
              Live Floor Tape
            </span>
            <span className="font-mono-ticker text-[0.72rem] text-[var(--muted)]">
              {TIMEFRAME_CONFIG[timeframe].label} · ±{TIMEFRAME_CONFIG[timeframe].points} pt
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {recentDuels.map((item) => (
              <div
                key={item.id}
                className="paper-card flex flex-col justify-between gap-1.5 px-3.5 py-2.5"
              >
                <div className="font-mono-ticker flex items-center justify-between text-[0.64rem] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                  <span>
                    {item.timeframe} ·{" "}
                    {item.priceSource === "live_crypto"
                      ? "CRYPTO"
                      : item.priceSource === "live_stocks"
                        ? "LIVE"
                        : "TAPE"}
                  </span>
                  <span>{item.isDraw ? "DRAW" : "SETTLED"}</span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[0.86rem]">
                  <span className="truncate font-bold">
                    {countryCodeToFlag(item.winnerCountry)}{" "}
                    <span className="font-mono-ticker">
                      ${item.winnerSymbol} {item.winnerDirection === "up" ? "▲" : "▼"}
                    </span>
                  </span>
                  <span
                    className="tabular font-mono-ticker shrink-0 font-bold"
                    style={{
                      color: item.winnerReturnPct >= 0 ? "var(--up)" : "var(--down)",
                    }}
                  >
                    {formatReturnPct(item.winnerReturnPct)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[0.76rem] text-[var(--muted)]">
                  <span className="truncate">
                    beat {countryCodeToFlag(item.loserCountry)}{" "}
                    <span className="font-mono-ticker">
                      ${item.loserSymbol} {item.loserDirection === "up" ? "▲" : "▼"}
                    </span>
                  </span>
                  <span className="tabular font-mono-ticker shrink-0">
                    {formatReturnPct(item.loserReturnPct)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Private 1v1 Friend Challenge Box */}
        <section className="animate-rise delay-5 paper-card-dashed mt-4 w-full px-4 py-3.5 text-left">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-mono-ticker flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.09em] text-[var(--muted)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Private 1v1 Ticket</span>
              </div>
              <p className="mt-0.5 text-[0.86rem] font-semibold text-[var(--ink)]">
                Challenge a friend directly with a 1-tap duel link.
              </p>
            </div>

            {!inviteCode ? (
              <button
                type="button"
                id="create-invite-btn"
                disabled={creatingInvite}
                onClick={handleCreateInvite}
                className="pill-control shrink-0"
              >
                <Link2 className="h-4 w-4" />
                <span>{creatingInvite ? "Creating..." : "Create Invite Link"}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyInviteAgain}
                  className="font-mono-ticker inline-flex h-9 items-center gap-1.5 rounded-lg bg-[rgba(var(--ink-rgb),0.06)] px-3 text-xs font-bold text-[var(--ink)]"
                >
                  <span>/d/{inviteCode}</span>
                  {inviteCopied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--up)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                  )}
                </button>
                {inviteDuelId && (
                  <button
                    type="button"
                    onClick={() => router.push(`/duel/${inviteDuelId}`)}
                    className="btn-coral btn-coral-sm !min-h-[36px] !px-3.5 !text-xs"
                  >
                    Enter Lobby
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[rgba(var(--ink-rgb),0.08)] px-5 py-4 text-center text-[0.74rem] text-[var(--muted)]">
        DiamondHands · call the tape, hold your nerve, collect every flag.
      </footer>

      {/* 1h / 1d Async Duel Picker Modal */}
      {asyncModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(22,18,15,0.48)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
          onClick={() => setAsyncModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Pick ticker for ${timeframe} duel`}
            className="animate-sheet w-full max-w-[540px] rounded-t-[20px] border border-[var(--line)] bg-[var(--card)] p-5 text-[var(--ink)] shadow-2xl sm:rounded-[18px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">
                  Start a {TIMEFRAME_CONFIG[timeframe].label} (±
                  {TIMEFRAME_CONFIG[timeframe].points} pts)
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Runs in the background — track live P&amp;L anytime in Active Duels.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAsyncModalOpen(false)}
                className="icon-circle !h-8 !w-8"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <TickerPicker
              priceSource={resolvedPreviewSource}
              selectedSymbol={asyncSymbol}
              direction={asyncDirection}
              onSelectSymbol={setAsyncSymbol}
              onChangeDirection={setAsyncDirection}
              onConfirm={launchAsyncDuel}
              submitting={asyncSubmitting}
              confirmLabel={
                asyncSymbol
                  ? `Lock $${asyncSymbol} ${asyncDirection === "up" ? "▲" : "▼"} for ${timeframe}`
                  : "Select a ticker"
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
