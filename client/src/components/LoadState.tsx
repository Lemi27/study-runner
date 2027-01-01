import { useEffect, useState } from "react";
import { Key, Tabs } from "./ui";

type LoadStateProps = {
  error: string | null;
  onRetry: () => void;
  /** Says what is loading, and shows it at once. */
  label?: string;
};

const SLOW = 6000;

/** What a page shows until its data arrives: loading, or why it didn't. */
export function LoadState({ tabs = true, ...props }: LoadStateProps & { tabs?: boolean }) {
  return (
    <div className="grid min-h-svh place-items-center p-8 text-center">
      <LoadMessage {...props} />
      {tabs && <Tabs />}
    </div>
  );
}

export function LoadMessage({ error, onRetry, label }: LoadStateProps) {
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setAttempt(attempt + 1);
    onRetry();
  };
  if (error === null) return <Waiting key={attempt} label={label} onRetry={retry} />;
  return (
    <div role="alert">
      <p className="shout text-3xl">That didn't load</p>
      <p className="mt-3 text-lg">{error}</p>
      <Key onClick={retry} className="mt-6">
        Try again
      </Key>
    </div>
  );
}

function Waiting({ label, onRetry }: { label?: string; onRetry: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div role="status">
      {label ? (
        <>
          <p className="shout text-3xl">{label}</p>
          <span className="loading-dots mt-5" aria-hidden>
            <i />
            <i />
            <i />
          </span>
        </>
      ) : (
        <p className="late font-bold text-ink-soft">Loading</p>
      )}
      {slow && (
        <>
          <p className="mt-4 text-lg">The server is slow to answer. It may be waking up.</p>
          <Key onClick={onRetry} className="mt-5">
            Try again
          </Key>
        </>
      )}
    </div>
  );
}
