type LoadStateProps = { error: string | null; onRetry: () => void };

/** What a page shows until its data arrives: loading, or why it didn't. */
export function LoadState({ error, onRetry }: LoadStateProps) {
  if (error === null) {
    return <p className="p-8 text-sm text-gray-500">Loading...</p>;
  }
  return (
    <div className="p-8" role="alert">
      <p className="text-sm text-red-600">{error}</p>
      <button
        onClick={onRetry}
        className="mt-3 rounded bg-gray-900 px-4 py-2 text-white"
      >
        Try again
      </button>
    </div>
  );
}
