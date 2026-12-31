import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** A full-width row on the ruled page that leads somewhere. */
export function RowLink({ to, title, note }: { to: string; title: string; note: ReactNode }) {
  return (
    <Link to={to} className="flex min-h-18 items-center justify-between gap-4 py-3">
      <span className="min-w-0">
        <span className="block text-xl font-black break-words">{title}</span>
        <span className="block text-ink-soft">{note}</span>
      </span>
      <svg viewBox="0 0 24 24" className="size-6 shrink-0 text-blue-dark" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m9 5 7 7-7 7" />
      </svg>
    </Link>
  );
}
