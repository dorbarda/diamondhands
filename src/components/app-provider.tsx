"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { MarketSnapshotQuote, PlayerProfile } from "@/lib/types";
import type { UsMarketStatus } from "@/lib/market-hours";

export type SheetType = "passport" | "leaderboard" | "active" | "settings" | null;

interface AppContextValue {
  player: PlayerProfile | null;
  onlineCount: number;
  marketStatus: UsMarketStatus | null;
  activeAsyncCount: number;
  liveQuotes: Record<string, MarketSnapshotQuote>;
  theme: "light" | "dark";
  soundEnabled: boolean;
  openSheet: SheetType;
  setOpenSheet: (sheet: SheetType) => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  refreshSession: () => Promise<void>;
  setPlayer: (player: PlayerProfile) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [marketStatus, setMarketStatus] = useState<UsMarketStatus | null>(null);
  const [activeAsyncCount, setActiveAsyncCount] = useState<number>(0);
  const [liveQuotes, setLiveQuotes] = useState<Record<string, MarketSnapshotQuote>>({});
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [openSheet, setOpenSheet] = useState<SheetType>(null);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        player?: PlayerProfile;
        onlineCount?: number;
        marketStatus?: UsMarketStatus;
        activeAsyncCount?: number;
      };
      if (data.player) setPlayer(data.player);
      if (typeof data.onlineCount === "number") setOnlineCount(data.onlineCount);
      if (data.marketStatus) setMarketStatus(data.marketStatus);
      if (typeof data.activeAsyncCount === "number") setActiveAsyncCount(data.activeAsyncCount);
    } catch {
      // Non-fatal
    }
  }, []);

  const refreshQuotes = useCallback(async () => {
    try {
      const res = await fetch("/api/market/snapshot", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        quotes?: Record<string, MarketSnapshotQuote>;
      };
      if (data.quotes) setLiveQuotes(data.quotes);
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      setTheme(isDark ? "dark" : "light");
      try {
        const savedSound = localStorage.getItem("diamondhands_sound");
        if (savedSound === "false") setSoundEnabled(false);
      } catch {
        // ignore
      }
      void refreshSession();
      void refreshQuotes();
    });
    const sessionInterval = setInterval(() => {
      void refreshSession();
    }, 25_000);
    const quoteInterval = setInterval(() => {
      void refreshQuotes();
    }, 30_000);
    return () => {
      active = false;
      clearInterval(sessionInterval);
      clearInterval(quoteInterval);
    };
  }, [refreshSession, refreshQuotes]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      if (next === "dark") {
        document.documentElement.setAttribute("data-theme", "dark");
      } else {
        document.documentElement.removeAttribute("data-theme");
      }
      try {
        localStorage.setItem("diamondhands_theme", next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("diamondhands_sound", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        player,
        onlineCount,
        marketStatus,
        activeAsyncCount,
        liveQuotes,
        theme,
        soundEnabled,
        openSheet,
        setOpenSheet,
        toggleTheme,
        toggleSound,
        refreshSession,
        setPlayer,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
