import React from "react";

interface TickerAvatarProps {
  symbol: string;
  size?: number;
  className?: string;
}

interface BrandSpec {
  bg: string;
  fg: string;
  ring?: string;
}

const BRAND_SPECS: Record<string, BrandSpec> = {
  NVDA: { bg: "#76b900", fg: "#ffffff" },
  TSLA: { bg: "#d62828", fg: "#ffffff" },
  AAPL: { bg: "#151513", fg: "#ffffff" },
  MSFT: { bg: "#f3f2ed", fg: "#151513", ring: "#e2dfd6" },
  META: { bg: "#eef5ff", fg: "#0668e1", ring: "#d6e5fb" },
  AMZN: { bg: "#18181b", fg: "#ff9900" },
  GOOGL: { bg: "#ffffff", fg: "#4285f4", ring: "#e2dfd6" },
  AMD: { bg: "#151513", fg: "#ffffff" },
  PLTR: { bg: "#151513", fg: "#ffffff" },
  COIN: { bg: "#0052ff", fg: "#ffffff" },
  MSTR: { bg: "#d9232e", fg: "#ffffff" },
  NFLX: { bg: "#151513", fg: "#e50914" },
  SPY: { bg: "#0f8a52", fg: "#ffffff" },
  QQQ: { bg: "#0b63ce", fg: "#ffffff" },
  GME: { bg: "#151513", fg: "#ff5a2f" },
  HOOD: { bg: "#00c805", fg: "#151513" },
  ARM: { bg: "#0091bd", fg: "#ffffff" },
  AVGO: { bg: "#cc092f", fg: "#ffffff" },
  SMCI: { bg: "#1b4f9c", fg: "#ffffff" },
  SOFI: { bg: "#00a2c7", fg: "#ffffff" },
  UBER: { bg: "#151513", fg: "#ffffff" },
  SPOT: { bg: "#1db954", fg: "#151513" },
  CRWD: { bg: "#e01e26", fg: "#ffffff" },
  RDDT: { bg: "#ff4500", fg: "#ffffff" },
  RKLB: { bg: "#151513", fg: "#ffffff" },
  BTC: { bg: "#f7931a", fg: "#ffffff" },
  ETH: { bg: "#5c6bc0", fg: "#ffffff" },
  SOL: { bg: "#151513", fg: "#14f195" },
  DOGE: { bg: "#c9a635", fg: "#ffffff" },
  XRP: { bg: "#151513", fg: "#ffffff" },
  PEPE: { bg: "#3d9b35", fg: "#ffffff" },
  LINK: { bg: "#2a5ada", fg: "#ffffff" },
  AVAX: { bg: "#e84142", fg: "#ffffff" },
  SUI: { bg: "#4da2ff", fg: "#ffffff" },
  BNB: { bg: "#f0b90b", fg: "#151513" },
  ADA: { bg: "#0033ad", fg: "#ffffff" },
  LTC: { bg: "#345d9d", fg: "#ffffff" },
  NEAR: { bg: "#151513", fg: "#00ec97" },
  UNI: { bg: "#ff007a", fg: "#ffffff" },
  ARB: { bg: "#213147", fg: "#28a0f0" },
  TSM: { bg: "#c8102e", fg: "#ffffff" },
  ASML: { bg: "#0f238c", fg: "#ffffff" },
  MU: { bg: "#0077c8", fg: "#ffffff" },
  INTC: { bg: "#0068b5", fg: "#ffffff" },
  QCOM: { bg: "#3253dc", fg: "#ffffff" },
  ORCL: { bg: "#c74634", fg: "#ffffff" },
  CRM: { bg: "#00a1e0", fg: "#ffffff" },
  SNOW: { bg: "#29b5e8", fg: "#ffffff" },
  PANW: { bg: "#fa582d", fg: "#ffffff" },
  NET: { bg: "#f38020", fg: "#ffffff" },
  IONQ: { bg: "#1d1b4b", fg: "#7dd3fc" },
  ASTS: { bg: "#0d1b2a", fg: "#38bdf8" },
  HIMS: { bg: "#6c4f3d", fg: "#ffffff" },
  CVNA: { bg: "#00aed9", fg: "#ffffff" },
  RIVN: { bg: "#1b2a24", fg: "#f5c542" },
  BABA: { bg: "#ff6a00", fg: "#ffffff" },
  JPM: { bg: "#117aca", fg: "#ffffff" },
  GS: { bg: "#7399c6", fg: "#ffffff" },
  V: { bg: "#1a1f71", fg: "#ffffff" },
  MA: { bg: "#eb001b", fg: "#f79e1b" },
  PYPL: { bg: "#003087", fg: "#ffffff" },
  COST: { bg: "#e31837", fg: "#ffffff" },
  WMT: { bg: "#0071ce", fg: "#ffc220" },
  NKE: { bg: "#151513", fg: "#ffffff" },
  DIS: { bg: "#113ccf", fg: "#ffffff" },
  ABNB: { bg: "#ff5a5f", fg: "#ffffff" },
  SHOP: { bg: "#5e8e3e", fg: "#ffffff" },
  LLY: { bg: "#d52b1e", fg: "#ffffff" },
  NVO: { bg: "#001965", fg: "#ffffff" },
  UNH: { bg: "#002677", fg: "#ffffff" },
  XOM: { bg: "#ed1b2d", fg: "#ffffff" },
  LMT: { bg: "#003366", fg: "#ffffff" },
  BA: { bg: "#0039a6", fg: "#ffffff" },
  IWM: { bg: "#2b59c3", fg: "#ffffff" },
  GLD: { bg: "#d4af37", fg: "#151513" },
  IBIT: { bg: "#151513", fg: "#f7931a" },
  TQQQ: { bg: "#0f8a52", fg: "#ffffff" },
  SHIB: { bg: "#ffa409", fg: "#151513" },
  WIF: { bg: "#9e6b43", fg: "#ffffff" },
  BONK: { bg: "#f97316", fg: "#ffffff" },
  TON: { bg: "#0098ea", fg: "#ffffff" },
  APT: { bg: "#151513", fg: "#ffffff" },
  OP: { bg: "#ff0420", fg: "#ffffff" },
  AAVE: { bg: "#9896ff", fg: "#151513" },
  INJ: { bg: "#00b2ff", fg: "#ffffff" },
  TAO: { bg: "#151513", fg: "#ffffff" },
};

