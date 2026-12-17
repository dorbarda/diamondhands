"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  Copy,
  Flame,
  Loader2,
  RotateCcw,
  SkipForward,
  Swords,
  WifiOff,
  XCircle,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useApp } from "@/components/app-provider";
import { DualRaceChart, type RacePoint } from "@/components/dual-race-chart";
import { MatchCardShareBar, QuickSocialShareBar } from "@/components/share-action-bar";
import { TickerPicker } from "@/components/ticker-picker";
import { TickerAvatar } from "@/components/ticker-avatar";
import { RivalChatBox } from "@/components/rival-chat-box";
import { WinConfetti } from "@/components/win-confetti";
import { countryCodeToFlag, getCountryInfo } from "@/lib/countries";
import { getPriceSourceBadge } from "@/lib/market-hours";
import {
  ACHIEVEMENTS,
  computeBpsSpread,
  formatReturnPct,
  TIMEFRAME_CONFIG,
} from "@/lib/scoring";
import { playSound } from "@/lib/sound";
import type { ChatMessage, Direction, DuelView, ReactionEvent } from "@/lib/types";
import { formatNumericPrice, getAsset } from "@/lib/universe";

const REACTIONS = ["🔥", "🚀", "💀", "😅", "👏"];

interface FloatingEmoji {
  id: string;
  emoji: string;
  fromMe: boolean;
  leftPct: number;
}

