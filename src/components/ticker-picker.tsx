"use client";

import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Dice5, Search } from "lucide-react";
import type { Direction, PriceSource } from "@/lib/types";
import { getUniverseForSource } from "@/lib/universe";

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
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");

  const universe = useMemo(() => getUniverseForSource(priceSource), [priceSource]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(universe.map((a) => a.category)));
    return cats.length > 1 ? ["All", ...cats] : [];
  }, [universe]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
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
  }, [universe, query, category, categories.length]);

  const pickRandom = () => {
    const rand = universe[Math.floor(Math.random() * universe.length)];
    if (rand) {
      onSelectSymbol(rand.symbol);
      onChangeDirection(Math.random() < 0.65 ? "up" : "down");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Direction Toggle: UP (Long) vs DOWN (Short) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          id="dir-up-btn"
          disabled={disabled}
          onClick={() => onChangeDirection("up")}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 font-bold transition"
          style={{
            background: direction === "up" ? "var(--up-bg)" : "rgba(var(--card-rgb), 0.72)",
            borderColor: direction === "up" ? "var(--up)" : "var(--line)",
            color: direction === "up" ? "var(--up)" : "var(--muted)",
          }}
        >
          <ArrowUp className="h-4 w-4" strokeWidth={2.8} />
          <span>LONG (UP)</span>
        </button>

        <button
          type="button"
          id="dir-down-btn"
          disabled={disabled}
          onClick={() => onChangeDirection("down")}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 font-bold transition"
          style={{
            background: direction === "down" ? "var(--down-bg)" : "rgba(var(--card-rgb), 0.72)",
            borderColor: direction === "down" ? "var(--down)" : "var(--line)",
            color: direction === "down" ? "var(--down)" : "var(--muted)",
          }}
        >
          <ArrowDown className="h-4 w-4" strokeWidth={2.8} />
          <span>SHORT (DOWN)</span>
        </button>
      </div>

      {/* Search + Random */}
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
                ? "Search BTC, SOL, DOGE..."
                : "Search NVDA, TSLA, AAPL..."
            }
            className="h-10 w-full rounded-xl border border-[var(--line)] bg-[rgba(var(--card-rgb),0.85)] pl-9 pr-3 text-sm font-medium text-[var(--ink)] outline-none focus:border-[var(--accent-edge)]"
          />
        </div>
        <button
          type="button"
          id="random-ticker-btn"
          disabled={disabled}
          onClick={pickRandom}
          className="pill-control !h-10 !rounded-xl !px-3.5"
          title="Pick a random ticker & direction"
        >
          <Dice5 className="h-4 w-4" />
          <span className="hidden sm:inline">Surprise</span>
        </button>
      </div>

      {/* Category Chips */}
      {categories.length > 0 && (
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

      {/* Ticker Grid */}
      <div className="grid max-h-[220px] grid-cols-3 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-4">
        {filtered.map((asset) => {
          const active = selectedSymbol === asset.symbol;
          return (
            <button
              key={asset.symbol}
              type="button"
              disabled={disabled}
              data-ticker={asset.symbol}
              onClick={() => onSelectSymbol(asset.symbol)}
              className="flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition"
              style={{
                background: active
                  ? "rgba(var(--accent-rgb), 0.28)"
                  : "rgba(var(--card-rgb), 0.78)",
                borderColor: active ? "var(--accent-edge)" : "var(--line)",
                boxShadow: active ? "0 2px 0 var(--accent-edge)" : "none",
              }}
            >
              <span className="font-mono-ticker text-sm font-extrabold tracking-tight">
                ${asset.symbol}
              </span>
              <span className="w-full truncate text-[11px] text-[var(--muted)]">
                {asset.name}
              </span>
            </button>
          );
        })}
      </div>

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
