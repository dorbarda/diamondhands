export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="33"
        rx="9"
        fill="#FF5A2F"
        stroke="#151513"
        strokeWidth="2.4"
      />
      {/* Faceted Diamond mark */}
      <path
        d="M11.5 11.5H24.5L28 16.5L18 26.5L8 16.5L11.5 11.5Z"
        fill="#FFFFFF"
        stroke="#151513"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 16.5H27.5"
        stroke="#151513"
        strokeWidth="1.7"
      />
      <path
        d="M14.5 11.5L13 16.5L18 26L23 16.5L21.5 11.5"
        stroke="#151513"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
