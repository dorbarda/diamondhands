"use client";

import React from "react";

const PIECES = Array.from({ length: 28 }, (_, i) => {
  const colors = ["#ff5a2f", "#0f8a52", "#f59e0b", "#151513", "#34d399"];
  return {
    id: i,
    left: `${(i * 3.7 + 2) % 96}%`,
    delay: `${(i % 7) * 55}ms`,
    duration: `${1100 + (i % 5) * 180}ms`,
    color: colors[i % colors.length],
    rotate: `${(i * 47) % 360}deg`,
    size: i % 3 === 0 ? 9 : 7,
  };
});

export function WinConfetti({ active }: { active: boolean }) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[340px] overflow-hidden"
    >
      {PIECES.map((p) => (
        <span
          key={p.id}
          className="animate-confetti absolute top-0 rounded-[2px]"
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size * 1.4}px`,
            background: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
            transform: `rotate(${p.rotate})`,
          }}
        />
      ))}
    </div>
  );
}
