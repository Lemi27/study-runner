import { useState, type ReactNode, type SubmitEvent } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";
import { ErrorLine, Field, Key } from "./ui";

type AuthFormProps = {
  action: string;
  busyLabel: string;
  newPassword?: boolean;
  onSubmit: (email: string, password: string) => Promise<void>;
  children: ReactNode;
};

/** The shared body of the login and sign-up pages. */
export function AuthForm({ action, busyLabel, newPassword, onSubmit, children }: AuthFormProps) {
  const { token, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (token) return <Navigate to="/" replace />;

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
      <div
        className="h-[38svh] max-h-96 min-h-52 bg-[#8fdcff] bg-cover bg-[center_62%]"
        style={{ backgroundImage: "url(/cover.jpg)" }}
      >
        <h1 className="shout outlined mx-auto max-w-md p-5 md:max-w-4xl pt-[max(1.25rem,env(safe-area-inset-top))] text-5xl">
          Study
          <br />
          Runner
        </h1>
      </div>
      <main className="mx-auto w-full max-w-md px-5 pt-6 pb-10">
        {notice && (
          <p role="status" className="mb-5 font-bold">
            {notice}
          </p>
        )}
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
          <Key type="submit" disabled={busy} className="w-full">
            {busy ? busyLabel : action}
          </Key>
        </form>
        <p className="mt-6 text-center">{children}</p>
      </main>
    </div>
  );
}
