import { useState } from "react";
import { Link } from "react-router-dom";
import { closeDemoNote, demoNoteClosed } from "../lib/demo";

const LINK = "font-bold text-blue-dark underline underline-offset-4";

/** Shows a demo guest where things are, until they close it. */
export function DemoNote() {
  const [closed, setClosed] = useState(demoNoteClosed);
  if (closed) return null;
  return (
    <section aria-label="About this demo" className="relative mt-6 border-y-2 border-rule py-3 pr-11">
      <h2 className="text-lg font-black">Sample courses, ready to try</h2>
      <ul className="mt-1.5 grid gap-1">
        <li>
          <Link to="/run" className={LINK}>Run</Link>: dodge and answer today's cards
        </li>
        <li>
          <Link to="/courses" className={LINK}>Import</Link>: open a lecture to paste cards
        </li>
        <li>
          <Link to="/exams" className={LINK}>Exams</Link>: practise what is still shaky
        </li>
        <li>
          <Link to="/locker" className={LINK}>Locker</Link>: spend coins on a new runner
        </li>
      </ul>
      <button
        type="button"
        aria-label="Close this note"
        onClick={() => {
          closeDemoNote();
          setClosed(true);
        }}
        className="absolute top-1 -right-2 grid size-11 place-items-center"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden>
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </section>
  );
}
