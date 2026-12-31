import { Key } from "./ui";

type LoadStateProps = { error: string | null; onRetry: () => void };

/** What a page shows until its data arrives: loading, or why it didn't. */
export function LoadState({ error, onRetry }: LoadStateProps) {
  return (
    <div className="grid min-h-svh place-items-center p-8 text-center">
      {error === null ? (
        <p className="late font-bold text-ink-soft" role="status">
          Loading
        </p>
      ) : (
        <div role="alert">
          <p className="shout text-3xl">That didn't load</p>
          <p className="mt-3 text-lg">{error}</p>
          <Key onClick={onRetry} className="mt-6">
            Try again
          </Key>
        </div>
      )}
    </div>
  );
}
