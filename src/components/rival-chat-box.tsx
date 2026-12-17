"use client";

import React, { useEffect, useRef, useState } from "react";
import { Flag, MessageCircle, Send, Volume2, VolumeX } from "lucide-react";
import { countryCodeToFlag } from "@/lib/countries";
import type { ChatMessage, DuelPlayerSnapshot } from "@/lib/types";

interface RivalChatBoxProps {
  duelId: string;
  me: DuelPlayerSnapshot | null;
  opponent: DuelPlayerSnapshot;
  messages: ChatMessage[];
  onMessageSent: (msg: ChatMessage) => void;
}

const QUICK_CHATS = ["GL! 💎", "Bold pick 👀", "GG 🤝"];

export function RivalChatBox({
  duelId,
  me,
  opponent,
  messages,
  onMessageSent,
}: RivalChatBoxProps) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [reported, setReported] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const visibleMessages = muted
    ? messages.filter((m) => m.senderId === me?.id)
    : messages;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [visibleMessages.length]);

  const sendText = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/duels/${encodeURIComponent(duelId)}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json()) as { message?: ChatMessage; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not send message.");
        return;
      }
      if (data.message) {
        onMessageSent(data.message);
      }
      setDraft("");
    } catch {
      setError("Connection error.");
    } finally {
      setSending(false);
    }
  };

  const handleReport = async () => {
    if (reported) return;
    setReported(true);
    setMuted(true);
    await fetch(`/api/duels/${encodeURIComponent(duelId)}/report`, {
      method: "POST",
    }).catch(() => {});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendText(draft);
  };

  const oppFlag = countryCodeToFlag(opponent.countryCode);

  return (
    <section
      id="rival-chat-box"
      aria-label="Rival chat"
      className="tv-card flex flex-col overflow-hidden"
    >
      {/* Compact Header: shows ONLY rival flag + username + Mute/Report safety actions */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-3.5 py-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
          <MessageCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>Rival Chat</span>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            id="rival-chat-identity"
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg)] px-2 py-0.5 text-xs font-semibold text-[var(--ink)]"
          >
            <span>{oppFlag}</span>
            <span>{opponent.handle}</span>
          </div>
          <button
            type="button"
            id="mute-rival-btn"
            onClick={() => setMuted((m) => !m)}
            title={muted ? "Unmute rival" : "Mute rival"}
            aria-label={muted ? "Unmute rival" : "Mute rival"}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] transition hover:text-[var(--ink)]"
          >
            {muted ? <VolumeX className="h-3 w-3 text-[var(--down)]" /> : <Volume2 className="h-3 w-3" />}
          </button>
          <button
            type="button"
            id="report-rival-btn"
            disabled={reported}
            onClick={handleReport}
            title={reported ? "Rival reported & muted" : "Report rival"}
            aria-label="Report rival"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] transition hover:text-[var(--down)] disabled:opacity-50"
          >
            <Flag className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Scrollable Message Transcript */}
      <div
        ref={scrollRef}
        className="flex max-h-[155px] min-h-[78px] flex-col gap-2 overflow-y-auto px-3.5 py-2.5"
      >
        {muted && (
          <div className="rounded-lg bg-[var(--bg)] px-2.5 py-1 text-center text-[11px] font-medium text-[var(--muted)]">
            {reported
              ? "Rival reported & muted for this duel."
              : "Rival muted. Tap the speaker icon to unmute."}
          </div>
        )}
        {visibleMessages.length === 0 ? (
          <div className="my-auto flex flex-col items-center gap-2 py-1 text-center">
            <p className="m-0 text-xs text-[var(--muted)]">
              Say hi to {oppFlag} <strong className="text-[var(--ink)]">{opponent.handle}</strong> — only usernames &amp; country flags are shown.
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {QUICK_CHATS.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendText(phrase)}
                  className="pill-control !h-7 !px-2.5 !text-[11px]"
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMine = me?.id === msg.senderId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
              >
                <span className="mb-0.5 text-[10px] font-semibold text-[var(--muted)]">
                  {countryCodeToFlag(msg.senderCountry)} {msg.senderHandle}
                </span>
                <div
                  className="max-w-[82%] break-words rounded-xl px-3 py-1.5 text-[0.83rem] leading-snug"
                  style={
                    isMine
                      ? {
                          background: "rgba(var(--accent-rgb), 0.13)",
                          border: "1px solid rgba(var(--accent-rgb), 0.34)",
                          color: "var(--ink)",
                        }
                      : {
                          background: "var(--bg)",
                          border: "1px solid var(--line)",
                          color: "var(--ink)",
                        }
                  }
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[var(--line)] bg-[rgba(var(--bg-rgb),0.55)] px-3 py-2"
      >
        <input
          id="rival-chat-input"
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={180}
          placeholder={`Message ${oppFlag} ${opponent.handle}...`}
          className="h-9 flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 text-[0.84rem] text-[var(--ink)] outline-none focus:border-[var(--accent-edge)]"
        />
        <button
          id="rival-chat-send-btn"
          type="submit"
          disabled={sending || !draft.trim()}
          className="btn-coral btn-coral-sm !min-h-[36px] !px-3.5 !text-xs"
          aria-label="Send message"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Send</span>
        </button>
      </form>
      {error && (
        <div
          id="rival-chat-error"
          className="px-3.5 pb-2 text-[11px] font-semibold text-[var(--down)]"
        >
          {error}
        </div>
      )}
    </section>
  );
}
