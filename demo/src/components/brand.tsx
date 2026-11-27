import Link from "next/link";

export function Brand({
  compact = false,
  inverted = false,
}: {
  compact?: boolean;
  inverted?: boolean;
}) {
  return (
    <Link href="/" className="flex items-center gap-2.5" data-testid="brand-home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
          <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
          <ellipse cx="12" cy="12" rx="9" ry="4.2" stroke="currentColor" strokeWidth="1.6" transform="rotate(-28 12 12)" />
          <circle cx="18.7" cy="7.6" r="1.5" fill="currentColor" />
        </svg>
      </span>
      <span className="leading-tight">
        <span
          className={
            inverted
              ? "block text-[15px] font-semibold tracking-tight text-white"
              : "block text-[15px] font-semibold tracking-tight text-slate-900"
          }
        >
          Orbit
        </span>
        {!compact ? (
          <span
            className={
              inverted
                ? "block text-[10px] font-medium uppercase tracking-[0.16em] text-indigo-200/70"
                : "block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400"
            }
          >
            Client ops
          </span>
        ) : null}
      </span>
    </Link>
  );
}
