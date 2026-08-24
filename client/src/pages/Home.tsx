import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

type HealthStatus = "loading" | "ok" | "error";

export function Home() {
  const { logout } = useAuth();
  const [status, setStatus] = useState<HealthStatus>("loading");

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/health`)
      .then((res) => (res.ok ? setStatus("ok") : setStatus("error")))
      .catch(() => setStatus("error"));
  }, []);

  return (
    <div className="flex min-h-svh items-center justify-center">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-2xl font-semibold">Study Tool</h1>
        <p className="text-sm text-gray-500">
          API status:{" "}
          <span
            className={
              status === "ok"
                ? "text-green-600"
                : status === "error"
                  ? "text-red-600"
                  : "text-gray-400"
            }
          >
            {status}
          </span>
        </p>
        <button
          onClick={logout}
          className="mt-4 text-sm text-gray-500 underline"
        >
          Log out
        </button>
      </div>
    </div>
  );
}
