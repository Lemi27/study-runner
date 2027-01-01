export function CoinIcon({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="11" fill="#ffb703" />
      <circle cx="12" cy="12" r="8.6" fill="#ffe36b" />
      <path d="m12 5.6 1.9 4 4.4.5-3.3 3 .9 4.3-3.9-2.2-3.9 2.2.9-4.3-3.3-3 4.4-.5z" fill="#ff9d00" />
    </svg>
  );
}
