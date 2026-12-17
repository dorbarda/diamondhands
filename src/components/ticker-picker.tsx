"use client";

import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Dice5, Search } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { TickerAvatar } from "@/components/ticker-avatar";
import { formatReturnPct } from "@/lib/scoring";
import type { Direction, PriceSource } from "@/lib/types";
import { formatNumericPrice, getUniverseForSource } from "@/lib/universe";

const STARTER_STOCKS = ["NVDA", "TSLA", "AAPL", "PLTR", "META", "AMZN", "COIN", "SPY"];
const STARTER_CRYPTO = ["BTC", "ETH", "SOL", "DOGE", "XRP", "PEPE", "SUI", "TAO"];

interface TickerPickerProps {
  priceSource: PriceSource;
  selectedSymbol: string | null;
  direction: Direction;
  onSelectSymbol: (symbol: string) => void;
  onChangeDirection: (dir: Direction) => void;
  onConfirm: () => void;
  confirmLabel: string;
  disabled?: boolean;
  submitting?: boolean;
}

export function TickerPicker({
  priceSource,
  selectedSymbol,
  direction,
  onSelectSymbol,
  onChangeDirection,
  onConfirm,
  confirmLabel,
  disabled = false,
  submitting = false,
}: TickerPickerProps) {
  const { liveQuotes } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [showAll, setShowAll] = useState(false);

  const universe = useMemo(() => getUniverseForSource(priceSource), [priceSource]);
  const isReplay = priceSource === "replay";

  const categories = useMemo(() => {
    const cats = Array.from(new Set(universe.map((a) => a.category)));
    return cats.length > 1 ? ["All", ...cats] : [];
  }, [universe]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const isFiltering = Boolean(q) || category !== "All";

    if (!isFiltering && !showAll) {
      const starterList = priceSource === "live_crypto" ? STARTER_CRYPTO : STARTER_STOCKS;
      const starterSet = new Set(starterList);
      const starters = starterList
        .map((sym) => universe.find((a) => a.symbol === sym))
        .filter((a): a is NonNullable<typeof a> => Boolean(a));
      // Keep selectedSymbol visible even if picked via Surprise
      if (selectedSymbol && !starterSet.has(selectedSymbol)) {
        const picked = universe.find((a) => a.symbol === selectedSymbol);
        if (picked) return [picked, ...starters];
      }
      return starters;
    }

    return universe.filter((asset) => {
      if (category !== "All" && categories.length > 0 && asset.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        asset.symbol.toLowerCase().includes(q) ||
        asset.name.toLowerCase().includes(q)
      );
    });
  }, [universe, query, category, categories.length, showAll, priceSource, selectedSymbol]);

  const pickRandom = () => {
    const rand = universe[Math.floor(Math.random() * universe.length)];
    if (rand) {
      onSelectSymbol(rand.symbol);
      onChangeDirection(Math.random() < 0.65 ? "up" : "down");
    }
  };

  const isFiltering = Boolean(query.trim()) || category !== "All";

  return (
    <div className="flex flex-col gap-3">
      {/* Direction Toggle: LONG (UP) vs SHORT (DOWN) */}
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            id="dir-up-btn"
            disabled={disabled}
            onClick={() => onChangeDirection("up")}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border-2 text-sm font-bold transition"
            style={{
              background: direction === "up" ? "var(--up-bg)" : "var(--card)",
              borderColor: direction === "up" ? "var(--up)" : "var(--line)",
              color: direction === "up" ? "var(--up)" : "var(--muted)",
            }}
          >
            <ArrowUp className="h-4 w-4" strokeWidth={2.8} />
            <span>Long ▲</span>
          </button>

          <button
            type="button"
            id="dir-down-btn"
            disabled={disabled}
            onClick={() => onChangeDirection("down")}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border-2 text-sm font-bold transition"
            style={{
              background: direction === "down" ? "var(--down-bg)" : "var(--card)",
              borderColor: direction === "down" ? "var(--down)" : "var(--line)",
              color: direction === "down" ? "var(--down)" : "var(--muted)",
            }}
          >
            <ArrowDown className="h-4 w-4" strokeWidth={2.8} />
            <span>Short ▼</span>
          </button>
        </div>

        <p className="text-center text-[11px] font-medium text-[var(--muted)]">
          Long ▲ = price goes up · Short ▼ = price goes down · Least-bad return can still win.
        </p>
      </div>

      {/* Honest Historical Tape notice when US markets are closed */}
      {isReplay && (
        <div
          id="historical-tape-notice"
          className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-center text-[11px] font-semibold text-[var(--muted)]"
        >
          📼 <strong className="text-[var(--ink)]">Historical Tape</strong> — US markets are closed, so this duel races a real past session (date revealed at Final Bell).
        </div>
      )}

      {/* Search + Surprise */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            value={query}
            disabled={disabled}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              priceSource === "live_crypto"
                ? `Search ${universe.length} crypto (BTC, SOL, TAO, WIF...)`
                : `Search ${universe.length} stocks & ETFs (NVDA, LLY, JPM, GLD...)`
            }
            className="h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] pl-9 pr-3 text-sm font-medium text-[var(--ink)] outline-none focus:border-[var(--accent-edge)]"
          />
        </div>
        <button
          type="button"
          id="random-ticker-btn"
          disabled={disabled}
          onClick={pickRandom}
          className="pill-control !h-10 !px-3.5"
          title="Pick a random ticker & direction"
        >
          <Dice5 className="h-4 w-4" />
          <span className="hidden sm:inline">Surprise</span>
        </button>
      </div>

      {/* Category Chips (visible when expanded or filtering) */}
      {categories.length > 0 && (showAll || isFiltering) && (
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              disabled={disabled}
              onClick={() => setCategory(cat)}
              className={`pill-control !h-7 !px-3 !text-xs ${
                category === cat ? "pill-control-active" : ""
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Starter 8 / Full Universe Ticker Grid */}
      <div className="grid max-h-[260px] grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
        {filtered.map((asset) => {
          const active = selectedSymbol === asset.symbol;
          const liveQ = liveQuotes[asset.symbol];
          const displayPrice = liveQ?.price ?? asset.refPrice;
          const displayChange = liveQ?.changePct ?? asset.dayChangePct;
          const pos = displayChange >= 0;
          return (
            <button
              key={asset.symbol}
              type="button"
              disabled={disabled}
              data-ticker={asset.symbol}
              onClick={() => onSelectSymbol(asset.symbol)}
              className="flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition"
              style={{
                background: active
                  ? "rgba(var(--accent-rgb), 0.11)"
                  : "var(--card)",
                borderColor: active ? "var(--accent-edge)" : "var(--line)",
                boxShadow: active ? "0 2px 0 var(--accent-edge)" : "none",
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <TickerAvatar symbol={asset.symbol} size={30} />
                <div className="min-w-0">
                  <div className="truncate text-[0.84rem] font-semibold leading-tight text-[var(--ink)]">
                    {asset.name}
                  </div>
                  <span className="ticker-pill mt-1">
                    {asset.kind === "crypto" ? `${asset.symbol}USD` : asset.symbol}
                  </span>
                </div>
              </div>

              {isReplay ? (
                <div className="shrink-0 text-right">
                  <div className="text-[0.72rem] font-semibold text-[var(--muted)]">
                    {asset.category}
                  </div>
                  <div className="text-[0.68rem] font-medium text-[var(--muted)] opacity-80">
                    Tape pick
                  </div>
                </div>
              ) : (
                <div className="shrink-0 text-right">
                  <div className="tabular text-[0.82rem] font-semibold text-[var(--ink)]">
                    {formatNumericPrice(displayPrice)}
                    <span className="unit-usd">USD</span>
                  </div>
                  <div
                    className="tabular text-[0.74rem] font-medium"
                    style={{ color: pos ? "var(--up)" : "var(--down)" }}
                  >
                    {formatReturnPct(displayChange)}
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Expand / Collapse Full Universe Toggle */}
      {!isFiltering && universe.length > 8 && (
        <button
          type="button"
          id="toggle-all-tickers-btn"
          disabled={disabled}
          onClick={() => setShowAll((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1 self-center rounded-lg px-3 py-1 text-xs font-bold text-[var(--muted)] transition hover:bg-[rgba(var(--ink-rgb),0.05)] hover:text-[var(--ink)]"
        >
          {showAll ? (
            <>
              <span>Show top 8 starters</span>
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              <span>Show all {universe.length} tickers</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      )}

      {/* Lock In CTA */}
      <button
        type="button"
        id="lock-pick-btn"
        disabled={disabled || !selectedSymbol || submitting}
        onClick={onConfirm}
        className="btn-coral w-full"
      >
        {submitting ? "Locking in..." : confirmLabel}
      </button>
    </div>
  );
}
