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
  theme: "light" | "dark";
}

export function DualRaceChart({
  points,
  myLabel,
  oppLabel,
  theme,
}: DualRaceChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, rect.width);
    const height = Math.max(180, rect.height);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const isDark = theme === "dark";
    const bgLine = isDark ? "rgba(243,234,219,0.12)" : "rgba(59,43,33,0.12)";
    const zeroLine = isDark ? "rgba(243,234,219,0.28)" : "rgba(59,43,33,0.28)";
    const textMuted = isDark ? "#a69684" : "#7a6958";
    const myColor = isDark ? "#45c486" : "#1e7a4c";
    const oppColor = isDark ? "#ef6b5e" : "#b83227";
    const myFill = isDark ? "rgba(69,196,134,0.14)" : "rgba(30,122,76,0.11)";

    ctx.clearRect(0, 0, width, height);

    const padLeft = 14;
    const padRight = 76;
    const padTop = 24;
    const padBottom = 22;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const safePoints =
      points.length > 0 ? points : [{ t: 0, myRet: 0, oppRet: 0 }];

    // Dynamic symmetric Y-axis around 0.00%
    let maxAbs = 0.08;
    for (const pt of safePoints) {
      maxAbs = Math.max(maxAbs, Math.abs(pt.myRet), Math.abs(pt.oppRet));
    }
    const yBound = maxAbs * 1.28;

    const toX = (t: number) => padLeft + Math.max(0, Math.min(1, t)) * plotW;
    const toY = (val: number) =>
      padTop + plotH * 0.5 - (val / yBound) * (plotH * 0.46);

    // Subtle horizontal guide lines (+bound, 0, -bound)
    ctx.strokeStyle = bgLine;
    ctx.lineWidth = 1;
    for (const frac of [0.2, 0.8]) {
      const y = padTop + plotH * frac;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
    }

    // 0.00% baseline
    const yZero = toY(0);
    ctx.save();
    ctx.strokeStyle = zeroLine;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft, yZero);
    ctx.lineTo(padLeft + plotW, yZero);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = textMuted;
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("0.00%", padLeft + 2, yZero - 5);

    // Draw subtle area under my curve relative to zero
    if (safePoints.length > 1) {
      ctx.beginPath();
      ctx.moveTo(toX(safePoints[0].t), yZero);
      for (const pt of safePoints) {
        ctx.lineTo(toX(pt.t), toY(pt.myRet));
      }
      ctx.lineTo(toX(safePoints[safePoints.length - 1].t), yZero);
      ctx.closePath();
      ctx.fillStyle = myFill;
      ctx.fill();
    }

    // Helper to draw smooth line
    const drawCurve = (
      getter: (pt: RacePoint) => number,
      color: string,
      lineWidth: number,
      dashed = false
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (dashed) ctx.setLineDash([6, 4]);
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

    // Draw opponent curve first, then player curve on top
    drawCurve((p) => p.oppRet, oppColor, 2.5, false);
    drawCurve((p) => p.myRet, myColor, 3.2, false);

    // End dots & live right-margin tags
    const last = safePoints[safePoints.length - 1];
    const lastX = toX(last.t);
    const myY = toY(last.myRet);
    const oppY = toY(last.oppRet);

    const drawDot = (x: number, y: number, color: string) => {
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? "#211b16" : "#fffdf7";
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = color;
      ctx.stroke();
    };

    drawDot(lastX, oppY, oppColor);
    drawDot(lastX, myY, myColor);

    // Avoid overlapping labels if returns are close
    let myTagY = myY;
    let oppTagY = oppY;
    if (Math.abs(myTagY - oppTagY) < 20) {
      if (last.myRet >= last.oppRet) {
        myTagY = Math.max(padTop + 8, myY - 10);
        oppTagY = Math.min(height - padBottom - 4, oppY + 11);
      } else {
        oppTagY = Math.max(padTop + 8, oppY - 10);
        myTagY = Math.min(height - padBottom - 4, myY + 11);
      }
    }

    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = myColor;
    ctx.fillText(formatReturnPct(last.myRet), padLeft + plotW + 8, myTagY + 4);
    ctx.fillStyle = oppColor;
    ctx.fillText(formatReturnPct(last.oppRet), padLeft + plotW + 8, oppTagY + 4);

    // Top-left crisp legend
    ctx.font = "700 11px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillStyle = myColor;
    ctx.fillText(`● ${myLabel}`, padLeft, 14);
    const myWidth = ctx.measureText(`● ${myLabel}`).width;
    ctx.fillStyle = oppColor;
    ctx.fillText(`● ${oppLabel}`, padLeft + myWidth + 14, 14);
  }, [points, myLabel, oppLabel, theme]);

  return (
    <div className="paper-card relative h-[215px] w-full overflow-hidden p-2 sm:h-[250px]">
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        aria-label="Live dual ticker race chart"
      />
    </div>
  );
}
