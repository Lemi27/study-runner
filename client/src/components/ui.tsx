import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const MAIN = "bg-sun text-ink [--edge:var(--color-sun-dark)]";
const PLAIN = "bg-white text-ink border-2 border-ink";
const RED = "bg-coral-dark text-white [--edge:#7d1227]";
const LOOKS = { main: MAIN, plain: PLAIN, danger: RED };
const KEY = "key inline-flex min-h-13 items-center justify-center gap-2 px-6 py-3 text-lg font-black disabled:opacity-50";

type Look = keyof typeof LOOKS;

export function Key({ look = "main", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look }) {
  return <button type="button" className={`${KEY} ${LOOKS[look]} ${className}`} {...rest} />;
}

export function KeyLink({ look = "main", className = "", to, children }: { look?: Look; className?: string; to: string; children: ReactNode }) {
  return (
    <Link to={to} className={`${KEY} ${LOOKS[look]} ${className}`}>
      {children}
    </Link>
  );
}

/** A quiet action in a row, with a full-size touch area. */
export function Quiet({ className = "", danger, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) {
  return (
    <button
      type="button"
      className={`min-h-11 px-2 font-bold underline underline-offset-4 ${danger ? "text-coral-dark" : "text-blue-dark"} ${className}`}
      {...rest}
    />
  );
}

export function Field({ label, hint, className = "", ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="font-bold">{label}</span>
      <input className={`field mt-1.5 ${className}`} {...rest} />
      {hint && <span className="mt-1 block text-sm text-ink-soft">{hint}</span>}
    </label>
  );
}

export function ErrorLine({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="my-4 font-bold text-coral-dark">
      {children}
    </p>
  );
}

type PageProps = {
  title: string;
  /** Where the back link goes, and what is there. */
  back?: { to: string; label: string };
  action?: ReactNode;
  /** Set false on pages that aren't one of the main tabs' lists. */
  tabs?: boolean;
  children: ReactNode;
};

/** A notebook page: red margin line, a leaning title, tabs along the bottom. */
export function Page({ title, back, action, tabs = true, children }: PageProps) {
  return (
    <div className={`notebook ${tabs ? "pb-36" : "pb-12"}`}>
      <main className="mx-auto max-w-2xl">
        <header className="pt-[max(1.25rem,env(safe-area-inset-top))]">
          {back && (
            <Link to={back.to} className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 font-bold text-blue-dark">
              <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m14 5-7 7 7 7" />
              </svg>
              <span className="min-w-0 break-words">{back.label}</span>
            </Link>
          )}
          <div className="flex items-end justify-between gap-4 pt-2 pb-5">
            <h1 className="shout min-w-0 text-4xl break-words sm:text-5xl">{title}</h1>
            {action}
          </div>
        </header>
        {children}
      </main>
      {tabs && <Tabs />}
    </div>
  );
}

const TABS = [
  { to: "/", label: "Run", icon: "M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M6 11l4-3.500 4 2 1.500 3.500H19M12 9.500 10 14l4 3v5M10 14l-1.500 4H4" },
  { to: "/courses", label: "Courses", icon: "M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 7h6" },
  { to: "/exams", label: "Exams", icon: "M4 5h16v16H4zM4 10h16M8 2.500v4M16 2.500v4M9 15.500l2 2 4-4" },
  { to: "/locker", label: "Locker", icon: "M5 3h14v18H5zM12 3v18M9 11v2M15 11v2M8 6.500h1.500M14.500 6.500H16" },
];

export function Tabs() {
  const { isGuest } = useAuth();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 bg-ink pb-[env(safe-area-inset-bottom)]">
      {isGuest && (
        <p className="border-b border-white/20 text-sm text-white">
          <span className="mx-auto flex min-h-11 max-w-2xl items-center gap-2.5 pl-4">
            <strong className="rounded-md bg-white px-1.5 py-0.5 font-black text-ink">Demo</strong>
            <span className="min-w-0 flex-1 leading-tight">Progress is temporary</span>
            <Link to="/register" className="flex min-h-11 items-center px-4 font-bold underline underline-offset-4">
              Create account
            </Link>
          </span>
        </p>
      )}
      <ul className="mx-auto flex max-w-2xl">
        {TABS.map(({ to, label, icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-bold ${isActive ? "text-sun" : "text-white/80"}`
              }
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={icon} />
              </svg>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
