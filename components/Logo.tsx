/** A tail falling away, and the payout at its end. */
export function Mark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M4.5 8.5C13 8.5 12.5 23 21 23" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="26" cy="23" r="3.6" fill="rgb(var(--pay))" />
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
