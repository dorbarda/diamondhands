"use client";

import React, { useEffect, useRef } from "react";
import { formatReturnPct } from "@/lib/scoring";
import type { ArenaRoomParticipant } from "@/lib/types";

export interface PartyRacePoint {
  t: number; // progress 0..1
  values: Record<string, number>; // playerId -> returnPct
}

export const PARTY_SELF_COLOR = "#ff5a2f";
const PARTY_RIVAL_COLORS_LIGHT = ["#0f8a52", "#2563eb", "#9333ea", "#d97706", "#0891b2"];
const PARTY_RIVAL_COLORS_DARK = ["#34d399", "#60a5fa", "#c084fc", "#fbbf24", "#22d3ee"];

/**
 * Deterministic color assignment so the player's own curve is always signature Coral
 * and each rival gets a distinct high-contrast line color shared between chart & standings.
 */
export function buildPartyColorMap(
  participants: ArenaRoomParticipant[],
  myPlayerId: string | null | undefined,
  theme: "light" | "dark"
): Record<string, string> {
  const palette = theme === "dark" ? PARTY_RIVAL_COLORS_DARK : PARTY_RIVAL_COLORS_LIGHT;
  const map: Record<string, string> = {};
  // Sort by playerId for stable color assignment even as ranks change live!
  const stableOrder = [...participants].sort((a, b) =>
    a.playerId.localeCompare(b.playerId)
  );
  let rivalIdx = 0;
  for (const p of stableOrder) {
    if (myPlayerId && p.playerId === myPlayerId) {
      map[p.playerId] = PARTY_SELF_COLOR;
    } else {
      map[p.playerId] = palette[rivalIdx % palette.length];
      rivalIdx += 1;
    }
  }
  return map;
}

interface PartyRaceChartProps {
  points: PartyRacePoint[];
  participants: ArenaRoomParticipant[];
  myPlayerId?: string | null;
  colorMap: Record<string, string>;
  timeframeCaption?: string;
  theme: "light" | "dark";
}

