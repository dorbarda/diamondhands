"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Globe,
  Link2,
  Loader2,
  Lock,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useApp } from "@/components/app-provider";
import { TickerPicker } from "@/components/ticker-picker";
import { TickerAvatar } from "@/components/ticker-avatar";
import { MiniSparkline } from "@/components/mini-sparkline";
import { DailyDuelCard } from "@/components/daily-duel-card";
import { GlobalScoreBoard } from "@/components/global-score-board";
import { ActiveContestsStrip } from "@/components/active-contests-strip";
import { countryCodeToFlag } from "@/lib/countries";
import { resolvePriceSource } from "@/lib/market-hours";
import { computeBpsSpread, formatReturnPct, TIMEFRAME_CONFIG } from "@/lib/scoring";
import { playSound } from "@/lib/sound";
import type {
  CountryStanding,
  DailyDuelState,
  Direction,
  LeaderboardEntry,
  MarketMode,
  RecentDuelItem,
  Timeframe,
  TopPickConsensusItem,
} from "@/lib/types";
import {
  formatNumericPrice,
  getAsset,
  getAssetSparkline,
  HOT_UNIVERSE,
} from "@/lib/universe";

const TIMEFRAMES: { id: Timeframe; label: string; pts: string }[] = [
  { id: "30s", label: "30s", pts: "+1" },
  { id: "1m", label: "1m", pts: "+1" },
  { id: "1h", label: "1h", pts: "+2" },
  { id: "1d", label: "1d", pts: "+3" },
];

const FEATURED_SYMBOLS = [
  "NVDA",
  "TSLA",
  "BTC",
  "PLTR",
  "SOL",
  "AAPL",
  "MSTR",
  "ETH",
  "META",
  "AMZN",
  "COIN",
  "LLY",
  "AVGO",
  "XRP",
  "RKLB",
  "GLD",
];

