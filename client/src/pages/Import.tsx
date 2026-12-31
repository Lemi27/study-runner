import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CardFields } from "../components/CardFields";
import { LoadState } from "../components/LoadState";
import { ErrorLine, Key, Page, Quiet } from "../components/ui";
import { api, errorMessage } from "../lib/api";
import { aiPrompt, copyText, parseCards, withoutRepeats, type Draft } from "../lib/importCards";
import { useLoad } from "../lib/useLoad";
import type { Flashcard, Lecture } from "../types";

type Row = Draft & { key: number };
type Work = { text: string; rows: Row[] | null; skipped: string[]; repeats: number };

const NOTHING: Work = { text: "", rows: null, skipped: [], repeats: 0 };

/** Work in progress survives a trip to another app, which can reload the page. */
function readWork(key: string): Work {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    return typeof saved?.text === "string" ? { ...NOTHING, ...saved } : NOTHING;
  } catch {
    return NOTHING;
  }
}

/** Paste many cards, check them, save them together. */
export function Import() {
  const { courseId, lectureId } = useParams<{ courseId: string; lectureId: string }>();
  const navigate = useNavigate();
  const base = `/courses/${courseId}/lectures/${lectureId}`;
  const storageKey = `import:${lectureId}`;
  const { data, error, retry } = useLoad(
    useCallback(async () => {
      const [lecture, cards] = await Promise.all([
        api.get<Lecture>(base),
        api.get<Flashcard[]>(`${base}/flashcards`),
      ]);
      return { lecture, cards };
    }, [base]),
  );
  const [work, setWork] = useState(() => readWork(storageKey));
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (work.text === "" && work.rows === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(work));
    } catch {
      // Only means a reload would lose the paste.
    }
  }, [work, storageKey]);

  if (data === null) return <LoadState error={error} onRetry={retry} />;
  const { lecture, cards: existing } = data;
  const lectureName = lecture.name ?? "Untitled lecture";
  const back = { to: base, label: lectureName };
  const prompt = aiPrompt(lectureName);
  const { rows } = work;

  function preview(e: SubmitEvent) {
    e.preventDefault();
    const { cards, skipped } = parseCards(work.text);
    const fresh = withoutRepeats(cards, existing);
    if (fresh.cards.length === 0) {
      setProblem(
        cards.length > 0
          ? "All of these cards are already in this lecture."
          : 'No cards found. Put each card on its own line, like "question :: answer".',
      );
      return;
    }
    setProblem(null);
    setWork({ ...work, rows: fresh.cards.map((c, key) => ({ ...c, key })), skipped, repeats: fresh.repeats });
    window.scrollTo(0, 0);
  }

  async function save(e: SubmitEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const { count } = await api.post<{ count: number }>(`${base}/flashcards/bulk`, {
        cards: rows!.map(({ question, answer }) => ({ question, answer })),
      });
      localStorage.removeItem(storageKey);
      navigate(base, { replace: true, state: { imported: count } });
    } catch (err) {
      setProblem(errorMessage(err));
      setBusy(false);
    }
  }

  if (rows !== null) {
    const setRows = (next: Row[]) => setWork({ ...work, rows: next.length > 0 ? next : null });
    return (
      <Page title="Check your cards" back={back} tabs={false}>
        <form onSubmit={save} className="pb-24">
          {work.repeats > 0 && (
            <p className="mb-3">
              Left out {work.repeats} {work.repeats === 1 ? "repeat" : "repeats"}.
            </p>
          )}
          {work.skipped.length > 0 && (
            <details className="mb-4">
              <summary className="min-h-11 cursor-pointer font-bold">
                {work.skipped.length === 1 ? "1 line wasn't a card" : `${work.skipped.length} lines weren't cards`}
              </summary>
              <ul className="mt-1 text-ink-soft">
                {work.skipped.map((line, i) => (
                  <li key={i} className="break-words">
                    {line}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <ol className="rows">
            {rows.map((row, i) => (
              <li key={row.key} className="py-4">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-black tabular-nums">{i + 1}</span>
                  <Quiet danger aria-label={`Remove card ${i + 1}`} onClick={() => setRows(rows.filter((r) => r !== row))}>
                    Remove
                  </Quiet>
                </div>
                <CardFields
                  number={i + 1}
                  value={row}
                  onChange={(value) => setRows(rows.map((r) => (r === row ? { ...value, key: row.key } : r)))}
                />
              </li>
            ))}
          </ol>
          <div className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-rule bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto max-w-2xl">
              <ErrorLine>{problem}</ErrorLine>
              <div className="flex gap-3">
                <Key type="submit" disabled={busy} className="flex-1">
                  {busy ? "Saving" : rows.length === 1 ? "Save 1 card" : `Save ${rows.length} cards`}
                </Key>
                <Key look="plain" onClick={() => setWork({ ...work, rows: null })}>
                  Back
                </Key>
              </div>
            </div>
          </div>
        </form>
      </Page>
    );
  }

  return (
    <Page title="Import cards" back={back}>
      <section>
        <h2 className="text-xl font-black">Let an AI write them</h2>
        <p className="mt-1">
          Copy the prompt, paste it with your notes into Claude or Gemini, then paste the reply below.
        </p>
        <Key
          look="plain"
          className="mt-4 w-full sm:w-auto"
          onClick={async () => setCopied((await copyText(prompt)) ? "yes" : "no")}
        >
          {copied === "yes" ? "Prompt copied" : "Copy AI prompt"}
        </Key>
        <span role="status" className="sr-only">
          {copied === "yes" && "Prompt copied"}
        </span>
        {copied === "no" && (
          <label className="mt-4 block">
            <span className="font-bold">Copying is blocked here. Select this text and copy it:</span>
            <textarea readOnly rows={8} value={prompt} onFocus={(e) => e.target.select()} className="field mt-1.5" />
          </label>
        )}
      </section>
      <form onSubmit={preview} className="mt-9">
        <label>
          <span className="text-xl font-black">Paste your cards</span>
          <span className="mt-1 block text-ink-soft">One per line. Quizlet exports, tables and Q: A: pairs work too.</span>
          <textarea
            className="field mt-3"
            rows={9}
            value={work.text}
            onChange={(e) => setWork({ ...work, text: e.target.value })}
            placeholder={"What do ribosomes make? :: Proteins\nWhere is DNA kept? :: Nucleus"}
          />
        </label>
        <ErrorLine>{problem}</ErrorLine>
        <Key type="submit" className="mt-4 w-full sm:w-auto" disabled={work.text.trim() === ""}>
          Preview cards
        </Key>
      </form>
    </Page>
  );
}
