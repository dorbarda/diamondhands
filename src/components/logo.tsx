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
        rx="9.5"
        fill="#F6C445"
        stroke="#3B2B21"
        strokeWidth="2.2"
      />
      {/* Left upward ticker spark */}
      <path
        d="M8 23L13.5 16.5L17 19.5L22.5 11.5"
        stroke="#1E7A4C"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 11.5H22.8V14.8"
        stroke="#1E7A4C"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right opposing ticker spark */}
      <path
        d="M13.5 25L19 20.5L22.5 23.5L28 17.5"
        stroke="#3B2B21"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