export function LandingView() {
  const router = useRouter();
  const {
    player,
    marketStatus,
    soundEnabled,
    activeAsyncCount,
    liveQuotes,
    setOpenSheet,
    refreshSession,
  } = useApp();

  const [timeframe, setTimeframe] = useState<Timeframe>("30s");
  const [asyncMarketMode, setAsyncMarketMode] = useState<MarketMode>("auto");
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("Matching with a rival worldwide...");
  const [recentDuels, setRecentDuels] = useState<RecentDuelItem[]>([]);
  const [topPlayers, setTopPlayers] = useState<LeaderboardEntry[]>([]);
  const [hotStreaks, setHotStreaks] = useState<LeaderboardEntry[]>([]);
  const [top10Consensus, setTop10Consensus] = useState<TopPickConsensusItem[]>([]);
  const [countryStandings, setCountryStandings] = useState<CountryStanding[]>([]);
  const [fadingLeader, setFadingLeader] = useState(false);
  const [daily, setDaily] = useState<DailyDuelState | null>(null);

  // Private Duel & Party Duel modal state
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [launchingPartyMode, setLaunchingPartyMode] = useState<"public" | "private" | null>(null);

  // Async 1h/1d Pick Modal state
  const [asyncModalOpen, setAsyncModalOpen] = useState(false);
  const [asyncSymbol, setAsyncSymbol] = useState<string | null>(null);
  const [asyncDirection, setAsyncDirection] = useState<Direction>("up");
  const [asyncSubmitting, setAsyncSubmitting] = useState(false);

  const featuredScrollRef = useRef<HTMLDivElement | null>(null);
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

  const refreshBoard = useCallback(() => {
    fetch("/api/leaderboard", { cache: "no-store" })
      .then((r) => r.json())
      .then(
        (d: {
          recentDuels?: RecentDuelItem[];
          topPlayers?: LeaderboardEntry[];
          hotStreaks?: LeaderboardEntry[];
          top10Consensus?: TopPickConsensusItem[];
          countryStandings?: CountryStanding[];
        }) => {
          if (d.recentDuels) setRecentDuels(d.recentDuels.slice(0, 5));
          if (d.topPlayers) setTopPlayers(d.topPlayers);
          if (d.hotStreaks) setHotStreaks(d.hotStreaks);
          if (d.top10Consensus) setTop10Consensus(d.top10Consensus);
          if (d.countryStandings) setCountryStandings(d.countryStandings);
        }
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshBoard();

    fetch("/api/daily", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { daily?: DailyDuelState }) => {
        if (d.daily) setDaily(d.daily);
      })
      .catch(() => {});

    return () => {
      cleanupSearch();
    };
  }, [cleanupSearch, refreshBoard]);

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

  const launchMatchmaking = async (tf: Timeframe, mode: MarketMode) => {
    if (tf === "1h" || tf === "1d") {
      const resolved = resolvePriceSource(mode, tf);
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
        body: JSON.stringify({ timeframe: tf, marketMode: mode }),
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

  const startDuel = () => {
    setAsyncMarketMode("auto");
    void launchMatchmaking(timeframe, "auto");
  };

  const quickDuelFromAsset = (symbol: string, kind: "stock" | "crypto") => {
    if (searching) return;
    const nextMode: MarketMode = kind === "crypto" ? "crypto" : "auto";
    setAsyncMarketMode(nextMode);
    if (timeframe === "1h" || timeframe === "1d") {
      setAsyncSymbol(symbol);
      setAsyncDirection("up");
      setAsyncModalOpen(true);
      return;
    }
    void launchMatchmaking(timeframe, nextMode);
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
          marketMode: asyncMarketMode,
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

  const handlePrivateDuel = async () => {
    if (creatingInvite || searching) return;
    setCreatingInvite(true);
    try {
      const res = await fetch("/api/duels/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeframe: timeframe === "1h" || timeframe === "1d" ? "30s" : timeframe,
          marketMode: "auto",
        }),
      });
      const data = (await res.json()) as { duelId?: string; inviteCode?: string };
      if (data.inviteCode && data.duelId) {
        const url = `${window.location.origin}/d/${data.inviteCode}`;
        await navigator.clipboard.writeText(url).catch(() => {});
        playSound("match", soundEnabled);
        router.push(`/duel/${data.duelId}`);
        return;
      }
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleFadeLeader = async () => {
    if (fadingLeader) return;
    setFadingLeader(true);
    try {
      const res = await fetch("/api/duels/fade-leader", { method: "POST" });
      const data = (await res.json()) as { duelId?: string };
      if (data.duelId) {
        navigateToDuel(data.duelId);
        return;
      }
    } finally {
      setFadingLeader(false);
    }
  };

  const handleLaunchParty = async (mode: "public" | "private") => {
    if (launchingPartyMode) return;
    setLaunchingPartyMode(mode);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          timeframe: timeframe === "1m" ? "1m" : "30s",
        }),
      });
      const data = (await res.json()) as { room?: { slug: string } };
      if (data.room?.slug) {
        if (mode === "private") {
          const url = `${window.location.origin}/room/${data.room.slug}`;
          await navigator.clipboard.writeText(url).catch(() => {});
        }
        setPartyModalOpen(false);
        playSound("match", soundEnabled);
        router.push(`/room/${data.room.slug}`);
        return;
      }
    } finally {
      setLaunchingPartyMode(null);
    }
  };

  const scrollFeaturedRight = () => {
    featuredScrollRef.current?.scrollBy({ left: 260, behavior: "smooth" });
  };

  const marketOpen = marketStatus?.isOpen ?? false;
  const resolvedPreviewSource =
    asyncMarketMode === "crypto"
      ? "live_crypto"
      : marketOpen
        ? "live_stocks"
        : timeframe === "1h" || timeframe === "1d"
          ? "live_crypto"
          : "replay";

  const statusLabel = marketOpen
    ? `Markets Open (${marketStatus?.etTime}) · Live US Stocks`
    : "Play 24/7 · Live Crypto & After-Hours Stocks";

  const featuredAssets = useMemo(
    () =>
      FEATURED_SYMBOLS.map((sym) => getAsset(sym)).filter(
        (a): a is NonNullable<typeof a> => Boolean(a)
      ),
    []
  );

  const spotlightAsset =
    !marketOpen && (timeframe === "1h" || timeframe === "1d")
      ? getAsset("BTC") ?? HOT_UNIVERSE[0]
      : getAsset("NVDA") ?? HOT_UNIVERSE[0];
  const spotlightSeries = useMemo(
    () => getAssetSparkline(spotlightAsset.symbol, spotlightAsset.dayChangePct),
    [spotlightAsset]
  );

  const secondaryRows = useMemo(() => {
    const syms =
      !marketOpen && (timeframe === "1h" || timeframe === "1d")
        ? ["ETH", "SOL", "DOGE"]
        : ["TSLA", "AAPL", "BTC"];
    return syms
      .map((s) => getAsset(s))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [marketOpen, timeframe]);

  // Compute Long vs Short arena split from recent global duels
  const arenaSplit = useMemo(() => {
    if (recentDuels.length === 0) return { longPct: 62, shortPct: 38 };
    let longs = 0;
    let total = 0;
    for (const d of recentDuels) {
      total += 2;
      if (d.winnerDirection === "up") longs += 1;
      if (d.loserDirection === "up") longs += 1;
    }
    const longPct = Math.round((longs / Math.max(1, total)) * 100);
    return { longPct, shortPct: 100 - longPct };
  }, [recentDuels]);

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[920px] flex-1 flex-col px-4 pb-14 pt-7 sm:px-5 sm:pt-10">
        {/* Centered Hero + Instant Duel Console (instant first paint — no opacity-0 delay) */}
        <section className="mx-auto flex w-full max-w-[540px] flex-col items-center text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-1 text-[0.74rem] font-medium text-[var(--muted)]">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: marketOpen ? "var(--up)" : "var(--accent)" }}
            />
            <span className="font-semibold text-[var(--ink)]">{statusLabel}</span>
          </div>

          <h1 className="hero-title m-0 mt-4">
            Pick a stock.{" "}
            <span className="hero-accent-word">Hold your nerve.</span>
          </h1>

          <p className="mt-3 max-w-[46ch] text-[0.95rem] leading-[1.55] text-[var(--muted)]">
            1v1 stock &amp; crypto duels against rivals worldwide. Call{" "}
            <strong className="font-semibold text-[var(--up)]">Long ▲</strong> or{" "}
            <strong className="font-semibold text-[var(--down)]">Short ▼</strong>, and race on the chart. Zero sign-up.
          </p>

          <div className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-2 text-[0.74rem] font-semibold text-[var(--muted)]">
            <span className="rounded-md bg-[rgba(var(--ink-rgb),0.05)] px-2 py-0.5 text-[var(--ink)]">
              1. Pick ticker
            </span>
            <span>·</span>
            <span className="rounded-md bg-[rgba(var(--ink-rgb),0.05)] px-2 py-0.5 text-[var(--ink)]">
              2. Reveal
            </span>
            <span>·</span>
            <span className="rounded-md bg-[rgba(var(--ink-rgb),0.05)] px-2 py-0.5 text-[var(--ink)]">
              3. Race 30s
            </span>
          </div>

          {/* Compact Duel Launch Card — Just Timeframe + 1-Tap CTA */}
          <div className="tv-card mt-5 flex w-full flex-col items-center gap-3.5 p-4 sm:p-5">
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
                    <span className="tabular font-bold">{tf.label}</span>
                    <span className="tabular hidden text-[0.7rem] opacity-70 sm:inline">
                      {tf.pts}pt
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex min-h-[56px] w-full items-center justify-center">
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
                      ? `Quick ${timeframe} Duel`
                      : "Quick Duel"}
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

            {/* Secondary Duel Modes: Private Duel (1v1 link) & Party Duel (Public 5p or Private 1–5p) */}
            <div className="grid w-full grid-cols-2 gap-2.5">
              <button
                type="button"
                id="private-duel-btn"
                disabled={searching || creatingInvite}
                onClick={handlePrivateDuel}
                className="pill-control !h-11 !w-full !rounded-xl !px-3 text-[0.86rem] font-bold"
              >
                {creatingInvite ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                ) : (
                  <Link2 className="h-4 w-4 text-[var(--accent)]" />
                )}
                <span>{creatingInvite ? "Creating..." : "Private Duel"}</span>
              </button>

              <button
                type="button"
                id="party-duel-btn"
                disabled={searching}
                onClick={() => setPartyModalOpen(true)}
                className="pill-control !h-11 !w-full !rounded-xl !px-3 text-[0.86rem] font-bold"
              >
                <Users className="h-4 w-4 text-[var(--accent)]" />
                <span>Party Duel</span>
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 0: Parallel Active Live Contests (visible immediately above Featured tickers whenever you have live contests) */}
        <ActiveContestsStrip
          onOpenHistory={() => setOpenSheet("active")}
          refreshTrigger={activeAsyncCount}
        />

        {/* SECTION 1: Featured Tickers Horizontal Strip (TradingView Featured IPOs style) */}
        <section
          aria-label="Featured tickers"
          className="animate-rise delay-4 relative mt-8 w-full"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="section-heading m-0">
              <span>Featured tickers</span>
              <ChevronRight className="h-4 w-4 text-[var(--muted)]" strokeWidth={2.5} />
            </h2>
            <span className="text-xs font-medium text-[var(--muted)]">
              {HOT_UNIVERSE.length} stocks, ETFs &amp; crypto · tap any to duel
            </span>
          </div>

          <div className="relative">
            <div
              ref={featuredScrollRef}
              className="no-scrollbar flex gap-3 overflow-x-auto pb-1 pr-6"
            >
              {featuredAssets.map((asset) => {
                const liveQ = liveQuotes[asset.symbol];
                const price = liveQ?.price ?? asset.refPrice;
                const changePct = liveQ?.changePct ?? asset.dayChangePct;
                const pos = changePct >= 0;
                const spark = getAssetSparkline(asset.symbol, changePct);
                return (
                  <button
                    key={asset.symbol}
                    type="button"
                    onClick={() => quickDuelFromAsset(asset.symbol, asset.kind)}
                    className="tv-card group flex w-[212px] shrink-0 flex-col justify-between p-4 text-left transition hover:border-[var(--field-line)]"
                  >
                    {/* Top row: circular avatar + symbol + company name */}
                    <div className="flex items-center gap-2.5">
                      <TickerAvatar symbol={asset.symbol} size={36} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[0.9rem] font-semibold leading-tight text-[var(--ink)]">
                          <span>{asset.symbol}</span>
                          {liveQ?.source === "live" && (
                            <span
                              className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--up)]"
                              title="Live market quote"
                            />
                          )}
                        </div>
                        <div className="truncate text-[0.76rem] text-[var(--muted)]">
                          {asset.name}
                        </div>
                      </div>
                    </div>

                    {/* Mini TradingView area sparkline */}
                    <div className="my-2.5">
                      <MiniSparkline values={spark} positive={pos} height={32} />
                    </div>

                    {/* Bottom 2-column Last / Exchange & Change metrics */}
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <div>
                        <div className="text-[0.7rem] text-[var(--muted)]">Last</div>
                        <div className="tabular text-[0.86rem] font-semibold text-[var(--ink)]">
                          {formatNumericPrice(price)}
                          <span className="unit-usd">USD</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[0.7rem] text-[var(--muted)]">
                          {asset.exchange}
                        </div>
                        <div
                          className="tabular text-[0.86rem] font-semibold"
                          style={{ color: pos ? "var(--up)" : "var(--down)" }}
                        >
                          {formatReturnPct(changePct)}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Subtle circular scroll-right chevron button (matches reference image 2) */}
            <button
              type="button"
              onClick={scrollFeaturedRight}
              aria-label="Scroll featured tickers"
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] shadow-md transition hover:scale-105 sm:flex"
              style={{ position: "absolute", right: "-10px", top: "50%", transform: "translateY(-50%)" }}
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
        </section>

        {/* SECTION 2: Daily Duel (Wordle-style Beat SPY Challenge) */}
        <DailyDuelCard
          daily={daily}
          onDailyUpdated={(next) => {
            setDaily(next);
            void refreshSession();
            refreshBoard();
          }}
        />

        {/* SECTION 3: Global Score Table, World Cup & What Top 10 Picked Today */}
        <GlobalScoreBoard
          topPlayers={topPlayers}
          hotStreaks={hotStreaks}
          top10Consensus={top10Consensus}
          countryStandings={countryStandings}
          currentPlayerId={player?.id}
          currentCountryCode={player?.countryCode}
          fadingLeader={fadingLeader}
          onQuickTrade={quickDuelFromAsset}
          onFadeLeader={handleFadeLeader}
        />

        {/* SECTION 4: 2-Column Market Pulse & Live Floor Duels (matches reference image 1) */}
        <section
          aria-label="Market pulse and live floor duels"
          className="animate-rise delay-5 mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {/* Left Card: Market Spotlight Chart + Long/Short Dominance Bar + Asset Rows */}
          <div className="tv-card flex flex-col justify-between p-5">
            <div>
              {/* Header: Avatar + Name + Ticker Pill */}
              <div className="flex items-center gap-2">
                <TickerAvatar symbol={spotlightAsset.symbol} size={24} />
                <span className="text-[0.94rem] font-semibold text-[var(--ink)]">
                  {spotlightAsset.name}
                </span>
                <span className="ticker-pill">{spotlightAsset.symbol}</span>
              </div>

              {/* Price + USD + Percentage */}
              <div className="mt-2.5">
                <div className="tabular text-[1.12rem] font-semibold leading-tight text-[var(--ink)]">
                  {formatNumericPrice(
                    liveQuotes[spotlightAsset.symbol]?.price ?? spotlightAsset.refPrice
                  )}
                  <span className="unit-usd">USD</span>
                </div>
                <div
                  className="tabular mt-0.5 text-[0.88rem] font-medium"
                  style={{
                    color:
                      (liveQuotes[spotlightAsset.symbol]?.changePct ??
                        spotlightAsset.dayChangePct) >= 0
                        ? "var(--up)"
                        : "var(--down)",
                  }}
                >
                  {formatReturnPct(
                    liveQuotes[spotlightAsset.symbol]?.changePct ??
                      spotlightAsset.dayChangePct
                  )}
                </div>
              </div>

              {/* Lush Gradient-Filled Area Chart */}
              <div className="mt-3">
                <MiniSparkline
                  values={spotlightSeries}
                  positive={
                    (liveQuotes[spotlightAsset.symbol]?.changePct ??
                      spotlightAsset.dayChangePct) >= 0
                  }
                  height={92}
                />
                <div className="mt-1 text-center text-[0.72rem] text-[var(--muted)]">
                  intraday session
                </div>
              </div>

              {/* Arena Long vs Short Dominance Split Bar (Image 1 style) */}
              <div className="mt-5 border-t border-[var(--line)] pt-4">
                <div className="text-[0.86rem] font-semibold text-[var(--ink)]">
                  Arena sentiment split
                </div>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="flex items-center gap-1.5 text-[var(--muted)]">
                      <span className="inline-block h-2 w-2 rounded-full bg-[var(--up)]" />
                      <span>Long (UP)</span>
                    </div>
                    <div className="tabular mt-0.5 text-[0.94rem] font-semibold text-[var(--ink)]">
                      {arenaSplit.longPct}.0%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1.5 text-[var(--muted)]">
                      <span className="inline-block h-2 w-2 rounded-full bg-[var(--accent)]" />
                      <span>Short (DOWN)</span>
                    </div>
                    <div className="tabular mt-0.5 text-[0.94rem] font-semibold text-[var(--ink)]">
                      {arenaSplit.shortPct}.0%
                    </div>
                  </div>
                </div>
                <div className="split-bar mt-2.5">
                  <div
                    className="h-full rounded-l-full"
                    style={{ width: `${arenaSplit.longPct}%`, background: "var(--up)" }}
                  />
                  <div
                    className="h-full rounded-r-full"
                    style={{ width: `${arenaSplit.shortPct}%`, background: "var(--accent)" }}
                  />
                </div>
              </div>

              {/* Clean Hairline-Divided Ticker Rows */}
              <div className="mt-4 divide-y divide-[var(--line)]">
                {secondaryRows.map((asset) => {
                  const rowQ = liveQuotes[asset.symbol];
                  const rowPrice = rowQ?.price ?? asset.refPrice;
                  const rowChange = rowQ?.changePct ?? asset.dayChangePct;
                  const pos = rowChange >= 0;
                  return (
                    <button
                      key={asset.symbol}
                      type="button"
                      onClick={() => quickDuelFromAsset(asset.symbol, asset.kind)}
                      className="flex w-full items-center justify-between py-3 text-left transition hover:opacity-80"
                    >
                      <div className="flex items-center gap-3">
                        <TickerAvatar symbol={asset.symbol} size={34} />
                        <div>
                          <div className="text-[0.88rem] font-medium leading-tight text-[var(--ink)]">
                            {asset.name}
                          </div>
                          <span className="ticker-pill mt-1">
                            {asset.kind === "crypto" ? `${asset.symbol}USD` : asset.symbol}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="tabular text-[0.88rem] font-semibold text-[var(--ink)]">
                          {formatNumericPrice(rowPrice)}
                          <span className="unit-usd">USD</span>
                        </div>
                        <div
                          className="tabular mt-0.5 text-[0.82rem] font-medium"
                          style={{ color: pos ? "var(--up)" : "var(--down)" }}
                        >
                          {formatReturnPct(rowChange)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Card: Live Floor Duels List + Spread Bars + Private 1v1 Ticket & Arena Rooms */}
          <div className="tv-card flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="section-heading m-0">
                  <span>Live floor duels</span>
                  <ChevronRight className="h-4 w-4 text-[var(--muted)]" strokeWidth={2.5} />
                </h2>
                <span className="text-xs font-medium text-[var(--muted)]">
                  Tap any duel to replay
                </span>
              </div>

              <div className="mt-3 divide-y divide-[var(--line)]">
                {recentDuels.map((item) => {
                  const winAsset = getAsset(item.winnerSymbol);
                  const spreadBps = Math.abs(
                    computeBpsSpread(item.winnerReturnPct, item.loserReturnPct)
                  );
                  const barFill = Math.min(88, Math.max(24, 30 + spreadBps * 0.55));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => router.push(`/r/${item.id}`)}
                      className="block w-full py-3.5 text-left transition first:pt-2 hover:opacity-85"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <TickerAvatar symbol={item.winnerSymbol} size={34} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[0.88rem] font-semibold text-[var(--ink)]">
                                {winAsset?.name ?? item.winnerSymbol}
                              </span>
                              <span className="ticker-pill">
                                {item.winnerSymbol} {item.winnerDirection === "up" ? "▲" : "▼"}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[0.76rem] text-[var(--muted)]">
                              {countryCodeToFlag(item.winnerCountry)} beat{" "}
                              {countryCodeToFlag(item.loserCountry)} {item.loserSymbol}{" "}
                              {item.loserDirection === "up" ? "▲" : "▼"} ·{" "}
                              {item.timeframe}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div
                            className="tabular text-[0.9rem] font-semibold"
                            style={{
                              color: item.winnerReturnPct >= 0 ? "var(--up)" : "var(--down)",
                            }}
                          >
                            {formatReturnPct(item.winnerReturnPct)}
                          </div>
                          <div className="tabular text-[0.74rem] font-medium text-[var(--accent)]">
                            +{spreadBps} bps
                          </div>
                        </div>
                      </div>

                      {/* Thin spread progress bar */}
                      <div className="split-bar mt-2.5 !h-[5px]">
                        <div
                          className="h-full rounded-l-full"
                          style={{ width: `${barFill}%`, background: "var(--up)" }}
                        />
                        <div
                          className="h-full rounded-r-full"
                          style={{ width: `${100 - barFill}%`, background: "var(--accent)" }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <p className="mt-6 text-center text-[0.75rem] text-[var(--muted)]">
          For fun &amp; bragging rights only — zero real money, not financial advice.
        </p>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[rgba(var(--ink-rgb),0.08)] px-5 py-4 text-center text-[0.74rem] text-[var(--muted)]">
        DiamondHands · call the tape, hold your nerve, collect every flag.
      </footer>

      {/* Party Duel Mode Picker Modal: Public (5 players) vs Private (1–5 players) */}
      {partyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(17,17,16,0.52)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
          onClick={() => !launchingPartyMode && setPartyModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose Party Duel mode"
            className="animate-sheet w-full max-w-[460px] rounded-t-[20px] border border-[var(--line)] bg-[var(--card)] p-5 text-[var(--ink)] shadow-2xl sm:rounded-[16px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display m-0 text-base font-bold">
                  Party Duel ({timeframe === "1m" ? "60s" : "30s"})
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Battle up to 5 traders at once — Top 3 earn podium points.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPartyModalOpen(false)}
                className="icon-circle !h-8 !w-8"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                id="party-public-btn"
                disabled={Boolean(launchingPartyMode)}
                onClick={() => void handleLaunchParty("public")}
                className="btn-coral flex w-full items-center justify-between !px-5 text-left"
              >
                <div className="flex items-center gap-3">
                  <Globe className="h-5 w-5 shrink-0" />
                  <div>
                    <div className="text-[0.94rem] font-bold leading-tight">
                      {launchingPartyMode === "public"
                        ? "Finding 5 players..."
                        : "Public Party · 5 Players"}
                    </div>
                    <div className="text-[0.74rem] font-medium opacity-90">
                      Auto-match with 4 rivals worldwide right now
                    </div>
                  </div>
                </div>
                {launchingPartyMode === "public" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0" />
                )}
              </button>

              <button
                type="button"
                id="party-private-btn"
                disabled={Boolean(launchingPartyMode)}
                onClick={() => void handleLaunchParty("private")}
                className="tv-card flex w-full items-center justify-between p-4 text-left transition hover:border-[var(--accent-edge)]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgba(var(--accent-rgb),0.12)] text-[var(--accent)]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[0.92rem] font-bold leading-tight text-[var(--ink)]">
                      {launchingPartyMode === "private"
                        ? "Creating private party..."
                        : "Private Party · 1–5 Players"}
                    </div>
                    <div className="mt-0.5 text-[0.74rem] text-[var(--muted)]">
                      Invite friends with a shareable link &amp; start anytime
                    </div>
                  </div>
                </div>
                {launchingPartyMode === "private" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1h / 1d Async Duel Picker Modal */}
      {asyncModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(17,17,16,0.52)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
          onClick={() => setAsyncModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Pick ticker for ${timeframe} duel`}
            className="animate-sheet w-full max-w-[560px] rounded-t-[20px] border border-[var(--line)] bg-[var(--card)] p-5 text-[var(--ink)] shadow-2xl sm:rounded-[16px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold">
                  Start a {TIMEFRAME_CONFIG[timeframe].label} (±
                  {TIMEFRAME_CONFIG[timeframe].points} pts)
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Runs in the background — track live P&amp;L anytime in Active Contests.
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
                  ? `Lock $${asyncSymbol} ${asyncDirection === "up" ? "Long ▲" : "Short ▼"} (${timeframe})`
                  : "Tap a ticker above to lock in"
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
