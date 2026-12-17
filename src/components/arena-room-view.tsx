"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Loader2,
  MessageCircle,
  Play,
  Send,
  Users,
  WifiOff,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { useApp } from "@/components/app-provider";
import { TickerAvatar } from "@/components/ticker-avatar";
import { TickerPicker } from "@/components/ticker-picker";
import { countryCodeToFlag } from "@/lib/countries";
import { getPriceSourceBadge } from "@/lib/market-hours";
import { formatReturnPct } from "@/lib/scoring";
import { playSound } from "@/lib/sound";
import type { ArenaRoomView, Direction, RoomChatMessage } from "@/lib/types";
import { getUniverseForSource } from "@/lib/universe";

function formatSec(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ArenaRoomViewClient({ slug }: { slug: string }) {
  const router = useRouter();
  const { player, soundEnabled } = useApp();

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

  // Moderated room chat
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

  const fetchRoom = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Arena room not found or expired.");
        return;
      }
      const data = (await res.json()) as { room?: ArenaRoomView };
      if (!data.room) return;
      const serverTime = new Date(data.room.serverNow).getTime();
      setClockOffsetMs(serverTime - Date.now());
      setRoom(data.room);
      setMessages(data.room.chatMessages ?? []);
    } catch {
      // retry next tick
    }
  }, [slug]);

  // Auto-reconnecting SSE for room events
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

  // Poll live prices/leaderboard during picking & live rounds
  useEffect(() => {
    if (!room) return;
    if (room.status === "picking" || room.status === "live") {
      const id = setInterval(() => {
        void fetchRoom();
      }, 1000);
      return () => clearInterval(id);
    }
  }, [room, fetchRoom]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const effectiveSymbol = useMemo(() => {
    if (selectedSymbol) return selectedSymbol;
    if (!room) return null;
    if (room.myParticipant?.symbol) return room.myParticipant.symbol;
    return getUniverseForSource(room.priceSource)[0]?.symbol ?? "NVDA";
  }, [selectedSymbol, room]);

  const handleStartRound = async (tf: "30s" | "1m") => {
    if (startingRound) return;
    setStartingRound(true);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", timeframe: tf }),
      });
      const data = (await res.json()) as { room?: ArenaRoomView };
      if (data.room) {
        playSound("match", soundEnabled);
        setRoom(data.room);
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
            <span>Joining live arena room...</span>
          </div>
        </main>
      </div>
    );
  }

  const badge = getPriceSourceBadge(room.priceSource);
  const pickDeadlineMs = room.pickDeadlineAt ? new Date(room.pickDeadlineAt).getTime() : 0;
  const endMs = room.endsAt ? new Date(room.endsAt).getTime() : 0;
  const timerLabel =
    room.status === "picking"
      ? `${Math.max(0, Math.ceil((pickDeadlineMs - nowMs) / 1000))}s PICK`
      : room.status === "live"
        ? formatSec(endMs - nowMs)
        : room.status === "settled"
          ? "ROUND FINAL"
          : "LOBBY";

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[920px] flex-1 flex-col gap-4 px-4 pb-10 pt-3">
        {reconnecting && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.14)] px-3 py-1.5 text-xs font-bold">
            <WifiOff className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Reconnecting to arena room...</span>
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
                  <Users className="mr-1 h-3 w-3" /> {room.participants.length} live
                </span>
                <span className="ticker-pill">Round {room.round}</span>
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                Hosted by {countryCodeToFlag(room.hostCountry)} {room.hostHandle} · {badge.shortLabel}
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
                  <Copy className="h-3.5 w-3.5" /> Share Room Link
                </>
              )}
            </button>
          </div>
        </div>

        {/* Host Controls when in Lobby or Settled */}
        {(room.status === "lobby" || room.status === "settled") && (
          <div className="tv-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="text-sm font-bold text-[var(--ink)]">
                {room.status === "lobby"
                  ? "Ready to drop the starting bell?"
                  : `Round ${room.round} complete! ${room.replayTapeLabel ? `📼 ${room.replayTapeLabel}` : ""}`}
              </div>
              <div className="text-xs text-[var(--muted)]">
                {room.isHost
                  ? "Share the room link with friends or viewers, then start a synchronized round."
                  : `Waiting for ${countryCodeToFlag(room.hostCountry)} ${room.hostHandle} to start the next round...`}
              </div>
            </div>
            {room.isHost && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  id="start-room-30s-btn"
                  disabled={startingRound}
                  onClick={() => void handleStartRound("30s")}
                  className="btn-coral btn-coral-sm"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{startingRound ? "Starting..." : "Start 30s Round"}</span>
                </button>
                <button
                  type="button"
                  id="start-room-1m-btn"
                  disabled={startingRound}
                  onClick={() => void handleStartRound("1m")}
                  className="pill-control !h-10 !px-3.5 !text-xs font-bold"
                >
                  Start 60s Round
                </button>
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
                  Waiting for all traders in the room to lock in...
                </p>
              </div>
            ) : (
              <>
                <div className="mb-3">
                  <h2 className="font-display m-0 text-base font-bold">
                    Blind Pick — Round {room.round} ({room.timeframe})
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Hidden from everyone in the room until the starting bell rings!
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
                      ? `Lock $${effectiveSymbol} ${direction === "up" ? "▲ LONG" : "▼ SHORT"}`
                      : "Select a ticker"
                  }
                />
              </>
            )}
          </div>
        )}

        {/* 2-Column Live Room Leaderboard + Moderated Room Chat */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Live Room Standings */}
          <section className="tv-card p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="section-heading m-0">
                <span>Live Arena Standings</span>
              </h2>
              <span className="text-xs text-[var(--muted)]">
                Top 3 earn +3 / +2 / +1 room pts
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table id="room-standings-table" className="w-full border-collapse text-left text-[0.83rem]">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Trader</th>
                    <th className="py-2 pr-3">Pick</th>
                    <th className="py-2 pr-3 text-right">Round P&amp;L</th>
                    <th className="py-2 text-right">Room Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {room.participants.map((p, idx) => {
                    const isMe = player?.id === p.playerId;
                    const ret = p.returnPct;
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
                            <span>{countryCodeToFlag(p.countryCode)}</span>
                            <span className="truncate">{p.handle}</span>
                            {p.isHost && (
                              <span className="rounded bg-[rgba(var(--ink-rgb),0.08)] px-1.5 py-0.5 text-[10px] font-bold">
                                HOST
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
                </tbody>
              </table>
            </div>
          </section>

          {/* Moderated Room Chat */}
          <section className="tv-card flex flex-col overflow-hidden lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold">
                <MessageCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Room Chat</span>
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
                  Drop your ticker calls or cheer on the room!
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
                placeholder="Chat with the room..."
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