export function PartyRaceChart({
  points,
  participants,
  myPlayerId,
  colorMap,
  timeframeCaption = "live 5-player party tape",
  theme,
}: PartyRaceChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, rect.width);
    const height = Math.max(210, rect.height);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const isDark = theme === "dark";
    const zeroLine = isDark ? "rgba(245,244,239,0.22)" : "rgba(21,21,19,0.18)";
    const textMuted = isDark ? "#9c988e" : "#68655e";

    ctx.clearRect(0, 0, width, height);

    const padLeft = 14;
    const padRight = 108;
    const padTop = 18;
    const padBottom = 26;
    const plotW = Math.max(120, width - padLeft - padRight);
    const plotH = Math.max(100, height - padTop - padBottom);

    const activePlayers = participants.filter((p) => Boolean(p.symbol));
    const safePoints: PartyRacePoint[] =
      points.length > 0
        ? points
        : [
            {
              t: 0,
              values: Object.fromEntries(activePlayers.map((p) => [p.playerId, 0])),
            },
            {
              t: 1,
              values: Object.fromEntries(
                activePlayers.map((p) => [p.playerId, p.returnPct ?? 0])
              ),
            },
          ];

    let maxAbs = 0.08;
    for (const pt of safePoints) {
      for (const val of Object.values(pt.values)) {
        if (Number.isFinite(val)) {
          maxAbs = Math.max(maxAbs, Math.abs(val));
        }
      }
    }
    const yBound = maxAbs * 1.25;

    const toX = (t: number) => padLeft + Math.max(0, Math.min(1, t)) * plotW;
    const toY = (val: number) =>
      padTop + plotH * 0.5 - (val / yBound) * (plotH * 0.45);

    const yZero = toY(0);

    // Dotted 0.00% baseline
    ctx.save();
    ctx.strokeStyle = zeroLine;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft, yZero);
    ctx.lineTo(padLeft + plotW, yZero);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = textMuted;
    ctx.font = "500 10.5px Inter, -apple-system, sans-serif";
    ctx.fillText("0.00%", padLeft + 2, yZero - 6);

    // Soft area gradient under the current player's curve so you can always spot yourself instantly
    if (myPlayerId && safePoints.length > 1) {
      const grad = ctx.createLinearGradient(0, padTop, 0, height - padBottom);
      grad.addColorStop(0, isDark ? "rgba(255,90,47,0.22)" : "rgba(255,90,47,0.16)");
      grad.addColorStop(1, "rgba(255,90,47,0.0)");

      ctx.beginPath();
      ctx.moveTo(toX(safePoints[0].t), height - padBottom);
      for (const pt of safePoints) {
        ctx.lineTo(toX(pt.t), toY(pt.values[myPlayerId] ?? 0));
      }
      ctx.lineTo(toX(safePoints[safePoints.length - 1].t), height - padBottom);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Draw rivals first, then draw current player on top so your line is never hidden
    const drawOrder = [...activePlayers].sort((a, b) => {
      if (a.playerId === myPlayerId) return 1;
      if (b.playerId === myPlayerId) return -1;
      return 0;
    });

    const lastPt = safePoints[safePoints.length - 1];
    const lastX = toX(lastPt.t);

    for (const p of drawOrder) {
      const color = colorMap[p.playerId] ?? PARTY_SELF_COLOR;
      const isMe = p.playerId === myPlayerId;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = isMe ? 3.0 : 2.0;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      safePoints.forEach((pt, idx) => {
        const x = toX(pt.t);
        const y = toY(pt.values[p.playerId] ?? 0);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();

      // Solid endpoint dot
      const endY = toY(lastPt.values[p.playerId] ?? p.returnPct ?? 0);
      ctx.beginPath();
      ctx.arc(lastX, endY, isMe ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = isDark ? "#1b1a18" : "#ffffff";
      ctx.stroke();
    }

    // Collision-avoiding right-edge labels (sorted top-to-bottom by y position)
    const labels = activePlayers
      .map((p) => {
        const val = lastPt.values[p.playerId] ?? p.returnPct ?? 0;
        return {
          id: p.playerId,
          symbol: p.symbol ?? "",
          val,
          y: toY(val),
          color: colorMap[p.playerId] ?? PARTY_SELF_COLOR,
          isMe: p.playerId === myPlayerId,
        };
      })
      .sort((a, b) => a.y - b.y);

    const minGap = 15;
    for (let i = 1; i < labels.length; i++) {
      if (labels[i].y - labels[i - 1].y < minGap) {
        labels[i].y = labels[i - 1].y + minGap;
      }
    }
    // Pull back upward if bottom label overflows plot area
    const maxY = height - padBottom - 4;
    if (labels.length > 0 && labels[labels.length - 1].y > maxY) {
      labels[labels.length - 1].y = maxY;
      for (let i = labels.length - 2; i >= 0; i--) {
        if (labels[i + 1].y - labels[i].y < minGap) {
          labels[i].y = Math.max(padTop + 6, labels[i + 1].y - minGap);
        }
      }
    }

    for (const lbl of labels) {
      ctx.font = lbl.isMe
        ? "700 11px Inter, -apple-system, sans-serif"
        : "600 10.5px Inter, -apple-system, sans-serif";
      ctx.fillStyle = lbl.color;
      const text = `${lbl.symbol} ${formatReturnPct(lbl.val)}`;
      ctx.fillText(text, padLeft + plotW + 8, lbl.y + 3.5);
    }

    // Centered muted caption at bottom
    ctx.fillStyle = textMuted;
    ctx.font = "500 11px Inter, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(timeframeCaption, padLeft + plotW * 0.5, height - 6);
    ctx.textAlign = "left";
  }, [points, participants, myPlayerId, colorMap, timeframeCaption, theme]);

  return (
    <section
      id="party-race-chart"
      aria-label="Live party multi-ticker line chart"
      className="tv-card flex flex-col gap-2 p-3 sm:p-4"
    >
      {/* Legend pills matching each player's curve color */}
      <div className="flex flex-wrap items-center gap-1.5">
        {participants
          .filter((p) => Boolean(p.symbol))
          .map((p) => {
            const color = colorMap[p.playerId] ?? PARTY_SELF_COLOR;
            const isMe = p.playerId === myPlayerId;
            return (
              <span
                key={p.playerId}
                className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  borderColor: isMe ? color : "var(--line)",
                  background: isMe ? "rgba(var(--accent-rgb), 0.1)" : "var(--bg)",
                  color: "var(--ink)",
                }}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: color }}
                />
                <span>{isMe ? "YOU" : p.handle}</span>
                <span className="font-mono-ticker text-[10px] text-[var(--muted)]">
                  {p.symbol} {p.direction === "down" ? "▼" : "▲"}
                </span>
              </span>
            );
          })}
      </div>

      <div className="relative h-[220px] w-full overflow-hidden sm:h-[255px]">
        <canvas
          ref={canvasRef}
          className="h-full w-full"
          aria-label="Live multi-player ticker performance line chart"
        />
      </div>
    </section>
  );
}
