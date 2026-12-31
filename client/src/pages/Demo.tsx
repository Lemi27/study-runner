import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Cover } from "../components/Cover";
import { LoadMessage } from "../components/LoadState";
import { useAuth } from "../context/AuthContext";
import { ApiError, errorMessage } from "../lib/api";

const GIVE_UP = 45_000;

/** Opens the demo without a login, then goes home. This is the address to share. */
export function Demo() {
  const { startDemo } = useAuth();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    let gone = false;
    // Waits a tick, so a page that's gone at once never makes a guest.
    const start = window.setTimeout(() => {
      startDemo(stop.signal).then(
        () => {
          if (!gone) navigate("/", { replace: true });
        },
        (err) => {
          if (gone) return;
          const busy = err instanceof ApiError && err.status >= 500;
          setError(busy ? "The server had a problem. Try again in a moment." : errorMessage(err));
        },
      );
    });
    const giveUp = window.setTimeout(() => stop.abort(), GIVE_UP);
    return () => {
      gone = true;
      window.clearTimeout(start);
      window.clearTimeout(giveUp);
      stop.abort();
    };
  }, [attempt, startDemo, navigate]);

  return (
    <div className="flex min-h-svh flex-col bg-white">
      <Cover />
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-12 pb-10 text-center">
        <LoadMessage
          label="Setting up your demo"
          error={error}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
        {error !== null && (
          <p className="mt-6">
            <Link to="/login" className="font-bold text-blue-dark underline underline-offset-4">
              Back to log in
            </Link>
          </p>
        )}
      </main>
    </div>
  );
}
