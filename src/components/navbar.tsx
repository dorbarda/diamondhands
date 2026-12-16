"use client";

import Link from "next/link";
import { Clock, Gem, Moon, Settings, Sun, Trophy } from "lucide-react";
import { Logo } from "@/components/logo";
import { useApp } from "@/components/app-provider";
import { ModalSheets } from "@/components/sheets/modal-sheets";
import { countryCodeToFlag } from "@/lib/countries";

export function Navbar() {
  const {
    player,
    onlineCount,
    activeAsyncCount,
    theme,
    toggleTheme,
    setOpenSheet,
  } = useApp();

  return (
    <>
      <header className="relative z-20 w-full border-b border-[rgba(var(--ink-rgb),0.07)] bg-[rgba(var(--bg-rgb),0.78)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[920px] items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Left: Brand + Live Floor Indicator */}
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 text-[var(--ink)] no-underline sm:gap-2.5"
          >
            <Logo size={30} />
            <div className="flex min-w-0 flex-col leading-tight sm:flex-row sm:items-center sm:gap-2.5">
              <span className="truncate text-[0.96rem] font-bold tracking-[-0.025em] sm:text-[1.02rem]">
                DiamondHands
              </span>
              <span className="tabular font-mono-ticker inline-flex items-center gap-1.5 text-[0.7rem] font-semibold text-[var(--muted)] sm:text-[0.76rem]">
                <span
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--up)]"
                  aria-hidden="true"
                />
                {onlineCount.toLocaleString()} live
              </span>
            </div>
          </Link>

          {/* Right: Vault button with detected country flag + 4 architectural icon buttons */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              id="nav-vault-btn"
              onClick={() => setOpenSheet("passport")}
              className="pill-control !h-9 !gap-1.5 !px-2.5 sm:!h-[38px] sm:!gap-2 sm:!px-3.5"
              title={
                player
                  ? `${player.handle} (${player.countryCode}) — World Vault`
                  : "World Vault"
              }
            >
              {player ? (
                <span className="text-[0.95rem] leading-none" aria-hidden="true">
                  {countryCodeToFlag(player.countryCode)}
                </span>
              ) : (
                <Gem className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={2.2} />
              )}
              <span className="hidden sm:inline">Vault</span>
              {player && (
                <span className="tabular font-mono-ticker rounded-md bg-[rgba(var(--ink-rgb),0.07)] px-1.5 py-0.5 text-[0.72rem] font-bold">
                  {player.points >= 0 ? `+${player.points}` : player.points}
                </span>
              )}
            </button>

            <button
              type="button"
              id="nav-leaderboard-btn"
              onClick={() => setOpenSheet("leaderboard")}
              className="icon-circle !h-9 !w-9 sm:!h-[38px] sm:!w-[38px]"
              aria-label="Global Leaderboard"
              title="Leaderboard"
            >
              <Trophy className="h-[17px] w-[17px]" strokeWidth={2} />
            </button>

            <button
              type="button"
              id="nav-active-duels-btn"
              onClick={() => setOpenSheet("active")}
              className="icon-circle !h-9 !w-9 sm:!h-[38px] sm:!w-[38px]"
              aria-label="Active 1h and 1d Duels"
              title="Active 1h / 1d Duels"
            >
              <Clock className="h-[17px] w-[17px]" strokeWidth={2} />
              {activeAsyncCount > 0 && (
                <span className="tabular font-mono-ticker absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-md border border-[var(--accent-edge)] bg-[var(--accent)] px-1 text-[0.65rem] font-bold text-[var(--accent-ink)]">
                  {activeAsyncCount}
                </span>
              )}
            </button>

            <button
              type="button"
              id="nav-theme-btn"
              onClick={toggleTheme}
              className="icon-circle !h-9 !w-9 sm:!h-[38px] sm:!w-[38px]"
              aria-label="Toggle dark mode"
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? (
                <Sun className="h-[17px] w-[17px] transition-transform duration-300" strokeWidth={2} />
              ) : (
                <Moon className="h-[17px] w-[17px] transition-transform duration-300" strokeWidth={2} />
              )}
            </button>

            <button
              type="button"
              id="nav-settings-btn"
              onClick={() => setOpenSheet("settings")}
              className="icon-circle !h-9 !w-9 sm:!h-[38px] sm:!w-[38px]"
              aria-label="Profile & Settings"
              title="Settings"
            >
              <Settings className="h-[17px] w-[17px]" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>
      <ModalSheets />
    </>
  );
}
