import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, readToken, setExpiredListener, writeToken } from "../lib/api";
import { openDemo } from "../lib/demo";
import { flushPending } from "../lib/pendingRuns";
import { isGuestToken, userIdFromToken } from "../lib/token";

type AuthContextValue = {
  token: string | null;
  userId: string | null;
  /** A temporary demo visitor, not a real account. */
  isGuest: boolean;
  /** One line to show the user, such as why they were logged out. */
  notice: string | null;
  clearNotice: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  /** Opens the demo, unless a real account is logged in. */
  startDemo: (signal: AbortSignal) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(readToken);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setExpiredListener((old) => {
      setToken(null);
      setNotice(
        isGuestToken(old)
          ? "That demo has ended. You can start a new one, or create an account."
          : "Your login expired. Log in again to carry on. Finished runs are kept on this device.",
      );
    });
    const saved = readToken();
    if (saved === null) return;
    // Swap for a fresh token on every start, so regular use never logs out.
    api
      .post<{ token: string }>("/auth/refresh")
      .then(({ token: fresh }) => {
        // Someone may have logged in or out while this was on its way.
        if (readToken() !== saved) return;
        writeToken(fresh);
        setToken(fresh);
        return flushPending();
      })
      .catch(() => {});
  }, []);

  // Runs kept while offline go out as soon as there's a chance.
  useEffect(() => {
    const flush = () => {
      if (!document.hidden) void flushPending();
    };
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);

  async function login(email: string, password: string) {
    const { token: fresh } = await api.post<{ token: string }>("/auth/login", {
      email,
      password,
    });
    writeToken(fresh);
    const saved = await flushPending();
    setNotice(
      saved > 0
        ? `Saved ${saved === 1 ? "the run" : `${saved} runs`} you finished while logged out.`
        : null,
    );
    setToken(fresh);
  }

  async function register(email: string, password: string) {
    await api.post("/auth/register", { email, password });
    await login(email, password);
  }

  const startDemo = useCallback(async (signal: AbortSignal) => {
    const guest = await openDemo(signal);
    setNotice(
      guest === null
        ? "You're logged in, so this is your own account. Log out first to see the demo."
        : null,
    );
    setToken(guest ?? readToken());
  }, []);

  function logout() {
    writeToken(null);
    setNotice(null);
    setToken(null);
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        userId: userIdFromToken(token),
        isGuest: isGuestToken(token),
        notice,
        clearNotice: () => setNotice(null),
        login,
        register,
        startDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
