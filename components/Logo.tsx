/** A falling long tail of bars under a cover. */
export function Mark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M3 13.5C6.2 6.8 12 3.5 18.4 3.5c4.400 0 8.200 1.500 10.600 4.300" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <g fill="currentColor">
        <rect x="4.5" y="17" width="5.2" height="11.5" rx="1.6" />
        <rect x="13.4" y="21" width="5.2" height="7.5" rx="1.6" />
        <rect x="22.3" y="25" width="5.2" height="3.5" rx="1.6" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <Mark className="h-6 w-6 text-brand" />
      <span className="display text-[1.05rem] tracking-tight">Tailcover</span>
    </span>
  );
}
