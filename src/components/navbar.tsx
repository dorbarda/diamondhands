"use client";

import Link from "next/link";
import { Clock, Moon, Settings, Sun, Trophy, BookOpen } from "lucide-react";
import { Logo } from "@/components/logo";
import { useApp } from "@/components/app-provider";
import { ModalSheets } from "@/components/sheets/modal-sheets";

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
      <header className="relative z-20 w-full">
        <div className="mx-auto flex max-w-[760px] items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          {/* Left: Brand + Live Online Dot */}
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 text-[var(--ink)] no-underline sm:gap-2.5"
          >
            <Logo size={30} />
            <div className="flex min-w-0 flex-col leading-tight sm:flex-row sm:items-center sm:gap-2.5">
              <span className="truncate text-[0.94rem] font-bold tracking-[-0.015em] sm:text-[0.98rem]">
                TwoTickers
              </span>
              <span className="tabular inline-flex items-center gap-1 text-[0.72rem] font-semibold text-[var(--muted)] sm:gap-1.5 sm:text-[0.8rem]">
                <span
                  className="inline-block h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px] border-[var(--accent-edge)] bg-[var(--accent)] sm:h-[7px] sm:w-[7px]"
                  aria-hidden="true"
                />
                {onlineCount.toLocaleString()} online
              </span>
            </div>
          </Link>

          {/* Right: Passport pill + 4 circular controls */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              id="nav-passport-btn"
              onClick={() => setOpenSheet("passport")}
              className="pill-control !h-9 !gap-1.5 !px-2.5 sm:!h-10 sm:!gap-2 sm:!px-3.5"
              title="Trader Passport"
            >
              <BookOpen className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">Passport</span>
              {player && (
                <span className="tabular rounded-full bg-[rgba(var(--ink-rgb),0.08)] px-1.5 py-0.5 text-[0.72rem] font-bold">
                  {player.points >= 0 ? `+${player.points}` : player.points}
                </span>
              )}
            </button>

            <button
              type="button"
              id="nav-leaderboard-btn"
              onClick={() => setOpenSheet("leaderboard")}
              className="icon-circle !h-9 !w-9 sm:!h-10 sm:!w-10"
              aria-label="Global Leaderboard"
              title="Leaderboard"
            >
              <Trophy className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
            </button>

            <button
              type="button"
              id="nav-active-duels-btn"
              onClick={() => setOpenSheet("active")}
              className="icon-circle !h-9 !w-9 sm:!h-10 sm:!w-10"
              aria-label="Active 1h and 1d Duels"
              title="Active 1h / 1d Duels"
            >
              <Clock className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
              {activeAsyncCount > 0 && (
                <span className="tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--accent-edge)] bg-[var(--accent)] px-1 text-[0.65rem] font-bold text-[var(--accent-ink)]">
                  {activeAsyncCount}
                </span>
              )}
            </button>

            <button
              type="button"
              id="nav-theme-btn"
              onClick={toggleTheme}
              className="icon-circle !h-9 !w-9 sm:!h-10 sm:!w-10"
              aria-label="Toggle dark mode"
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? (
                <Sun className="h-[17px] w-[17px] transition-transform duration-300 sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
              ) : (
                <Moon className="h-[17px] w-[17px] transition-transform duration-300 sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
              )}
            </button>

            <button
              type="button"
              id="nav-settings-btn"
              onClick={() => setOpenSheet("settings")}
              className="icon-circle !h-9 !w-9 sm:!h-10 sm:!w-10"
              aria-label="Profile & Settings"
              title="Settings"
            >
              <Settings className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>
      <ModalSheets />
    </>
  );
}
