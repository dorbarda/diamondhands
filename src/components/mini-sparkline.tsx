import React, { useId } from "react";

interface MiniSparklineProps {
  values: number[];
  positive: boolean;
  height?: number;
  className?: string;
}

export function MiniSparkline({
  values,
  positive,
  height = 46,
  className = "",
}: MiniSparklineProps) {
  const gradId = useId();
  const safe = values.length >= 2 ? values : [0, 0.1, -0.05, 0.12];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = Math.max(max - min, 0.0001);

  const width = 180;
  const padY = 5;
  const padRight = 5;
  const plotW = width - padRight;
  const plotH = height - padY * 2;

  const coords = safe.map((val, i) => {
    const x = (i / (safe.length - 1)) * plotW;
    const y = padY + (1 - (val - min) / span) * plotH;
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L${last.x.toFixed(1)},${height} L0,${height} Z`;

  const strokeColor = positive ? "var(--up)" : "var(--down)";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`w-full overflow-visible ${className}`}
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2.8" fill={strokeColor} />
    </svg>
  );
}
