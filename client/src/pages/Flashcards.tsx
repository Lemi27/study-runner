import { memo, useCallback, useState, type SubmitEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { CardFields } from "../components/CardFields";
import { LoadState } from "../components/LoadState";
import { Rename } from "../components/Rename";
import { ErrorLine, Key, KeyLink, Page, Quiet } from "../components/ui";
import { canRun, isShort } from "../game/questions";
import { api, errorMessage } from "../lib/api";
import { daysBetween, localDay } from "../lib/days";
import type { Draft } from "../lib/importCards";
import { useLoad } from "../lib/useLoad";
import type { Course, Flashcard, Lecture } from "../types";

const EMPTY: Draft = { question: "", answer: "" };

/** Where a card stands, in a few words. */
function standing(card: Flashcard): { text: string; tone: string } {
  if (card.dueAt === null) return { text: "New", tone: "text-blue-dark" };
  if (card.missCount > 0 && card.rightInARow < 2) return { text: "Shaky", tone: "text-coral-dark" };
  const days = daysBetween(localDay(), localDay(new Date(card.dueAt)));
  if (days <= 0) return { text: "Due", tone: "text-ink" };
  return { text: days === 1 ? "Back tomorrow" : `Back in ${days} days`, tone: "text-mat-dark" };
}

type CardRowProps = { card: Flashcard; onEdit: (card: Draft & { id: string }) => void };

/** One card in the list. Remembered, so typing below doesn't redraw hundreds. */
const CardRow = memo(function CardRow({ card, onEdit }: CardRowProps) {
  const { id, question, answer } = card;
  const { text, tone } = standing(card);
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 break-words">
        <p className={`${isShort(question) ? "text-2xl" : ""}`}>{question}</p>
        <p className="text-lg font-black">{answer}</p>
        <p className={`text-sm font-bold ${tone}`}>{text}</p>
      </div>
      <Quiet aria-label={`Edit: ${question}`} onClick={() => onEdit({ id, question, answer })}>
        Edit
      </Quiet>
    </li>
  );
});

/** One lecture: run it, import into it, and edit its cards. */
export function Flashcards() {
  const { courseId, lectureId } = useParams<{ courseId: string; lectureId: string }>();
  const navigate = useNavigate();
  const imported = (useLocation().state as { imported?: number } | null)?.imported;
  const base = `/courses/${courseId}/lectures/${lectureId}`;
  const { data, setData, error, retry } = useLoad(
    useCallback(async () => {
      const [course, lecture, cards] = await Promise.all([
        api.get<Course>(`/courses/${courseId}`),
        api.get<Lecture>(base),
        api.get<Flashcard[]>(`${base}/flashcards`),
      ]);
      return { course, lecture, cards };
    }, [courseId, base]),
    base,
  );
  const [draft, setDraft] = useState(EMPTY);
  const [editing, setEditing] = useState<(Draft & { id: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (data === null) return <LoadState error={error} onRetry={retry} />;
  const { course, lecture, cards } = data;
  const setCards = (update: (cards: Flashcard[]) => Flashcard[]) =>
    setData((d) => d && { ...d, cards: update(d.cards) });

  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (err) {
      setProblem(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function add(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    void attempt(async () => {
      const card = await api.post<Flashcard>(`${base}/flashcards`, draft);
      setCards((all) => [...all, card]);
      setDraft(EMPTY);
      form.querySelector("textarea")?.focus();
    });
  }

  function saveEdit(e: SubmitEvent) {
    e.preventDefault();
    const { id, question, answer } = editing!;
    void attempt(async () => {
      const saved = await api.patch<Flashcard>(`${base}/flashcards/${id}`, { question, answer });
      setCards((all) => all.map((c) => (c.id === id ? saved : c)));
      setEditing(null);
    });
  }

  function remove(id: string) {
    if (!window.confirm("Delete this flashcard?")) return;
    void attempt(async () => {
      await api.delete(`${base}/flashcards/${id}`);
      setCards((all) => all.filter((c) => c.id !== id));
      setEditing(null);
    });
  }

  const ready = canRun(cards);
  return (
    <Page title={lecture.name ?? "Untitled lecture"} back={{ to: `/courses/${courseId}`, label: course.name }}>
      {imported !== undefined && (
        <p role="status" className="mb-4 font-bold text-mat-dark">
          Saved {imported} {imported === 1 ? "card" : "cards"}.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {ready && (
          <KeyLink to={`${base}/play`} className="grow sm:grow-0">
            Run this lecture
          </KeyLink>
        )}
        <KeyLink to={`${base}/import`} look={ready ? "plain" : "main"} className="grow sm:grow-0">
          Import cards
        </KeyLink>
        <Link to={`${base}/history`} className="inline-flex min-h-11 items-center px-2 font-bold text-blue-dark underline underline-offset-4">
          Past runs
        </Link>
      </div>
      {!ready && (
        <p className="mt-4 text-ink-soft">
          {cards.length === 0
            ? "Paste a whole lecture's cards at once, or type them one by one below."
            : "One more card with a different answer and you can run this lecture."}
        </p>
      )}

      <ErrorLine>{problem}</ErrorLine>

      {cards.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-black">{cards.length === 1 ? "1 card" : `${cards.length} cards`}</h2>
          <ul className="rows mt-2">
            {cards.map((card) => {
              if (editing?.id === card.id) {
                return (
                  <li key={card.id} className="py-4">
                    <form onSubmit={saveEdit}>
                      <CardFields value={editing} onChange={(value) => setEditing({ ...value, id: card.id })} autoFocus />
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <Key type="submit" disabled={busy}>
                          Save card
                        </Key>
                        <Key look="plain" onClick={() => setEditing(null)}>
                          Cancel
                        </Key>
                        <Quiet danger onClick={() => remove(card.id)} disabled={busy}>
                          Delete
                        </Quiet>
                      </div>
                    </form>
                  </li>
                );
              }
              return <CardRow key={card.id} card={card} onEdit={setEditing} />;
            })}
          </ul>
        </section>
      )}

      <form onSubmit={add} className="mt-10">
        <h2 className="mb-3 text-xl font-black">Add one card</h2>
        <CardFields value={draft} onChange={setDraft} />
        <Key type="submit" look="plain" className="mt-4" disabled={busy}>
          Add card
        </Key>
      </form>

      <Rename
        what="lecture"
        name={lecture.name ?? "Untitled lecture"}
        warning="Its flashcards go too."
        onSave={async (name) => {
          const saved = await api.patch<Lecture>(base, { name });
          setData((d) => d && { ...d, lecture: saved });
        }}
        onDelete={async () => {
          await api.delete(base);
          navigate(`/courses/${courseId}`, { replace: true });
        }}
      />
    </Page>
  );
}
