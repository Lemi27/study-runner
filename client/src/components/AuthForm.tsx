import { useState, type ReactNode, type SubmitEvent } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";
import { Cover } from "./Cover";
import { ErrorLine, Field, Key, KeyLink } from "./ui";

type AuthFormProps = {
  action: string;
  busyLabel: string;
  newPassword?: boolean;
  onSubmit: (email: string, password: string) => Promise<void>;
  children: ReactNode;
};

/** The shared body of the login and sign-up pages. */
export function AuthForm({ action, busyLabel, newPassword, onSubmit, children }: AuthFormProps) {
  const { token, isGuest, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Demo guests may come here to get an account of their own.
  if (token && !isGuest) return <Navigate to="/" replace />;

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await onSubmit(email, password);
    } catch (err) {
      setProblem(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-svh flex-col bg-white">
      <Cover />
      <main className="mx-auto w-full max-w-md px-5 pt-6 pb-10">
        {notice && (
          <p role="status" className="mb-5 font-bold">
            {notice}
          </p>
        )}
        <KeyLink to="/demo" className="w-full text-xl!">
          Try the demo
        </KeyLink>
        <p className="mt-3 text-center font-bold text-ink-soft">No account needed</p>
        <p className="or my-5 text-ink-soft">{newPassword ? "or create an account" : "or log in"}</p>
        {isGuest && newPassword && <p className="mb-4">Your account starts empty. The demo stays separate, and is deleted 7 days after you started it.</p>}
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Field
            label="Password"
            type="password"
            autoComplete={newPassword ? "new-password" : "current-password"}
            minLength={8}
            hint={newPassword ? "At least 8 characters" : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <ErrorLine>{problem}</ErrorLine>
          <Key look="plain" type="submit" disabled={busy} className="w-full">
            {busy ? busyLabel : action}
          </Key>
        </form>
        <p className="mt-6 text-center">{children}</p>
      </main>
    </div>
  );
}
