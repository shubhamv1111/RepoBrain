import { useId } from "react";

const HALF = "M256 128C256 88 178 84 172 128C128 126 108 172 132 204C90 222 88 288 130 308C114 350 150 394 192 382C200 424 256 418 256 380Z";

/** A brain whose folds are git branches. This is the small version; the full one is in docs/brand. */
export default function Logo({ className }: { className?: string }) {
  const gradient = useId();
  return (
    <svg viewBox="0 0 512 512" fill="none" className={className} aria-hidden>
      <defs><linearGradient id={gradient} x2="1" y2="1"><stop stopColor="#ff9a4d" /><stop offset="1" stopColor="#e8590c" /></linearGradient></defs>
      <rect width="512" height="512" rx="116" fill={`url(#${gradient})`} />
      <g transform="matrix(1.1 0 0 1.1 -25.6 -24.2)" stroke="#fff" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round">
        <path d={HALF} />
        <path d={HALF} transform="matrix(-1 0 0 1 512 0)" />
        <path d="M256 330C256 280 190 300 190 238M256 270C256 220 322 240 322 200" />
      </g>
    </svg>
  );
}
