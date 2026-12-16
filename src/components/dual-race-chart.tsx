"use client";

import React, { useEffect, useRef } from "react";
import { formatReturnPct } from "@/lib/scoring";

export interface RacePoint {
  t: number; // progress 0..1
  myRet: number;
  oppRet: number;
}

interface DualRaceChartProps {
  points: RacePoint[];
  myLabel: string;
  oppLabel: string;
  timeframeCaption?: string;
  theme: "light" | "dark";
}

export function DualRaceChart({
  points,
  myLabel,
  oppLabel,
  timeframeCaption = "live duel tape",
  theme,
}: DualRaceChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, rect.width);
    const height = Math.max(190, rect.height);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const isDark = theme === "dark";
    const zeroLine = isDark ? "rgba(245,244,239,0.22)" : "rgba(21,21,19,0.18)";
    const textMuted = isDark ? "#9c988e" : "#68655e";
    const myColor = isDark ? "#34d399" : "#0f8a52";
    const oppColor = isDark ? "#f87171" : "#d6362c";

    ctx.clearRect(0, 0, width, height);

    const padLeft = 14;
    const padRight = 72;
    const padTop = 26;
    const padBottom = 26;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const safePoints =
      points.length > 0 ? points : [{ t: 0, myRet: 0, oppRet: 0 }];

    let maxAbs = 0.08;
    for (const pt of safePoints) {
      maxAbs = Math.max(maxAbs, Math.abs(pt.myRet), Math.abs(pt.oppRet));
    }
    const yBound = maxAbs * 1.28;

    const toX = (t: number) => padLeft + Math.max(0, Math.min(1, t)) * plotW;
    const toY = (val: number) =>
      padTop + plotH * 0.5 - (val / yBound) * (plotH * 0.45);

    const yZero = toY(0);

    // Minimal dotted 0.00% reference hairline (TradingView clean aesthetic)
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

    // Rich vertical gradient area fill under player's curve (exact Image 1 style)
    if (safePoints.length > 1) {
      const grad = ctx.createLinearGradient(0, padTop, 0, height - padBottom);
      grad.addColorStop(
        0,
        isDark ? "rgba(52,211,153,0.26)" : "rgba(15,138,82,0.22)"
      );
      grad.addColorStop(
        1,
        isDark ? "rgba(52,211,153,0.0)" : "rgba(15,138,82,0.0)"
      );

      ctx.beginPath();
      ctx.moveTo(toX(safePoints[0].t), height - padBottom);
      for (const pt of safePoints) {
        ctx.lineTo(toX(pt.t), toY(pt.myRet));
      }
      ctx.lineTo(toX(safePoints[safePoints.length - 1].t), height - padBottom);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle area wash under rival curve
      const oppGrad = ctx.createLinearGradient(0, padTop, 0, height - padBottom);
      oppGrad.addColorStop(
        0,
        isDark ? "rgba(248,113,113,0.14)" : "rgba(214,54,44,0.11)"
      );
      oppGrad.addColorStop(
        1,
        isDark ? "rgba(248,113,113,0.0)" : "rgba(214,54,44,0.0)"
      );

      ctx.beginPath();
      ctx.moveTo(toX(safePoints[0].t), height - padBottom);
      for (const pt of safePoints) {
        ctx.lineTo(toX(pt.t), toY(pt.oppRet));
      }
      ctx.lineTo(toX(safePoints[safePoints.length - 1].t), height - padBottom);
      ctx.closePath();
      ctx.fillStyle = oppGrad;
      ctx.fill();
    }

    const drawCurve = (
      getter: (pt: RacePoint) => number,
      color: string,
      lineWidth: number
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      safePoints.forEach((pt, idx) => {
        const x = toX(pt.t);
        const y = toY(getter(pt));
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    };

    drawCurve((p) => p.oppRet, oppColor, 2.0);
    drawCurve((p) => p.myRet, myColor, 2.5);

    const last = safePoints[safePoints.length - 1];
    const lastX = toX(last.t);
    const myY = toY(last.myRet);
    const oppY = toY(last.oppRet);

    // Solid glowing endpoint dots (Image 1 tip style)
    const drawTipDot = (x: number, y: number, color: string) => {
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isDark ? "#1b1a18" : "#ffffff";
      ctx.stroke();
    };

    drawTipDot(lastX, oppY, oppColor);
    drawTipDot(lastX, myY, myColor);

    let myTagY = myY;
    let oppTagY = oppY;
    if (Math.abs(myTagY - oppTagY) < 18) {
      if (last.myRet >= last.oppRet) {
        myTagY = Math.max(padTop + 8, myY - 9);
        oppTagY = Math.min(height - padBottom - 4, oppY + 10);
      } else {
        oppTagY = Math.max(padTop + 8, oppY - 9);
        myTagY = Math.min(height - padBottom - 4, myY + 10);
      }
    }

    ctx.font = "600 11.5px Inter, -apple-system, sans-serif";
    ctx.fillStyle = myColor;
    ctx.fillText(formatReturnPct(last.myRet), padLeft + plotW + 8, myTagY + 4);
    ctx.fillStyle = oppColor;
    ctx.fillText(formatReturnPct(last.oppRet), padLeft + plotW + 8, oppTagY + 4);

    // Clean top legend with circular dots
    ctx.font = "600 11.5px Inter, -apple-system, sans-serif";
    ctx.fillStyle = myColor;
    ctx.fillText(`● ${myLabel}`, padLeft, 15);
    const myW = ctx.measureText(`● ${myLabel}`).width;
    ctx.fillStyle = oppColor;
    ctx.fillText(`● ${oppLabel}`, padLeft + myW + 16, 15);

    // Centered muted timeframe caption at bottom (exact Image 1 "1 month" cue)
    ctx.fillStyle = textMuted;
    ctx.font = "500 11px Inter, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(timeframeCaption, padLeft + plotW * 0.5, height - 6);
    ctx.textAlign = "left";
  }, [points, myLabel, oppLabel, timeframeCaption, theme]);

  return (
    <div className="tv-card relative h-[225px] w-full overflow-hidden p-2.5 sm:h-[260px]">
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        aria-label="Live dual ticker area chart"
      />
    </div>
  );
}
