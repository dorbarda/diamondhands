"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Globe,
  Loader2,
  Lock,
  MessageCircle,
  Play,
  Send,
  Sparkles,
  Users,
  WifiOff,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useApp } from "@/components/app-provider";
import { QuickSocialShareBar } from "@/components/share-action-bar";
import { TickerAvatar } from "@/components/ticker-avatar";
import { TickerPicker } from "@/components/ticker-picker";
import {
  buildPartyColorMap,
  PartyRaceChart,
  type PartyRacePoint,
} from "@/components/party-race-chart";
import { countryCodeToFlag } from "@/lib/countries";
import { getPriceSourceBadge } from "@/lib/market-hours";
import { formatReturnPct, TIMEFRAME_CONFIG } from "@/lib/scoring";
import { playSound } from "@/lib/sound";
import type { ArenaRoomView, Direction, RoomChatMessage } from "@/lib/types";

function formatSec(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ArenaRoomViewClient({ slug }: { slug: string }) {
  const router = useRouter();
  const { player, theme, soundEnabled, refreshSession } = useApp();

  const [room, setRoom] = useState<ArenaRoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [reconnecting, setReconnecting] = useState(false);

  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction>("up");
  const [submittingPick, setSubmittingPick] = useState(false);
  const [startingRound, setStartingRound] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [racePoints, setRacePoints] = useState<PartyRacePoint[]>([]);
  const trackedRoundRef = useRef<number>(0);
  const settledRoundSyncedRef = useRef<number>(0);

  // Moderated party chat
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const appendMessage = useCallback((msg: RoomChatMessage) => {
    setMessages((prev) =>
      prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-79), msg]
    );
  }, []);

  const recordRoomSample = useCallback((nextRoom: ArenaRoomView) => {
    if (nextRoom.round !== trackedRoundRef.current) {
      trackedRoundRef.current = nextRoom.round;
      setRacePoints([]);
    }
    if (nextRoom.status !== "live" && nextRoom.status !== "settled") return;

    const startMs = nextRoom.startedAt ? new Date(nextRoom.startedAt).getTime() : 0;
    const endMs = nextRoom.endsAt ? new Date(nextRoom.endsAt).getTime() : 0;
    const serverMs = new Date(nextRoom.serverNow).getTime();
    const duration = Math.max(1000, endMs - startMs);
    const progress =
      nextRoom.status === "settled"
        ? 1
        : Math.max(0, Math.min(1, (serverMs - startMs) / duration));

    const values: Record<string, number> = {};
    for (const p of nextRoom.participants) {
      if (p.symbol) {
        values[p.playerId] = p.returnPct ?? 0;
      }
    }

    setRacePoints((prev) => {
      if (nextRoom.status === "settled" && prev.length > 0 && prev[prev.length - 1].t >= 0.999) {
        return prev;
      }
      const zeroValues = Object.fromEntries(
        Object.keys(values).map((id) => [id, 0])
      );
      const base = prev.length === 0 ? [{ t: 0, values: zeroValues }] : prev;
      return [...base.slice(-140), { t: progress, values }];
    });
  }, []);

  const fetchRoom = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Party duel not found or expired.");
        return;
      }
      const data = (await res.json()) as { room?: ArenaRoomView };
      if (!data.room) return;
      const serverTime = new Date(data.room.serverNow).getTime();
      setClockOffsetMs(serverTime - Date.now());
      setRoom(data.room);
      setMessages(data.room.chatMessages ?? []);
      recordRoomSample(data.room);
      if (
        data.room.status === "settled" &&
        data.room.round > 0 &&
        settledRoundSyncedRef.current !== data.room.round
      ) {
        settledRoundSyncedRef.current = data.room.round;
        void refreshSession();
      }
    } catch {
      // retry next tick
    }
  }, [slug, recordRoomSample, refreshSession]);

  // Auto-reconnecting SSE for party events
  useEffect(() => {
    let active = true;
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    Promise.resolve().then(() => {
      if (active) void fetchRoom();
    });

    const connect = () => {
      if (!active) return;
      es = new EventSource(`/api/events?roomSlug=${encodeURIComponent(slug)}`);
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
            void fetchRoom();
            connect();
          }
        }, delay);
      };
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            roomChatMessage?: RoomChatMessage;
          };
          if (msg.type === "room_updated") {
            void fetchRoom();
          } else if (msg.type === "room_chat" && msg.roomChatMessage) {
            appendMessage(msg.roomChatMessage);
          }
        } catch {
          // ignore
        }
      };
    };

    connect();

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      es?.close();
    };
  }, [slug, fetchRoom, appendMessage]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now() + clockOffsetMs), 200);
    return () => clearInterval(id);
  }, [clockOffsetMs]);

  // Poll during public lobby auto-start, picking, and live rounds (650ms silky ticks when live!)
  useEffect(() => {
    if (!room) return;
    const needsPoll =
      (room.status === "lobby" && room.visibility === "public") ||
      room.status === "picking" ||
      room.status === "live";
    if (needsPoll) {
      const intervalMs = room.status === "live" ? 650 : 900;
      const id = setInterval(() => {
        void fetchRoom();
      }, intervalMs);
      return () => clearInterval(id);
    }
  }, [room, fetchRoom]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const effectiveSymbol = useMemo(() => {
    if (selectedSymbol) return selectedSymbol;
    if (room?.myParticipant?.symbol) return room.myParticipant.symbol;
    return null;
  }, [selectedSymbol, room]);

  const colorMap = useMemo(
    () => buildPartyColorMap(room?.participants ?? [], player?.id, theme),
    [room?.participants, player?.id, theme]
  );

  const handleStartRound = async (tf: "30s" | "1m", fillBots = false) => {
    if (startingRound) return;
    setStartingRound(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", timeframe: tf, fillBots }),
      });
      const data = (await res.json()) as { room?: ArenaRoomView };
      if (data.room) {
        playSound("match", soundEnabled);
        setRoom(data.room);
        recordRoomSample(data.room);
      }
    } finally {
      setStartingRound(false);
    }
  };

  const handleLockPick = async () => {
    if (!effectiveSymbol || submittingPick) return;
    setSubmittingPick(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pick",
          symbol: effectiveSymbol,
          direction,
        }),
      });
      const data = (await res.json()) as { room?: ArenaRoomView };
      if (data.room) {
        playSound("lock", soundEnabled);
        setRoom(data.room);
        recordRoomSample(data.room);
      }
    } finally {
      setSubmittingPick(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sendingChat) return;
    setSendingChat(true);
    setChatError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "chat", text }),
      });
      const data = (await res.json()) as { message?: RoomChatMessage; error?: string };
      if (!res.ok) {
        setChatError(data.error ?? "Message blocked.");
        return;
      }
      if (data.message) appendMessage(data.message);
      setDraft("");
    } finally {
      setSendingChat(false);
    }
  };

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(window.location.href).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (error) {
    return (
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Navbar />
        <main className="mx-auto flex max-w-[520px] flex-1 flex-col items-center justify-center px-5 text-center">
          <div className="tv-card w-full p-7">
            <h1 className="font-display text-xl font-bold">{error}</h1>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="btn-coral mt-5 w-full"
            >
              Back to Floor
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Navbar />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Joining party duel...</span>
          </div>
        </main>
      </div>
    );
  }

  const badge = getPriceSourceBadge(room.priceSource);
  const autoStartMs = room.autoStartAt ? new Date(room.autoStartAt).getTime() : 0;
  const pickDeadlineMs = room.pickDeadlineAt ? new Date(room.pickDeadlineAt).getTime() : 0;
  const endMs = room.endsAt ? new Date(room.endsAt).getTime() : 0;
  const isPublic = room.visibility === "public";
  const openSeats = Math.max(0, room.maxPlayers - room.participants.length);
  const canStartRound = isPublic ? Boolean(room.myParticipant) : room.isHost;

  const timerLabel =
    room.status === "lobby" && isPublic && autoStartMs > 0
      ? `STARTING ${Math.max(0, Math.ceil((autoStartMs - nowMs) / 1000))}s`
      : room.status === "picking"
        ? `${Math.max(0, Math.ceil((pickDeadlineMs - nowMs) / 1000))}s PICK`
        : room.status === "live"
          ? formatSec(endMs - nowMs)
          : room.status === "settled"
            ? "ROUND FINAL"
            : "PARTY LOBBY";

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[920px] flex-1 flex-col gap-4 px-4 pb-10 pt-3">
        {reconnecting && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.14)] px-3 py-1.5 text-xs font-bold">
            <WifiOff className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Reconnecting to party duel...</span>
          </div>
        )}

        {/* Top Bar */}
        <div className="tv-card flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="icon-circle !h-9 !w-9"
              aria-label="Back to floor"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display m-0 text-lg font-bold tracking-tight">
                  {room.title}
                </h1>
                <span className="ticker-pill">
                  {isPublic ? (
                    <>
                      <Globe className="mr-1 h-3 w-3 text-[var(--accent)]" /> Public Party
                    </>
                  ) : (
                    <>
                      <Lock className="mr-1 h-3 w-3 text-[var(--accent)]" /> Private Party
                    </>
                  )}
                </span>
                <span id="party-seat-badge" className="ticker-pill">
                  <Users className="mr-1 h-3 w-3" /> {room.participants.length}/{room.maxPlayers} players
                </span>
                {room.round > 0 && <span className="ticker-pill">Round {room.round}</span>}
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {isPublic
                  ? `5-player global party · ${badge.shortLabel}`
                  : `Hosted by ${countryCodeToFlag(room.hostCountry)} ${room.hostHandle} · 1–5 friends · ${badge.shortLabel}`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              id="room-timer"
              className="tabular font-mono-ticker rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-sm font-black"
            >
              {timerLabel}
            </span>
            <button
              type="button"
              id="copy-room-link-btn"
              onClick={handleCopyInvite}
              className="pill-control !h-9 !px-3 !text-xs"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--up)]" /> Link Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Share Party Link
                </>
              )}
            </button>
          </div>
        </div>

        {/* Public Party Matchmaking Banner */}
        {room.status === "lobby" && isPublic && (
          <div
            id="public-party-matching-banner"
            className="tv-card animate-rise flex flex-wrap items-center justify-between gap-3 border-[var(--accent-edge)] p-4"
          >
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
              <div>
                <div className="text-sm font-bold text-[var(--ink)]">
                  Finding 5 players worldwide ({room.participants.length}/5 seated)...
                </div>
                <div className="text-xs text-[var(--muted)]">
                  Round 1 blind pick starts automatically as soon as the table fills!
                </div>
              </div>
            </div>
            <button
              type="button"
              id="start-room-30s-btn"
              disabled={startingRound}
              onClick={() => void handleStartRound(room.timeframe, true)}
              className="btn-coral btn-coral-sm"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Start Now</span>
            </button>
          </div>
        )}

        {/* Private Party Lobby OR Post-Round Controls */}
        {((room.status === "lobby" && !isPublic) || room.status === "settled") && (
          <div className="tv-card flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[var(--ink)]">
                  {room.status === "lobby"
                    ? `Private Party (${room.participants.length}/${room.maxPlayers} seated)`
                    : `Round ${room.round} complete! ${room.replayTapeLabel ? `📼 Historical Tape · ${room.replayTapeLabel}` : ""}`}
                </div>
                <div className="text-xs text-[var(--muted)]">
                  {room.status === "settled" && room.participants[0] ? (
                    <>
                      🏆{" "}
                      <strong className="text-[var(--ink)]">
                        {countryCodeToFlag(room.participants[0].countryCode)}{" "}
                        {room.participants[0].handle}
                      </strong>{" "}
                      won the round (+3 party pts
                      {room.participants.length >= 2 && !room.participants[0].isBot
                        ? " · +1 global Vault pt"
                        : ""}
                      ).{" "}
                      {canStartRound ? "Ready for the next round?" : ""}
                    </>
                  ) : canStartRound ? (
                    room.status === "lobby"
                      ? "Share the party link with up to 4 friends, or launch right now with 1–5 players."
                      : "Ready for the next round?"
                  ) : (
                    `Waiting for ${countryCodeToFlag(room.hostCountry)} ${room.hostHandle} to start the next round...`
                  )}
                </div>
              </div>
              {canStartRound && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    id="start-room-30s-btn"
                    disabled={startingRound}
                    onClick={() => void handleStartRound("30s", false)}
                    className="btn-coral btn-coral-sm"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{startingRound ? "Starting..." : "Start 30s Round"}</span>
                  </button>
                  <button
                    type="button"
                    id="start-room-1m-btn"
                    disabled={startingRound}
                    onClick={() => void handleStartRound("1m", false)}
                    className="pill-control !h-10 !px-3.5 !text-xs font-bold"
                  >
                    60s Round
                  </button>
                  {!isPublic && openSeats > 0 && (
                    <button
                      type="button"
                      id="fill-party-bots-btn"
                      disabled={startingRound}
                      onClick={() => void handleStartRound(room.timeframe, true)}
                      className="pill-control !h-10 !px-3.5 !text-xs font-bold"
                      title="Fill remaining empty seats to 5 players with bots and start immediately"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Fill to 5 &amp; Start</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {room.status === "lobby" && !isPublic && typeof window !== "undefined" && (
              <div className="border-t border-[var(--line)] pt-3">
                <QuickSocialShareBar
                  idPrefix="party-invite"
                  title={room.title}
                  text={`Join my DiamondHands Party Duel (${room.participants.length}/${room.maxPlayers} seated)! Pick a stock and race 5-way:`}
                  url={window.location.href}
                  showTelegram
                  compact
                />
              </div>
            )}
          </div>
        )}

        {/* Blind Ticker Picker during Picking */}
        {room.status === "picking" && (
          <div className="tv-card animate-rise p-4 sm:p-5">
            {room.myParticipant?.locked ? (
              <div className="py-6 text-center">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Your Pick Is Locked
                </div>
                <div className="font-mono-ticker mt-1 text-2xl font-black">
                  ${room.myParticipant.symbol}{" "}
                  {room.myParticipant.direction === "up" ? "▲ LONG" : "▼ SHORT"}
                </div>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Waiting for all players in the party to lock in...
                </p>
              </div>
            ) : (
              <>
                <div className="mb-3">
                  <h2 className="font-display m-0 text-base font-bold">
                    Blind Pick — Round {room.round} ({room.timeframe})
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Hidden from everyone in the party until the starting bell rings!
                  </p>
                </div>
                <TickerPicker
                  priceSource={room.priceSource}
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
              </>
            )}
          </div>
        )}

        {/* Live Multi-Player Line Chart (visible during live race and settled photo-finish) */}
        {(room.status === "live" || room.status === "settled") && (
          <PartyRaceChart
            points={racePoints}
            participants={room.participants}
            myPlayerId={player?.id}
            colorMap={colorMap}
            timeframeCaption={`${TIMEFRAME_CONFIG[room.timeframe].label.toLowerCase()} · ${
              room.priceSource === "replay"
                ? "historical tape"
                : badge.label.toLowerCase()
            }`}
            theme={theme}
          />
        )}

        {/* 2-Column Live Party Leaderboard + Moderated Party Chat */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Live Party Standings */}
          <section className="tv-card p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="section-heading m-0">
                <span>Party Standings</span>
              </h2>
              <span className="text-xs text-[var(--muted)]">
                Top 3: +3 / +2 / +1 party pts · 1st: +1 Vault pt
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table id="room-standings-table" className="w-full border-collapse text-left text-[0.83rem]">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Player</th>
                    <th className="py-2 pr-3">Pick</th>
                    <th className="py-2 pr-3 text-right">Round P&amp;L</th>
                    <th className="py-2 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {room.participants.map((p, idx) => {
                    const isMe = player?.id === p.playerId;
                    const ret = p.returnPct;
                    const lineColor = colorMap[p.playerId];
                    return (
                      <tr
                        key={p.playerId}
                        className={isMe ? "bg-[rgba(var(--accent-rgb),0.09)]" : ""}
                      >
                        <td className="tabular py-2.5 pr-2 font-bold text-[var(--muted)]">
                          {idx === 0 && (room.status === "live" || room.status === "settled") ? (
                            <Crown className="h-4 w-4 text-[var(--accent)]" />
                          ) : (
                            idx + 1
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold">
                          <div className="flex items-center gap-1.5">
                            {(room.status === "live" || room.status === "settled") && lineColor && (
                              <span
                                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ background: lineColor }}
                                aria-hidden="true"
                              />
                            )}
                            <span>{countryCodeToFlag(p.countryCode)}</span>
                            <span className="truncate">{p.handle}</span>
                            {p.isHost && !isPublic && (
                              <span className="rounded bg-[rgba(var(--ink-rgb),0.08)] px-1.5 py-0.5 text-[10px] font-bold">
                                HOST
                              </span>
                            )}
                            {p.isBot && (
                              <span
                                className="rounded bg-[rgba(var(--ink-rgb),0.07)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]"
                                title="AI bot seat filler"
                              >
                                BOT
                              </span>
                            )}
                            {isMe && (
                              <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                YOU
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          {p.symbol ? (
                            <div className="flex items-center gap-1.5">
                              <TickerAvatar symbol={p.symbol} size={20} />
                              <span className="ticker-pill">
                                {p.symbol} {p.direction === "down" ? "▼" : "▲"}
                              </span>
                            </div>
                          ) : p.locked ? (
                            <span className="text-xs font-semibold text-[var(--up)]">
                              ✓ Locked
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--muted)]">—</span>
                          )}
                        </td>
                        <td
                          className="tabular py-2.5 pr-3 text-right font-bold"
                          style={{
                            color:
                              ret === null
                                ? "var(--muted)"
                                : ret >= 0
                                  ? "var(--up)"
                                  : "var(--down)",
                          }}
                        >
                          {ret !== null ? formatReturnPct(ret) : "—"}
                        </td>
                        <td className="tabular py-2.5 text-right font-bold">
                          {p.roomPoints}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Show open seats in lobby so 1–5 player capacity is crystal clear */}
                  {room.status === "lobby" &&
                    Array.from({ length: openSeats }, (_, i) => (
                      <tr key={`open-${i}`} className="opacity-55">
                        <td className="tabular py-2.5 pr-2 font-bold text-[var(--muted)]">
                          {room.participants.length + i + 1}
                        </td>
                        <td className="py-2.5 pr-3 text-xs italic text-[var(--muted)]" colSpan={4}>
                          {isPublic ? "Matching rival worldwide..." : "Open seat — share party link to invite"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Moderated Party Chat */}
          <section className="tv-card flex flex-col overflow-hidden lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold">
                <MessageCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Party Chat</span>
              </div>
              <span className="text-[11px] text-[var(--muted)]">
                Usernames &amp; flags only
              </span>
            </div>

            <div
              ref={chatScrollRef}
              className="flex h-[240px] flex-col gap-2 overflow-y-auto px-3.5 py-3"
            >
              {messages.length === 0 ? (
                <p className="my-auto text-center text-xs text-[var(--muted)]">
                  Drop your ticker calls or banter with the party!
                </p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="text-xs leading-snug">
                    <span className="font-bold text-[var(--ink)]">
                      {countryCodeToFlag(m.senderCountry)} {m.senderHandle}:{" "}
                    </span>
                    <span className="break-words text-[var(--ink)]">{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendChat}
              className="flex items-center gap-2 border-t border-[var(--line)] bg-[rgba(var(--bg-rgb),0.5)] px-3 py-2"
            >
              <input
                id="room-chat-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={180}
                placeholder="Message the party..."
                className="h-9 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--accent-edge)]"
              />
              <button
                type="submit"
                id="room-chat-send-btn"
                disabled={sendingChat || !draft.trim()}
                className="btn-coral btn-coral-sm !min-h-[36px] !px-3 !text-xs"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
            {chatError && (
              <div className="px-3 pb-2 text-[11px] font-semibold text-[var(--down)]">
                {chatError}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