function formatCountdown(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.ceil(clamped / 1000);
  if (totalSec >= 3600) {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  }
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function DuelArena({ duelId }: { duelId: string }) {
  const router = useRouter();
  const { theme, soundEnabled, refreshSession } = useApp();

  const [duel, setDuel] = useState<DuelView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [reconnecting, setReconnecting] = useState(false);

  // Picking controls
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction>("up");
  const [submittingPick, setSubmittingPick] = useState(false);

  // Live race state
  const [myLivePrice, setMyLivePrice] = useState<number | null>(null);
  const [oppLivePrice, setOppLivePrice] = useState<number | null>(null);
  const [myLiveRet, setMyLiveRet] = useState<number>(0);
  const [oppLiveRet, setOppLiveRet] = useState<number>(0);
  const [racePoints, setRacePoints] = useState<RacePoint[]>([]);
  const [overtakeToast, setOvertakeToast] = useState<"me" | "opponent" | null>(null);

  // Reactions, Chat & UI actions
  const [floating, setFloating] = useState<FloatingEmoji[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [cancellingInvite, setCancellingInvite] = useState(false);
  const [findingNext, setFindingNext] = useState(false);
  const [rematching, setRematching] = useState(false);

  const settledSoundPlayedRef = useRef(false);
  const settlingRef = useRef(false);
  const lastTickSecRef = useRef<number | null>(null);
  const myPlayerIdRef = useRef<string | null>(null);
  const prevLeaderRef = useRef<"me" | "opponent" | null>(null);
  const overtakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const appendChatMessage = useCallback((msg: ChatMessage) => {
    setChatMessages((prev) =>
      prev.some((existing) => existing.id === msg.id) ? prev : [...prev.slice(-59), msg]
    );
  }, []);

  const fetchDuel = useCallback(async () => {
    try {
      const res = await fetch(`/api/duels/${encodeURIComponent(duelId)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Duel not found.");
        return;
      }
      const data = (await res.json()) as { duel?: DuelView };
      if (!data.duel) return;

      const serverTime = new Date(data.duel.serverNow).getTime();
      setClockOffsetMs(serverTime - Date.now());
      myPlayerIdRef.current = data.duel.me?.id ?? null;
      setDuel(data.duel);
      if (data.duel.chatMessages) {
        setChatMessages(data.duel.chatMessages);
      }

      if (data.duel.status === "settled" && !settledSoundPlayedRef.current) {
        settledSoundPlayedRef.current = true;
        if (data.duel.winnerRole === "me") playSound("win", soundEnabled);
        else if (data.duel.winnerRole === "opponent") playSound("loss", soundEnabled);
        else playSound("draw", soundEnabled);
        void refreshSession();
      }
    } catch {
      // retry next tick
    }
  }, [duelId, refreshSession, soundEnabled]);

  // Initial load + auto-reconnecting SSE stream with exponential backoff
  useEffect(() => {
    let active = true;
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    settledSoundPlayedRef.current = false;
    settlingRef.current = false;
    prevLeaderRef.current = null;

    Promise.resolve().then(() => {
      if (active) void fetchDuel();
    });

    const connect = () => {
      if (!active) return;
      es = new EventSource(`/api/events?duelId=${encodeURIComponent(duelId)}`);
      es.onopen = () => {
        attempt = 0;
        if (active) setReconnecting(false);
      };
      es.onerror = () => {
        if (!active) return;
        es?.close();
        setReconnecting(true);
        const delay = Math.min(8000, 1000 * Math.pow(1.6, attempt));
        attempt += 1;
        retryTimer = setTimeout(() => {
          if (active) {
            void fetchDuel();
            connect();
          }
        }, delay);
      };
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            reaction?: ReactionEvent;
            chatMessage?: ChatMessage;
          };
          if (msg.type === "duel_updated") {
            void fetchDuel();
          } else if (msg.type === "chat" && msg.chatMessage) {
            appendChatMessage(msg.chatMessage);
            if (msg.chatMessage.senderId !== myPlayerIdRef.current) {
              playSound("reaction", soundEnabled);
            }
          } else if (msg.type === "reaction" && msg.reaction) {
            const r = msg.reaction;
            playSound("reaction", soundEnabled);
            setFloating((prev) => [
              ...prev.slice(-10),
              {
                id: r.id,
                emoji: r.emoji,
                fromMe: myPlayerIdRef.current === r.fromPlayerId,
                leftPct: 18 + Math.random() * 64,
              },
            ]);
            setTimeout(() => {
              setFloating((prev) => prev.filter((item) => item.id !== r.id));
            }, 1600);
          }
        } catch {
          // ignore
        }
      };
    };

    connect();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchDuel();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (overtakeTimerRef.current) clearTimeout(overtakeTimerRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
      es?.close();
    };
  }, [duelId, fetchDuel, appendChatMessage, soundEnabled]);

  const effectiveSymbol = useMemo(() => {
    if (selectedSymbol) return selectedSymbol;
    if (duel?.myPick.symbol) return duel.myPick.symbol;
    return null;
  }, [selectedSymbol, duel]);

  // Smooth 150ms local clock synced with server time
  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 150);
    return () => clearInterval(id);
  }, [clockOffsetMs]);

  // Poll duel state during picking/clash/waiting_invite so timers always transition cleanly
  useEffect(() => {
    if (!duel) return;
    if (
      duel.status === "waiting_invite" ||
      duel.status === "picking" ||
      duel.status === "clash"
    ) {
      const id = setInterval(() => {
        void fetchDuel();
      }, 1000);
      return () => clearInterval(id);
    }
  }, [duel, fetchDuel]);

  // Live price polling while status === 'live'
  useEffect(() => {
    if (!duel || duel.status !== "live") return;
    const startMs = duel.startedAt ? new Date(duel.startedAt).getTime() : Date.now();
    const endMs = duel.endsAt ? new Date(duel.endsAt).getTime() : startMs + 30_000;
    const duration = Math.max(1000, endMs - startMs);

    const pollPrice = async () => {
      const currentServerMs = Date.now() + clockOffsetMs;
      if (currentServerMs < startMs) return; // Still in 2s reveal

      try {
        const res = await fetch(
          `/api/prices/live?duelId=${encodeURIComponent(duel.id)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const tick = (await res.json()) as {
          status?: string;
          serverNow: number;
          myPrice: number;
          myReturnPct: number;
          opponentPrice: number;
          opponentReturnPct: number;
        };

        setMyLivePrice(tick.myPrice);
        setOppLivePrice(tick.opponentPrice);
        setMyLiveRet(tick.myReturnPct);
        setOppLiveRet(tick.opponentReturnPct);

        // Live overtake detection
        const diff = tick.myReturnPct - tick.opponentReturnPct;
        if (Math.abs(diff) >= 0.005) {
          const curLeader: "me" | "opponent" = diff > 0 ? "me" : "opponent";
          if (prevLeaderRef.current && prevLeaderRef.current !== curLeader) {
            setOvertakeToast(curLeader);
            playSound("reaction", soundEnabled);
            if (overtakeTimerRef.current) clearTimeout(overtakeTimerRef.current);
            overtakeTimerRef.current = setTimeout(() => setOvertakeToast(null), 1900);
          }
          prevLeaderRef.current = curLeader;
        }

        const progress = Math.max(0, Math.min(1, (tick.serverNow - startMs) / duration));
        setRacePoints((prev) => {
          const base = prev.length === 0 ? [{ t: 0, myRet: 0, oppRet: 0 }] : prev;
          return [
            ...base.slice(-140),
            { t: progress, myRet: tick.myReturnPct, oppRet: tick.opponentReturnPct },
          ];
        });

        if (tick.status === "settled") {
          void fetchDuel();
        }
      } catch {
        // retry next tick
      }
    };

    void pollPrice();
    const pollMs = duel.timeframe === "30s" || duel.timeframe === "1m" ? 650 : 3000;
    const interval = setInterval(() => {
      void pollPrice();
    }, pollMs);

    return () => clearInterval(interval);
  }, [duel, clockOffsetMs, fetchDuel, soundEnabled]);

  // Trigger authoritative settlement right at 00:00 + soft tick sound in final 3s
  useEffect(() => {
    if (!duel || duel.status !== "live" || !duel.endsAt) return;
    const endMs = new Date(duel.endsAt).getTime();
    const remaining = endMs - nowMs;

    if (duel.timeframe === "30s" || duel.timeframe === "1m") {
      const sec = Math.ceil(remaining / 1000);
      if (sec >= 1 && sec <= 3 && lastTickSecRef.current !== sec) {
        lastTickSecRef.current = sec;
        playSound("tick", soundEnabled);
      }
    }

    if (remaining <= 0 && !settlingRef.current) {
      settlingRef.current = true;
      fetch(`/api/duels/${encodeURIComponent(duel.id)}/settle`, { method: "POST" })
        .then(() => fetchDuel())
        .finally(() => {
          setTimeout(() => {
            settlingRef.current = false;
          }, 1200);
        });
    }
  }, [duel, nowMs, fetchDuel, soundEnabled]);

  const handleLockPick = async () => {
    if (!duel || !effectiveSymbol) return;
    setSubmittingPick(true);
    try {
      const res = await fetch(`/api/duels/${encodeURIComponent(duel.id)}/pick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: effectiveSymbol, direction }),
      });
      if (res.ok) {
        playSound("lock", soundEnabled);
        const data = (await res.json()) as { duel?: DuelView };
        if (data.duel) setDuel(data.duel);
      }
    } finally {
      setSubmittingPick(false);
    }
  };

  const handleReaction = async (emoji: string) => {
    if (!duel) return;
    await fetch(`/api/duels/${encodeURIComponent(duel.id)}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji }),
    }).catch(() => {});
  };

  const handleNextStranger = useCallback(async () => {
    if (!duel || findingNext) return;
    if (duel.timeframe === "1h" || duel.timeframe === "1d") {
      router.push("/");
      return;
    }
    setFindingNext(true);
    try {
      const joinRes = await fetch("/api/matchmaking/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeframe: duel.timeframe,
          marketMode: duel.marketMode,
        }),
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
        // Quick 1.8s wait for another human before instant fallback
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
            setFindingNext(false);
          }
        }, 1800);
      } else {
        setFindingNext(false);
      }
    } catch {
      setFindingNext(false);
    }
  }, [duel, findingNext, router, soundEnabled]);

  const handleRematch = async (bestOf3 = false) => {
    if (!duel || rematching) return;
    setRematching(true);
    try {
      const res = await fetch(`/api/duels/${encodeURIComponent(duel.id)}/rematch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bestOf3 }),
      });
      const data = (await res.json()) as { duelId?: string };
      if (data.duelId) {
        playSound("match", soundEnabled);
        router.push(`/duel/${data.duelId}`);
      } else {
        setRematching(false);
      }
    } catch {
      setRematching(false);
    }
  };

  // Keyboard shortcut: Esc after settlement jumps to Next Stranger
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && duel?.status === "settled") {
        void handleNextStranger();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [duel?.status, handleNextStranger]);

  const sharePayload = useMemo(() => {
    if (!duel || duel.status !== "settled" || !duel.myPick.symbol || !duel.opponentPick.symbol) {
      return null;
    }
    return {
      timeframe: duel.timeframe,
      priceSource: duel.priceSource,
      replayTapeLabel: duel.replayTapeLabel,
      myHandle: duel.me?.handle || "You",
      myCountry: duel.me?.countryCode ?? "US",
      mySymbol: duel.myPick.symbol,
      myDirection: duel.myPick.direction ?? ("up" as Direction),
      myReturnPct: duel.myPick.returnPct ?? 0,
      myPoints: duel.me?.points,
      myElo: duel.me?.elo,
      oppHandle: duel.opponent?.handle || "Rival",
      oppCountry: duel.opponent?.countryCode ?? "US",
      oppSymbol: duel.opponentPick.symbol,
      oppDirection: duel.opponentPick.direction ?? ("up" as Direction),
      oppReturnPct: duel.opponentPick.returnPct ?? 0,
      outcome: duel.winnerRole ?? ("draw" as const),
      pointsDelta: duel.pointsDelta,
      streak: duel.me?.currentStreak ?? 0,
    };
  }, [duel]);

  const copyPrivateLink = async () => {
    if (!duel?.inviteCode) return;
    const url = `${window.location.origin}/d/${duel.inviteCode}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleCancelInvite = async () => {
    if (!duel || cancellingInvite) return;
    setCancellingInvite(true);
    try {
      await fetch(`/api/duels/${encodeURIComponent(duel.id)}/cancel`, {
        method: "POST",
      }).catch(() => {});
      router.push("/");
    } finally {
      setCancellingInvite(false);
    }
  };

  if (error) {
    return (
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Navbar />
        <main className="mx-auto flex max-w-[520px] flex-1 flex-col items-center justify-center px-5 text-center">
          <div className="paper-card w-full p-7">
            <h1 className="text-xl font-bold">{error}</h1>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="btn-coral mt-5"
            >
              Back to Lobby
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!duel) {
    return (
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Navbar />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Entering duel arena...</span>
          </div>
        </main>
      </div>
    );
  }

  const badge = getPriceSourceBadge(duel.priceSource);
  const startMs = duel.startedAt ? new Date(duel.startedAt).getTime() : 0;
  const endMs = duel.endsAt ? new Date(duel.endsAt).getTime() : 0;
  const pickDeadlineMs = duel.pickDeadlineAt ? new Date(duel.pickDeadlineAt).getTime() : 0;
  const clashDeadlineMs = duel.clashDeadlineAt ? new Date(duel.clashDeadlineAt).getTime() : 0;
  const inviteExpiresMs = duel.inviteExpiresAt ? new Date(duel.inviteExpiresAt).getTime() : 0;

  const isRevealPhase = duel.status === "live" && startMs > nowMs;
  const remainingLiveMs = duel.status === "live" && !isRevealPhase ? endMs - nowMs : 0;
  const isFinal5s =
    duel.status === "live" &&
    !isRevealPhase &&
    (duel.timeframe === "30s" || duel.timeframe === "1m") &&
    remainingLiveMs > 0 &&
    remainingLiveMs <= 5_000;
  const displayMyRet = duel.status === "settled" ? duel.myPick.returnPct ?? 0 : myLiveRet;
  const displayOppRet =
    duel.status === "settled" ? duel.opponentPick.returnPct ?? 0 : oppLiveRet;
  const bpsSpread = computeBpsSpread(displayMyRet, displayOppRet);

  const timerText =
    duel.status === "picking"
      ? `${Math.max(0, Math.ceil((pickDeadlineMs - nowMs) / 1000))}s`
      : duel.status === "clash"
        ? `${Math.max(0, Math.ceil((clashDeadlineMs - nowMs) / 1000))}s`
        : isRevealPhase
          ? "LOCKED"
          : duel.status === "live"
            ? formatCountdown(endMs - nowMs)
            : duel.status === "settled"
              ? "FINAL BELL"
              : duel.status === "cancelled"
                ? "CANCELLED"
                : "WAITING";

  const inviteUrl =
    duel.inviteCode && typeof window !== "undefined"
      ? `${window.location.origin}/d/${duel.inviteCode}`
      : duel.inviteCode
        ? `/d/${duel.inviteCode}`
        : "";
  const resultUrl =
    typeof window !== "undefined" ? `${window.location.origin}/r/${duel.id}` : `/r/${duel.id}`;

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <WinConfetti active={duel.status === "settled" && duel.winnerRole === "me"} />
      <Navbar />

      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-3 px-4 pb-8 pt-1">
        {reconnecting && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-xl border border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.14)] px-3 py-1.5 text-xs font-bold text-[var(--ink)]"
          >
            <WifiOff className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Reconnecting to duel feed...</span>
          </div>
        )}

        {/* Match Status Bar */}
        <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
          {/* Left: You */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-lg">{countryCodeToFlag(duel.me?.countryCode)}</span>
            <div className="leading-tight">
              <div className="font-bold">
                {duel.me?.handle || "You"}
                {(duel.me?.currentStreak ?? 0) >= 2 && (
                  <span className="ml-1 text-xs text-[var(--up)]">
                    🔥{duel.me?.currentStreak}
                  </span>
                )}
              </div>
              <div className="tabular text-[11px] text-[var(--muted)]">
                {duel.me ? `${duel.me.points >= 0 ? "+" : ""}${duel.me.points} pts` : ""}
              </div>
            </div>
          </div>

          {/* Center: Timer + Mode Pill */}
          <div className="flex flex-col items-center">
            <span
              id="arena-timer"
              className={`tabular font-mono-ticker text-lg font-black leading-none tracking-tight ${
                isFinal5s ? "animate-urgent-pulse text-[var(--accent)]" : ""
              }`}
            >
              {timerText}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[rgba(var(--ink-rgb),0.06)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
              <span>{TIMEFRAME_CONFIG[duel.timeframe].shortLabel}</span>
              <span>·</span>
              <span>{badge.shortLabel}</span>
            </span>
          </div>

          {/* Right: Rival (username + country flag only) */}
          <div className="flex items-center gap-2 text-right text-sm">
            <div className="leading-tight">
              <div className="font-bold">
                {duel.opponent ? duel.opponent.handle : "Waiting..."}
              </div>
            </div>
            <span className="text-xl leading-none">
              {duel.opponent ? countryCodeToFlag(duel.opponent.countryCode) : "🌐"}
            </span>
          </div>
        </div>

        {/* STAGE 0B: Cancelled or Expired Invite */}
        {duel.status === "cancelled" && (
          <div className="paper-card animate-rise flex flex-1 flex-col items-center justify-center p-7 text-center">
            <XCircle className="h-9 w-9 text-[var(--muted)]" />
            <h1 className="mt-3 text-xl font-extrabold">Private duel cancelled or expired</h1>
            <p className="mt-1.5 max-w-[38ch] text-sm text-[var(--muted)]">
              This invite link is no longer active. Jump back to the floor to start a new duel!
            </p>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="btn-coral mt-5"
            >
              Back to Floor
            </button>
          </div>
        )}

        {/* STAGE 0: Waiting for Friend Invite */}
        {duel.status === "waiting_invite" && (
          <div
            id="private-invite-waiting-card"
            className="paper-card-dashed animate-rise flex flex-1 flex-col items-center justify-center p-6 text-center sm:p-8"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--accent-edge)] bg-[var(--accent)] text-[var(--accent-ink)]">
              <Swords className="h-6 w-6" />
            </div>
            <h1 className="mt-3 text-xl font-extrabold">Waiting for your friend...</h1>
            <p className="mt-1.5 max-w-[42ch] text-sm text-[var(--muted)]">
              Send this challenge link. The moment they tap <strong>Accept</strong>, the blind pick begins!
            </p>

            {inviteExpiresMs > 0 && (
              <div
                id="invite-expiry-pill"
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 text-xs font-semibold text-[var(--muted)]"
              >
                <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span className="tabular">
                  Invite expires in {formatCountdown(inviteExpiresMs - nowMs)}
                </span>
              </div>
            )}

            {duel.inviteCode && (
              <div className="mt-5 flex w-full max-w-[460px] flex-col items-center gap-3.5">
                <div className="flex w-full flex-wrap items-center justify-center gap-2">
                  <code className="font-mono-ticker max-w-full truncate rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 text-xs font-bold sm:text-sm">
                    {inviteUrl}
                  </code>
                  <button
                    type="button"
                    id="copy-private-invite-btn"
                    onClick={copyPrivateLink}
                    className="btn-coral btn-coral-sm"
                  >
                    {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedInvite ? "Copied!" : "Copy Link"}</span>
                  </button>
                </div>

                {/* 1-Tap Social Invite Buttons: WhatsApp, X, Telegram, Native Share */}
                <QuickSocialShareBar
                  idPrefix="invite"
                  title="DiamondHands Private Duel"
                  text={`${duel.me?.handle || "I"} challenged you to a ${TIMEFRAME_CONFIG[duel.timeframe].label} DiamondHands stock duel! Pick a ticker and race me:`}
                  url={inviteUrl}
                  showTelegram
                />

                <button
                  type="button"
                  id="cancel-invite-btn"
                  disabled={cancellingInvite}
                  onClick={handleCancelInvite}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--muted)] transition hover:bg-[rgba(var(--ink-rgb),0.06)] hover:text-[var(--down)]"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>{cancellingInvite ? "Cancelling..." : "Cancel Private Duel"}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* STAGE 1: Blind Pick & Clash */}
        {(duel.status === "picking" || duel.status === "clash") && (
          <div className="paper-card animate-rise flex flex-col gap-3 p-4 sm:p-5">
            {duel.isFadeLeader && (
              <div
                id="fade-leader-banner"
                className="rounded-xl border border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.14)] px-3.5 py-2 text-center text-xs font-bold text-[var(--ink)]"
              >
                🗡️ FADE #1 CHALLENGE — Beat {duel.fadeTargetHandle ?? "the #1 leader"}&apos;s locked daily pick to unlock the Giant Killer badge!
              </div>
            )}
            {duel.status === "clash" ? (
              <div className="rounded-xl border-2 border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.26)] px-3.5 py-2.5 text-center text-sm font-bold">
                ⚡ CLASH! You both picked ${duel.myPick.symbol}{" "}
                {duel.myPick.direction === "up" ? "▲" : "▼"} — switch ticker or flip direction!
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
                    Blind Pick — Choose your weapon
                  </h1>
                  <p className="text-xs text-[var(--muted)]">
                    Hidden from your opponent until both lock in.
                  </p>
                </div>
                <span
                  className="rounded-full px-2.5 py-1 text-xs font-bold"
                  style={{
                    background: duel.opponentPick.locked
                      ? "var(--up-bg)"
                      : "rgba(var(--ink-rgb), 0.06)",
                    color: duel.opponentPick.locked ? "var(--up)" : "var(--muted)",
                  }}
                >
                  {duel.opponentPick.locked
                    ? "✓ Rival locked in"
                    : "Rival is picking..."}
                </span>
              </div>
            )}

            {duel.status === "picking" && duel.myPick.locked ? (
              <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                <div className="rounded-2xl border-2 border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.14)] px-6 py-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                    Your Pick Locked
                  </div>
                  <div className="font-mono-ticker mt-1 text-3xl font-black">
                    ${duel.myPick.symbol} {duel.myPick.direction === "up" ? "▲" : "▼"}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--muted)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Waiting for rival to lock in...</span>
                </div>
              </div>
            ) : (
              <TickerPicker
                priceSource={duel.priceSource}
                selectedSymbol={effectiveSymbol}
                direction={direction}
                onSelectSymbol={setSelectedSymbol}
                onChangeDirection={setDirection}
                onConfirm={handleLockPick}
                submitting={submittingPick}
                confirmLabel={
                  effectiveSymbol
                    ? `Lock $${effectiveSymbol} ${direction === "up" ? "Long ▲" : "Short ▼"}`
                    : "Tap a ticker above to lock in"
                }
              />
            )}
          </div>
        )}

        {/* STAGE 2: 2-Second Dramatic Reveal */}
        {isRevealPhase && (
          <div className="paper-card animate-rise flex flex-1 flex-col items-center justify-center gap-4 p-7 text-center">
            <span className="rounded-full bg-[rgba(var(--accent-rgb),0.3)] px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
              Picks Revealed — Starting Bell!
            </span>
            <div className="grid w-full max-w-[480px] grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="flex flex-col items-center rounded-2xl border-2 border-[var(--accent-edge)] bg-[var(--bg)] p-4">
                <div className="text-xs font-bold text-[var(--muted)]">
                  {countryCodeToFlag(duel.me?.countryCode)} {duel.me?.handle || "YOU"}
                </div>
                {duel.myPick.symbol && (
                  <TickerAvatar symbol={duel.myPick.symbol} size={42} className="mt-2" />
                )}
                <div className="font-mono-ticker mt-1.5 text-xl font-black">
                  {duel.myPick.symbol}
                </div>
                <div
                  className="mt-0.5 text-xs font-extrabold"
                  style={{
                    color: duel.myPick.direction === "up" ? "var(--up)" : "var(--down)",
                  }}
                >
                  {duel.myPick.direction === "up" ? "▲ LONG" : "▼ SHORT"}
                </div>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--accent-edge)] bg-[var(--accent)] text-xs font-black text-[var(--accent-ink)]">
                VS
              </div>

              <div className="flex flex-col items-center rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div className="text-xs font-bold text-[var(--muted)]">
                  {countryCodeToFlag(duel.opponent?.countryCode)} {duel.opponent?.handle || "RIVAL"}
                </div>
                {duel.opponentPick.symbol && (
                  <TickerAvatar symbol={duel.opponentPick.symbol} size={42} className="mt-2" />
                )}
                <div className="font-mono-ticker mt-1.5 text-xl font-black">
                  {duel.opponentPick.symbol}
                </div>
                <div
                  className="mt-0.5 text-xs font-extrabold"
                  style={{
                    color:
                      duel.opponentPick.direction === "up" ? "var(--up)" : "var(--down)",
                  }}
                >
                  {duel.opponentPick.direction === "up" ? "▲ LONG" : "▼ SHORT"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3 & 4: Live Dual-Ticker Race & Final Bell Settlement */}
        {((duel.status === "live" && !isRevealPhase) || duel.status === "settled") && (
          <div className="relative flex flex-col gap-3">
            {/* Floating Reactions Overlay */}
            <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 mx-auto h-40 max-w-[620px]">
              {floating.map((f) => (
                <span
                  key={f.id}
                  className="animate-float-emoji absolute bottom-0 text-3xl"
                  style={{ left: `${f.leftPct}%` }}
                >
                  {f.emoji}
                </span>
              ))}
            </div>

            {/* Final Bell Outcome Banner (when settled) */}
            {duel.status === "settled" && (
              <div
                id="settlement-card"
                className="paper-card animate-rise border-2 p-4 sm:p-5"
                style={{
                  borderColor:
                    duel.winnerRole === "me"
                      ? "var(--up)"
                      : duel.winnerRole === "opponent"
                        ? "var(--down)"
                        : "var(--accent-edge)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1
                        className="text-2xl font-black tracking-tight"
                        style={{
                          color:
                            duel.winnerRole === "me"
                              ? "var(--up)"
                              : duel.winnerRole === "opponent"
                                ? "var(--down)"
                                : "var(--ink)",
                        }}
                      >
                        {duel.winnerRole === "me"
                          ? `YOU WON! +${duel.pointsDelta} pt${duel.pointsDelta > 1 ? "s" : ""}`
                          : duel.winnerRole === "opponent"
                            ? `DEFEAT -${duel.pointsDelta} pt${duel.pointsDelta > 1 ? "s" : ""}`
                            : "DRAW · 0 pts"}
                      </h1>
                      {(duel.me?.currentStreak ?? 0) >= 2 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(var(--accent-rgb),0.3)] px-2.5 py-0.5 text-xs font-extrabold">
                          <Flame className="h-3.5 w-3.5" /> {duel.me?.currentStreak} Streak
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                      <span className="tabular font-semibold">
                        {duel.winnerRole === "me"
                          ? `+${duel.eloDelta} Elo`
                          : duel.winnerRole === "opponent"
                            ? `-${duel.eloDelta} Elo`
                            : "Elo unchanged"}
                      </span>
                      {duel.me && (
                        <>
                          <span>·</span>
                          <span className="tabular font-semibold text-[var(--ink)]">
                            Vault: {duel.me.points >= 0 ? "+" : ""}
                            {duel.me.points} pts
                          </span>
                        </>
                      )}
                      {duel.opponentKind && (
                        <>
                          <span>·</span>
                          <span>
                            {duel.opponentKind === "human"
                              ? "🧑 Live Human"
                              : duel.opponentKind === "ghost"
                                ? "👻 Ghost Replay"
                                : "🤖 Bot Rival"}
                          </span>
                        </>
                      )}
                      {duel.replayTapeLabel && (
                        <>
                          <span>·</span>
                          <span>📼 Historical Tape · {duel.replayTapeLabel}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Upgraded Shareable Matchup Card Image + 1-Tap WhatsApp / X / Share / PNG */}
                {sharePayload && (
                  <MatchCardShareBar
                    card={sharePayload}
                    resultUrl={resultUrl}
                    showPreview
                  />
                )}

                {/* Country World Cup Impact Banner (clarifies duel pt earned vs nation total) */}
                {duel.countryImpact && (
                  <div
                    id="country-impact-banner"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)]"
                  >
                    <span>
                      🌍{" "}
                      {duel.countryImpact.rank === 1 ? (
                        <>
                          Your +{duel.pointsDelta} pt win keeps{" "}
                          <strong>
                            {countryCodeToFlag(duel.countryImpact.countryCode)}{" "}
                            {getCountryInfo(duel.countryImpact.countryCode).name}
                          </strong>{" "}
                          at <strong>#1</strong> in the World Cup!
                        </>
                      ) : (
                        <>
                          Your +{duel.pointsDelta} pt win boosted{" "}
                          <strong>
                            {countryCodeToFlag(duel.countryImpact.countryCode)}{" "}
                            {getCountryInfo(duel.countryImpact.countryCode).name}
                          </strong>{" "}
                          to <strong>#{duel.countryImpact.rank}</strong>
                          {duel.countryImpact.pointsToNext !== null &&
                            duel.countryImpact.nextCountryCode && (
                              <>
                                {" "}
                                — {duel.countryImpact.pointsToNext} pts behind{" "}
                                {countryCodeToFlag(duel.countryImpact.nextCountryCode)}{" "}
                                {getCountryInfo(duel.countryImpact.nextCountryCode).name}
                              </>
                            )}
                        </>
                      )}
                    </span>
                    <span className="tabular font-bold text-[var(--accent)]">
                      Nation Total: {duel.countryImpact.points} pts
                    </span>
                  </div>
                )}

                {/* New Vault Flag / Achievements Callout */}
                {(duel.newCountryStamp || duel.newAchievements.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
                    {duel.newCountryStamp && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.14)] px-3 py-1 text-xs font-bold">
                        💎 New Vault Flag:{" "}
                        {countryCodeToFlag(duel.newCountryStamp)}{" "}
                        {getCountryInfo(duel.newCountryStamp).name}
                      </span>
                    )}
                    {duel.newAchievements.map((code) => {
                      const def = ACHIEVEMENTS.find((a) => a.code === code);
                      if (!def) return null;
                      return (
                        <span
                          key={code}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-xs font-bold"
                        >
                          {def.icon} {def.title}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Best-of-3 Series Clinch Callout */}
                {duel.series && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold">
                    <span>
                      ⚔️ Best of 3 Series · Round {duel.series.round}
                    </span>
                    <span className="tabular">
                      YOU {duel.series.myWins} – {duel.series.opponentWins} RIVAL
                      {duel.series.seriesWinnerRole === "me" && (
                        <span className="ml-2 text-[var(--up)]">
                          🏆 SERIES WON (+2 BONUS PTS!)
                        </span>
                      )}
                      {duel.series.seriesWinnerRole === "opponent" && (
                        <span className="ml-2 text-[var(--down)]">SERIES LOST</span>
                      )}
                    </span>
                  </div>
                )}

                {/* Rematch / Best-of-3 / Next Rival CTAs */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    id="next-rival-btn"
                    disabled={findingNext}
                    onClick={handleNextStranger}
                    className="btn-coral flex-1"
                  >
                    <SkipForward className="h-4 w-4" />
                    <span>
                      {findingNext
                        ? "Finding next rival..."
                        : duel.timeframe === "1h" || duel.timeframe === "1d"
                          ? "Back to Floor"
                          : "Next Rival (Esc)"}
                    </span>
                  </button>
                  <button
                    type="button"
                    id="best-of-3-btn"
                    disabled={rematching}
                    onClick={() => handleRematch(true)}
                    className="pill-control !h-[52px] !rounded-[12px] !px-4 font-bold"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>
                      {rematching
                        ? "..."
                        : duel.series && !duel.series.seriesWinnerRole
                          ? `Round ${duel.series.round + 1} (Bo3)`
                          : "Best of 3 (+2pt)"}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Live Overtake Flash Toast */}
            {overtakeToast && duel.status === "live" && (
              <div
                id="overtake-toast"
                className="animate-rise rounded-xl border px-3.5 py-2 text-center text-xs font-extrabold tracking-wide"
                style={{
                  background:
                    overtakeToast === "me" ? "var(--up-bg)" : "var(--down-bg)",
                  borderColor:
                    overtakeToast === "me" ? "var(--up-border)" : "var(--down-border)",
                  color: overtakeToast === "me" ? "var(--up)" : "var(--down)",
                }}
              >
                {overtakeToast === "me"
                  ? "⚡ YOU TOOK THE LEAD! HOLD YOUR NERVE!"
                  : "⚠️ RIVAL JUST OVERTOOK YOU!"}
              </div>
            )}

            {/* Live Lead Spread Pill + Dynamic Momentum Split Bar */}
            <div className="tv-card flex flex-col gap-2 px-4 py-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="tabular text-[var(--up)]">
                  YOU {formatReturnPct(displayMyRet)}
                </span>
                <span
                  className="tabular rounded-md px-2.5 py-0.5 text-[11px] font-bold"
                  style={{
                    background:
                      bpsSpread > 0
                        ? "var(--up-bg)"
                        : bpsSpread < 0
                          ? "var(--down-bg)"
                          : "rgba(var(--ink-rgb), 0.07)",
                    color:
                      bpsSpread > 0
                        ? "var(--up)"
                        : bpsSpread < 0
                          ? "var(--down)"
                          : "var(--ink)",
                  }}
                >
                  {bpsSpread > 0
                    ? `LEADING BY +${bpsSpread} bps`
                    : bpsSpread < 0
                      ? `TRAILING BY ${Math.abs(bpsSpread)} bps`
                      : "DEAD EVEN (0 bps)"}
                </span>
                <span className="tabular text-[var(--down)]">
                  RIVAL {formatReturnPct(displayOppRet)}
                </span>
              </div>
              <div className="split-bar !h-[6px]">
                <div
                  className="h-full rounded-l-full transition-all duration-300"
                  style={{
                    width: `${Math.min(86, Math.max(14, 50 + bpsSpread * 0.45))}%`,
                    background: "var(--up)",
                  }}
                />
                <div
                  className="h-full flex-1 rounded-r-full transition-all duration-300"
                  style={{ background: "var(--down)" }}
                />
              </div>
            </div>

            {/* Dual-Ticker Live Area Chart */}
            <DualRaceChart
              points={
                racePoints.length > 0
                  ? racePoints
                  : [
                      { t: 0, myRet: 0, oppRet: 0 },
                      { t: 1, myRet: displayMyRet, oppRet: displayOppRet },
                    ]
              }
              myLabel={`YOU (${duel.myPick.symbol} ${duel.myPick.direction === "up" ? "▲" : "▼"})`}
              oppLabel={`RIVAL (${duel.opponentPick.symbol} ${duel.opponentPick.direction === "up" ? "▲" : "▼"})`}
              timeframeCaption={`${TIMEFRAME_CONFIG[duel.timeframe].label.toLowerCase()} · ${
                duel.priceSource === "replay"
                  ? "historical tape (date revealed at bell)"
                  : badge.label.toLowerCase()
              }`}
              theme={theme}
            />

            {/* Side-by-Side Live Matchup Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <MatchupSideCard
                title="YOU"
                country={duel.me?.countryCode ?? "US"}
                symbol={duel.myPick.symbol ?? "—"}
                direction={duel.myPick.direction ?? "up"}
                entryPrice={duel.myPick.entryPrice}
                currentPrice={
                  duel.status === "settled"
                    ? duel.myPick.exitPrice
                    : myLivePrice ?? duel.myPick.entryPrice
                }
                returnPct={displayMyRet}
                highlight={displayMyRet > displayOppRet}
              />
              <MatchupSideCard
                title="RIVAL"
                country={duel.opponent?.countryCode ?? "US"}
                symbol={duel.opponentPick.symbol ?? "—"}
                direction={duel.opponentPick.direction ?? "up"}
                entryPrice={duel.opponentPick.entryPrice}
                currentPrice={
                  duel.status === "settled"
                    ? duel.opponentPick.exitPrice
                    : oppLivePrice ?? duel.opponentPick.entryPrice
                }
                returnPct={displayOppRet}
                highlight={displayOppRet > displayMyRet}
              />
            </div>

            {/* Bottom Reaction Bar during Live Duel */}
            {duel.status === "live" && (
              <div className="tv-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
                <div className="flex items-center gap-1.5">
                  <span className="mr-1 hidden text-xs font-semibold text-[var(--muted)] sm:inline">
                    React:
                  </span>
                  {REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleReaction(emoji)}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--bg)] text-base transition hover:scale-110 active:scale-95"
                      aria-label={`Send ${emoji} reaction`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/")}
                  className="pill-control !h-9 !px-3.5 !text-xs"
                >
                  {duel.timeframe === "1h" || duel.timeframe === "1d"
                    ? "Play Blitz While Waiting"
                    : "Leave Arena"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Compact Rival Chat Box (visible whenever paired — shows only username & country flag) */}
        {duel.opponent && duel.status !== "waiting_invite" && (
          <RivalChatBox
            duelId={duel.id}
            me={duel.me}
            opponent={duel.opponent}
            messages={chatMessages}
            onMessageSent={appendChatMessage}
          />
        )}
      </main>
    </div>
  );
}

function MatchupSideCard({
  title,
  country,
  symbol,
  direction,
  entryPrice,
  currentPrice,
  returnPct,
  highlight,
}: {
  title: string;
  country: string;
  symbol: string;
  direction: Direction;
  entryPrice: number | null;
  currentPrice: number | null;
  returnPct: number;
  highlight: boolean;
}) {
  const asset = getAsset(symbol);
  return (
    <div
      className="tv-card flex flex-col gap-3 p-4 transition"
      style={{
        borderColor: highlight ? "var(--accent-edge)" : "var(--line)",
        boxShadow: highlight ? "0 3px 0 var(--accent-edge)" : undefined,
      }}
    >
      {/* Top row: TickerAvatar + Asset Name + Ticker Pill + Live Return */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <TickerAvatar symbol={symbol} size={36} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[0.92rem] font-semibold text-[var(--ink)]">
                {asset?.name ?? symbol}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="ticker-pill">{symbol}</span>
              <span
                className="text-[0.72rem] font-bold"
                style={{ color: direction === "up" ? "var(--up)" : "var(--down)" }}
              >
                {direction === "up" ? "LONG ▲" : "SHORT ▼"}
              </span>
              <span className="text-[0.72rem] text-[var(--muted)]">
                · {countryCodeToFlag(country)} {title}
              </span>
            </div>
          </div>
        </div>

        <div
          className="tabular shrink-0 text-right text-lg font-bold"
          style={{ color: returnPct >= 0 ? "var(--up)" : "var(--down)" }}
        >
          {formatReturnPct(returnPct)}
        </div>
      </div>

      {/* Bottom 2-column Last & Entry metrics (matching Image 2 card footer) */}
      <div className="grid grid-cols-2 gap-2 border-t border-[var(--line)] pt-2.5">
        <div>
          <div className="text-[0.7rem] text-[var(--muted)]">Entry</div>
          <div className="tabular text-[0.86rem] font-semibold text-[var(--ink)]">
            {entryPrice !== null ? formatNumericPrice(entryPrice) : "—"}
            <span className="unit-usd">USD</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[0.7rem] text-[var(--muted)]">Last</div>
          <div className="tabular text-[0.86rem] font-semibold text-[var(--ink)]">
            {currentPrice !== null ? formatNumericPrice(currentPrice) : "—"}
            <span className="unit-usd">USD</span>
          </div>
        </div>
      </div>
    </div>
  );
}