function renderGlyph(sym: string, fg: string) {
  switch (sym) {
    case "BTC":
      return (
        <text
          x="18"
          y="23.5"
          textAnchor="middle"
          fill={fg}
          fontSize="16"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
        >
          ₿
        </text>
      );
    case "ETH":
      return (
        <g fill={fg}>
          <path d="M18 7.5L11.8 18.2L18 21.8L24.2 18.2L18 7.5Z" fillOpacity="0.95" />
          <path d="M18 23.2L11.8 19.6L18 28.5L24.2 19.6L18 23.2Z" fillOpacity="0.72" />
        </g>
      );
    case "SOL":
      return (
        <g fill={fg}>
          <path d="M11 12.2L13.2 10H25.2L23 12.2H11Z" />
          <path d="M11 18.8H23L25.2 16.6H13.2L11 18.8Z" fillOpacity="0.82" />
          <path d="M11 25.4L13.2 23.2H25.2L23 25.4H11Z" fillOpacity="0.65" />
        </g>
      );
    case "MSFT":
      return (
        <g>
          <rect x="10" y="10" width="7" height="7" rx="0.8" fill="#f25022" />
          <rect x="19" y="10" width="7" height="7" rx="0.8" fill="#7fba00" />
          <rect x="10" y="19" width="7" height="7" rx="0.8" fill="#00a4ef" />
          <rect x="19" y="19" width="7" height="7" rx="0.8" fill="#ffb900" />
        </g>
      );
    case "META":
      return (
        <path
          d="M11.2 21.5C9.3 21.5 8.2 19.6 8.8 17.2C9.5 14.5 11.4 12.8 13.4 12.8C15.1 12.8 16.4 14.2 18 16.8C19.6 14.2 20.9 12.8 22.6 12.8C24.6 12.8 26.5 14.5 27.2 17.2C27.8 19.6 26.7 21.5 24.8 21.5C22.8 21.5 21.1 19.8 18 15.8C14.9 19.8 13.2 21.5 11.2 21.5Z"
          fill="none"
          stroke={fg}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "AAPL":
      return (
        <g fill={fg}>
          <path d="M20.8 12.2C21.6 11.2 22.1 9.9 21.9 8.6C20.7 8.7 19.3 9.4 18.6 10.3C17.9 11.1 17.4 12.4 17.6 13.6C18.9 13.7 20.1 13.1 20.8 12.2Z" />
          <path d="M23.5 18.3C23.5 16.2 25.2 15.2 25.3 15.1C24.3 13.7 22.8 13.5 22.2 13.4C20.9 13.3 19.6 14.2 18.9 14.2C18.2 14.2 17.1 13.4 16 13.4C14.5 13.4 13.1 14.3 12.3 15.6C10.7 18.3 11.9 22.4 13.4 24.6C14.2 25.7 15.1 26.9 16.3 26.9C17.5 26.8 17.9 26.1 19.3 26.1C20.7 26.1 21.1 26.9 22.3 26.9C23.6 26.9 24.4 25.8 25.1 24.7C26 23.4 26.4 22.1 26.4 22C26.3 21.9 23.5 20.9 23.5 18.3Z" />
        </g>
      );
    case "NVDA":
      return (
        <path
          d="M9.5 18.2C11.8 14.2 15.4 12.4 19.4 12.8C22.8 13.1 25.2 15.3 26.6 18.2C24.6 21.6 21.4 23.6 17.4 23.4C14.3 23.2 11.7 21.4 9.5 18.2ZM14.2 18.2C15.5 16.4 17.5 15.7 19.5 16C21.1 16.2 22.3 17.1 23 18.2C21.8 19.8 20.1 20.6 18.1 20.5C16.5 20.4 15.1 19.6 14.2 18.2Z"
          fill={fg}
        />
      );
    case "TSLA":
      return (
        <path
          d="M10 12.8C13.6 11.6 22.4 11.6 26 12.8L24.8 14.7C22.4 14 20.6 13.9 19.6 14.6L18 25.6L16.4 14.6C15.4 13.9 13.6 14 11.2 14.7L10 12.8Z"
          fill={fg}
        />
      );
    case "AMZN":
      return (
        <g>
          <text
            x="18"
            y="20.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="14.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            a
          </text>
          <path
            d="M11 23.5C14.8 26.2 21.2 26.2 25 23.3"
            fill="none"
            stroke="#ff9900"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M23.5 22.3L25.6 23.1L24.8 25.2"
            fill="none"
            stroke="#ff9900"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case "GOOGL":
      return (
        <text
          x="18"
          y="23.5"
          textAnchor="middle"
          fill="#4285f4"
          fontSize="16"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
        >
          G
        </text>
      );
    case "COIN":
      return (
        <path
          d="M23.8 14.6A6.8 6.8 0 1 0 23.8 21.4"
          fill="none"
          stroke={fg}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      );
    case "PLTR":
      return (
        <g fill="none" stroke={fg} strokeWidth="2.3" strokeLinecap="round">
          <circle cx="18" cy="14.5" r="4.5" />
          <path d="M12.5 23.8L18 21.2L23.5 23.8" />
        </g>
      );
    case "AMD":
      return (
        <path
          d="M11.5 11.5H24.5V24.5L20.3 20.3V15.7H15.7L11.5 11.5ZM11.5 24.5V16.6L15.4 20.5H19.4L15.4 24.5H11.5Z"
          fill={fg}
        />
      );
    case "DOGE":
      return (
        <text
          x="18"
          y="23.5"
          textAnchor="middle"
          fill={fg}
          fontSize="15.5"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
        >
          Ð
        </text>
      );
    case "LINK":
      return (
        <path
          d="M18 9.2L25 13.3V22.7L18 26.8L11 22.7V13.3L18 9.2Z"
          fill="none"
          stroke={fg}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      );
    case "NFLX":
      return (
        <text
          x="18"
          y="24"
          textAnchor="middle"
          fill={fg}
          fontSize="17"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          N
        </text>
      );
    case "SPY":
    case "QQQ":
      return (
        <path
          d="M10 23L15 17.5L18.8 20.2L25.5 12.5M21.5 12.5H25.5V16.5"
          fill="none"
          stroke={fg}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    default: {
      const label = sym.length <= 3 ? sym : sym.slice(0, 2);
      return (
        <text
          x="18"
          y="22"
          textAnchor="middle"
          fill={fg}
          fontSize={label.length >= 3 ? "10" : "12.5"}
          fontWeight="800"
          fontFamily="ui-monospace, Menlo, monospace"
        >
          {label}
        </text>
      );
    }
  }
}

export function TickerAvatar({ symbol, size = 36, className = "" }: TickerAvatarProps) {
  const sym = symbol.trim().toUpperCase();
  const spec = BRAND_SPECS[sym] ?? { bg: "#151513", fg: "#ffffff" };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <circle
        cx="18"
        cy="18"
        r="17"
        fill={spec.bg}
        stroke={spec.ring ?? "transparent"}
        strokeWidth={spec.ring ? "1.2" : "0"}
      />
      {renderGlyph(sym, spec.fg)}
    </svg>
  );
}
