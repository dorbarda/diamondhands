"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X, Flame, Volume2, VolumeX, Moon, Sun, Check, ArrowRight } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { COUNTRIES, countryCodeToFlag, getCountryInfo } from "@/lib/countries";
import { ACHIEVEMENTS, formatReturnPct } from "@/lib/scoring";
import type { DuelView, LeaderboardEntry, PassportData } from "@/lib/types";

export function ModalSheets() {
  const {
    openSheet,
    setOpenSheet,
    player,
    setPlayer,
    theme,
    toggleTheme,
    soundEnabled,
    toggleSound,
    refreshSession,
  } = useApp();

  const [passport, setPassport] = useState<PassportData | null>(null);
  const [passportTab, setPassportTab] = useState<"flags" | "stats" | "achievements">("flags");
  const [leaderboard, setLeaderboard] = useState<{
    topPlayers: LeaderboardEntry[];
    hotStreaks: LeaderboardEntry[];
  } | null>(null);
  const [lbTab, setLbTab] = useState<"points" | "streaks">("points");
  const [asyncDuels, setAsyncDuels] = useState<DuelView[]>([]);
  const [loading, setLoading] = useState(false);

  const [handleDraft, setHandleDraft] = useState<string | null>(null);
  const [countryDraft, setCountryDraft] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleInput = handleDraft ?? player?.handle ?? "";
  const countryInput = countryDraft ?? player?.countryCode ?? "US";

  useEffect(() => {
    if (!openSheet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenSheet(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openSheet, setOpenSheet]);

  useEffect(() => {
    if (!openSheet || openSheet === "settings") return;

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        if (openSheet === "passport") {
          const r = await fetch("/api/passport", { cache: "no-store" });
          const d = (await r.json()) as { passport?: PassportData };
          if (!cancelled && d.passport) setPassport(d.passport);
        } else if (openSheet === "leaderboard") {
          const r = await fetch("/api/leaderboard", { cache: "no-store" });
          const d = (await r.json()) as {
            topPlayers?: LeaderboardEntry[];
            hotStreaks?: LeaderboardEntry[];
          };
          if (!cancelled) {
            setLeaderboard({
              topPlayers: d.topPlayers ?? [],
              hotStreaks: d.hotStreaks ?? [],
            });
          }
        } else if (openSheet === "active") {
          const r = await fetch("/api/duels/async", { cache: "no-store" });
          const d = (await r.json()) as { duels?: DuelView[] };
          if (!cancelled) setAsyncDuels(d.duels ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    return () => {
      cancelled = true;
    };
  }, [openSheet]);

  if (!openSheet) return null;

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/session", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: handleInput, countryCode: countryInput }),
    });
    if (res.ok) {
      const data = (await res.json()) as { player?: typeof player };
      if (data.player) {
        setPlayer(data.player);
        setHandleDraft(null);
        setCountryDraft(null);
      }
      setSavedNotice(true);
      void refreshSession();
      setTimeout(() => setSavedNotice(false), 1800);
    }
  };

  const titleMap: Record<Exclude<typeof openSheet, null>, string> = {
    passport: "World Vault",
    leaderboard: "Global Leaderboard",
    active: "Active 1h & 1d Contests",
    settings: "Profile & Settings",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(17,17,16,0.52)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      onClick={() => setOpenSheet(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titleMap[openSheet]}
        className="animate-sheet flex max-h-[85dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-[20px] border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] shadow-2xl sm:rounded-[16px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <h2 className="text-[1.08rem] font-bold tracking-[-0.02em]">
            {titleMap[openSheet]}
          </h2>
          <button
            type="button"
            onClick={() => setOpenSheet(null)}
            className="icon-circle !h-8 !w-8"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4">
          {openSheet === "passport" && (
            <div className="space-y-4">
              {loading && !passport ? (
                <p className="py-8 text-center text-sm text-[var(--muted)]">
                  Opening World Vault...
                </p>
              ) : passport ? (
                <>
                  {/* Vault summary banner */}
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">
                          {countryCodeToFlag(passport.player.countryCode)}
                        </span>
                        <div>
                          <div className="font-bold leading-tight">
                            {passport.player.handle}
                          </div>
                          <div className="text-xs text-[var(--muted)]">
                            {passport.stamps.length} of {passport.totalCountries} country flags collected
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="tabular font-mono-ticker text-xl font-black">
                          {passport.player.points >= 0
                            ? `+${passport.player.points}`
                            : passport.player.points}{" "}
                          <span className="text-xs font-semibold text-[var(--muted)]">pts</span>
                        </div>
                        <div className="tabular font-mono-ticker text-xs font-semibold text-[var(--muted)]">
                          Elo {passport.player.elo}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                      <StatBox label="Regions" value={String(passport.continentsUnlocked)} />
                      <StatBox label="Duels" value={String(passport.totalDuels)} />
                      <StatBox label="Streak" value={`🔥 ${passport.player.currentStreak}`} />
                      <StatBox label="Best" value={String(passport.player.bestStreak)} />
                    </div>
                  </div>

                  {/* Tabs */}
                  <div className="flex gap-1.5">
                    {(
                      [
                        ["flags", `Flags (${passport.stamps.length})`],
                        ["stats", "Stats"],
                        [
                          "achievements",
                          `Achievements (${passport.achievements.length}/${ACHIEVEMENTS.length})`,
                        ],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPassportTab(id)}
                        className={`pill-control !h-8 !px-3 !text-xs ${
                          passportTab === id ? "pill-control-active" : ""
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {passportTab === "flags" && (
                    <div>
                      {passport.stamps.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
                          Beat a rival from another country to unlock their flag in your World Vault!
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {passport.stamps.map((stamp) => {
                            const info = getCountryInfo(stamp.countryCode);
                            return (
                              <div
                                key={stamp.countryCode}
                                className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2"
                              >
                                <span className="text-xl">{info.flag}</span>
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold">
                                    {info.name}
                                  </div>
                                  <div className="tabular text-[11px] text-[var(--muted)]">
                                    {stamp.winsAgainst} win{stamp.winsAgainst > 1 ? "s" : ""}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {passportTab === "stats" && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <StatRow label="Wins" value={String(passport.player.wins)} />
                      <StatRow label="Losses" value={String(passport.player.losses)} />
                      <StatRow label="Draws" value={String(passport.player.draws)} />
                      <StatRow label="Win Rate" value={`${passport.winRate}%`} />
                      <StatRow
                        label="Last Ticker"
                        value={
                          passport.player.favoriteSymbol
                            ? `$${passport.player.favoriteSymbol}`
                            : "—"
                        }
                      />
                      <StatRow label="Elo Rating" value={String(passport.player.elo)} />
                    </div>
                  )}

                  {passportTab === "achievements" && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {ACHIEVEMENTS.map((ach) => {
                        const unlocked = passport.achievements.some(
                          (a) => a.code === ach.code
                        );
                        return (
                          <div
                            key={ach.code}
                            className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 ${
                              unlocked
                                ? "border-[var(--accent-edge)] bg-[rgba(var(--accent-rgb),0.14)]"
                                : "border-[var(--line)] opacity-55"
                            }`}
                          >
                            <span className="text-lg">{ach.icon}</span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold">{ach.title}</div>
                              <div className="text-[11px] text-[var(--muted)]">
                                {ach.description}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}

          {openSheet === "leaderboard" && (
            <div className="space-y-3">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setLbTab("points")}
                  className={`pill-control !h-8 !px-3.5 !text-xs ${
                    lbTab === "points" ? "pill-control-active" : ""
                  }`}
                >
                  Top Points
                </button>
                <button
                  type="button"
                  onClick={() => setLbTab("streaks")}
                  className={`pill-control !h-8 !px-3.5 !text-xs ${
                    lbTab === "streaks" ? "pill-control-active" : ""
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" /> Hot Streaks
                </button>
              </div>

              {loading && !leaderboard ? (
                <p className="py-8 text-center text-sm text-[var(--muted)]">
                  Loading global ranks...
                </p>
              ) : (
                <div className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--bg)]">
                  {(lbTab === "points"
                    ? leaderboard?.topPlayers ?? []
                    : leaderboard?.hotStreaks ?? []
                  ).map((row) => {
                    const isMe = player?.id === row.id;
                    return (
                      <div
                        key={row.id}
                        className={`flex items-center justify-between px-3.5 py-2.5 text-sm ${
                          isMe ? "bg-[rgba(var(--accent-rgb),0.18)]" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="tabular w-6 text-xs font-bold text-[var(--muted)]">
                            #{row.rank}
                          </span>
                          <span className="text-base">
                            {countryCodeToFlag(row.countryCode)}
                          </span>
                          <div>
                            <div className="font-bold leading-tight">
                              {row.handle}
                              {isMe && (
                                <span className="ml-1.5 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-ink)]">
                                  YOU
                                </span>
                              )}
                            </div>
                            <div className="tabular text-[11px] text-[var(--muted)]">
                              {row.wins}W–{row.losses}L · Elo {row.elo}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="tabular font-bold">
                            {row.points >= 0 ? `+${row.points}` : row.points} pts
                          </div>
                          {row.currentStreak >= 2 && (
                            <div className="tabular text-[11px] font-semibold text-[var(--up)]">
                              🔥 {row.currentStreak} streak
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {openSheet === "active" && (
            <div className="space-y-3">
              {loading ? (
                <p className="py-8 text-center text-sm text-[var(--muted)]">
                  Checking active contests...
                </p>
              ) : asyncDuels.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
                  No 1h or 1d contests running yet. Select <strong>1h</strong> or{" "}
                  <strong>1d</strong> on the home screen to start a background duel while you play 30s Blitz!
                </div>
              ) : (
                asyncDuels.map((d) => {
                  const myRet = d.myPick.returnPct ?? 0;
                  const oppRet = d.opponentPick.returnPct ?? 0;
                  const leading = myRet >= oppRet;
                  return (
                    <Link
                      key={d.id}
                      href={`/duel/${d.id}`}
                      onClick={() => setOpenSheet(null)}
                      className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-3 text-sm text-[var(--ink)] no-underline transition hover:border-[var(--field-line)]"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                          <span>{d.timeframe} Contest</span>
                          <span>·</span>
                          <span>{d.status === "settled" ? "Settled" : "Live"}</span>
                        </div>
                        <div className="font-mono-ticker font-bold">
                          ${d.myPick.symbol} {d.myPick.direction === "up" ? "▲" : "▼"}{" "}
                          <span
                            className="tabular"
                            style={{ color: myRet >= 0 ? "var(--up)" : "var(--down)" }}
                          >
                            {formatReturnPct(myRet)}
                          </span>
                          <span className="mx-1.5 text-[var(--muted)]">vs</span>
                          {countryCodeToFlag(d.opponent?.countryCode)} $
                          {d.opponentPick.symbol}{" "}
                          {d.opponentPick.direction === "up" ? "▲" : "▼"}{" "}
                          <span
                            className="tabular"
                            style={{ color: oppRet >= 0 ? "var(--up)" : "var(--down)" }}
                          >
                            {formatReturnPct(oppRet)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={{
                            background: leading ? "var(--up-bg)" : "var(--down-bg)",
                            color: leading ? "var(--up)" : "var(--down)",
                          }}
                        >
                          {d.status === "settled"
                            ? d.winnerRole === "me"
                              ? "WON"
                              : d.winnerRole === "draw"
                                ? "DRAW"
                                : "LOST"
                            : leading
                              ? "AHEAD"
                              : "BEHIND"}
                        </span>
                        <ArrowRight className="h-4 w-4 text-[var(--muted)]" />
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          )}

          {openSheet === "settings" && (
            <form onSubmit={saveSettings} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Display Handle
                </label>
                <input
                  type="text"
                  value={handleInput}
                  onChange={(e) => setHandleDraft(e.target.value)}
                  maxLength={18}
                  placeholder="SwiftBull42"
                  className="w-full rounded-xl border border-[var(--field-line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--accent-edge)]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Country Flag
                </label>
                <select
                  value={countryInput}
                  onChange={(e) => setCountryDraft(e.target.value)}
                  className="w-full rounded-xl border border-[var(--field-line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--accent-edge)]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5 text-sm font-semibold">
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[var(--muted)]" />
                  )}
                  <span>Sound effects</span>
                </div>
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`pill-control !h-8 !px-3 !text-xs ${
                    soundEnabled ? "pill-control-active" : ""
                  }`}
                >
                  {soundEnabled ? "On" : "Muted"}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5 text-sm font-semibold">
                  {theme === "dark" ? (
                    <Moon className="h-4 w-4" />
                  ) : (
                    <Sun className="h-4 w-4" />
                  )}
                  <span>Appearance</span>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="pill-control !h-8 !px-3 !text-xs"
                >
                  {theme === "dark" ? "Dark" : "Light"}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[var(--muted)]">
                  No account required — saved to this browser.
                </span>
                <button type="submit" className="btn-coral btn-coral-sm">
                  {savedNotice ? (
                    <>
                      <Check className="h-4 w-4" /> Saved
                    </>
                  ) : (
                    "Save Profile"
                  )}
                </button>
              </div>

              <VaultTransferPanel onRestored={async () => {
                await refreshSession();
                setSavedNotice(true);
                setTimeout(() => setSavedNotice(false), 1800);
              }} />
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function VaultTransferPanel({ onRestored }: { onRestored: () => Promise<void> }) {
  const [copiedKey, setCopiedKey] = useState(false);
  const [restoreInput, setRestoreInput] = useState("");
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);

  const copyBackupKey = async () => {
    const res = await fetch("/api/vault/transfer", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { backupKey?: string };
    if (data.backupKey) {
      await navigator.clipboard.writeText(data.backupKey).catch(() => {});
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2200);
    }
  };

  const restoreKey = async () => {
    if (!restoreInput.trim()) return;
    setRestoreStatus(null);
    const res = await fetch("/api/vault/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ backupKey: restoreInput.trim() }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setRestoreStatus(data.error || "Unable to restore key.");
      return;
    }
    setRestoreInput("");
    setRestoreStatus("Vault restored!");
    await onRestored();
  };

  return (
    <div className="mt-4 space-y-2.5 border-t border-[var(--line)] pt-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Save / Transfer World Vault
          </div>
          <div className="text-[11px] text-[var(--muted)]">
            Move your points, flags &amp; streaks to another phone or browser.
          </div>
        </div>
        <button
          type="button"
          onClick={copyBackupKey}
          className="pill-control !h-8 !px-3 !text-xs shrink-0"
        >
          {copiedKey ? "Copied Key ✓" : "Copy Backup Key"}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={restoreInput}
          onChange={(e) => setRestoreInput(e.target.value)}
          placeholder="Paste a Vault Backup Key to restore..."
          className="h-9 flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--accent-edge)]"
        />
        <button
          type="button"
          onClick={restoreKey}
          className="pill-control !h-9 !px-3 !text-xs"
        >
          Restore
        </button>
      </div>
      {restoreStatus && (
        <div className="text-xs font-semibold text-[var(--up)]">{restoreStatus}</div>
      )}
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-2 py-2">
      <div className="tabular text-sm font-extrabold">{value}</div>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
        {label}
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm">
      <span className="text-[var(--muted)]">{label}</span>
      <span className="tabular font-bold">{value}</span>
    </div>
  );
}
