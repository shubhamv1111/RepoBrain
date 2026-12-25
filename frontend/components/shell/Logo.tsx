/** A branch that splits and meets again: a repository, understood. */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--color-brand)" />
      <path d="M8 7v10M8 14c0-3.5 8-1.5 8-5" stroke="#1b0d03" strokeWidth="1.8" strokeLinecap="round" />
      <g fill="#1b0d03"><circle cx="8" cy="6.8" r="2.1" /><circle cx="8" cy="17.2" r="2.1" /><circle cx="16" cy="8.2" r="2.1" /></g>
    </svg>
  );
}
