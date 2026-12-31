import { useCallback, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { api, errorMessage } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import type { Flashcard, Lecture } from "../types";

export function Flashcards() {
  const { courseId, lectureId } = useParams<{
    courseId: string;
    lectureId: string;
  }>();
  const base = `/courses/${courseId}/lectures/${lectureId}`;
  const lectureLoad = useLoad(
    useCallback(() => api.get<Lecture>(base), [base]),
  );
  const cardsLoad = useLoad(
    useCallback(() => api.get<Flashcard[]>(`${base}/flashcards`), [base]),
  );
  const lecture = lectureLoad.data;
  const { data: flashcards, setData: setFlashcards } = cardsLoad;
  const [newQuestion, setNewQuestion] = useState("");
  const [newAnswer, setNewAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleAddFlashcard(e: SubmitEvent) {
    e.preventDefault();
    if (newQuestion.trim() === "" || newAnswer.trim() === "") {
      setError("Both a question and an answer are required");
      return;
    }

    setError(null);
    try {
      const flashcard = await api.post<Flashcard>(
        `/courses/${courseId}/lectures/${lectureId}/flashcards`,
        { question: newQuestion, answer: newAnswer },
      );
      setFlashcards((prev) => [...(prev ?? []), flashcard]);
      setNewQuestion("");
      setNewAnswer("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleDeleteFlashcard(id: string) {
    if (!window.confirm("Delete this flashcard?")) {
      return;
    }

    setError(null);
    try {
      await api.delete(
        `/courses/${courseId}/lectures/${lectureId}/flashcards/${id}`,
      );
      setFlashcards((prev) => (prev ?? []).filter((f) => f.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const [revealedFlashcards, setRevealedFlashcards] = useState<Set<string>>(
    new Set<string>(),
  );

  function toggleReveal(id: string) {
    const copyRevealed = new Set<string>(revealedFlashcards);
    if (copyRevealed.has(id)) {
      copyRevealed.delete(id);
    } else {
      copyRevealed.add(id);
    }
    setRevealedFlashcards(copyRevealed);
  }

  if (lecture === null || flashcards === null) {
    return (
      <LoadState
        error={lectureLoad.error ?? cardsLoad.error}
        onRetry={() => {
          lectureLoad.retry();
          cardsLoad.retry();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link
        to={`/courses/${courseId}`}
        className="text-sm text-gray-500 underline"
      >
        ← {lecture.name ?? "Untitled lecture"}
      </Link>
      <div className="mt-2 mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Flashcards</h1>
        <Link
          to={`/courses/${courseId}/lectures/${lectureId}/history`}
          className="text-sm text-gray-500 underline"
        >
          History
        </Link>
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <ul className="mb-6 flex flex-col gap-2">
        {flashcards.length === 0 && (
          <li className="text-sm text-gray-500">
            No flashcards yet — add one below.
          </li>
        )}
        {flashcards.map((flashcard) => (
          <li
            key={flashcard.id}
            className="rounded border border-gray-200 px-3 py-2"
          >
            <div className="flex items-center justify-between">
              <span>{flashcard.question}</span>
              <button
                onClick={() => handleDeleteFlashcard(flashcard.id)}
                className="text-sm text-red-600 underline"
              >
                Delete
              </button>
            </div>
            <button onClick={() => toggleReveal(flashcard.id)}>
              {revealedFlashcards.has(flashcard.id)
                ? "Hide answer"
                : "Reveal answer"}
            </button>
            {revealedFlashcards.has(flashcard.id) && <p>{flashcard.answer}</p>}
          </li>
        ))}
      </ul>

      <form onSubmit={handleAddFlashcard} className="flex flex-col gap-2">
        <input
          type="text"
          value={newQuestion}
          onChange={(e) => setNewQuestion(e.target.value)}
          placeholder="Question"
          className="rounded border border-gray-300 px-3 py-2"
        />
        <input
          type="text"
          value={newAnswer}
          onChange={(e) => setNewAnswer(e.target.value)}
          placeholder="Answer"
          className="rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          className="rounded bg-gray-900 px-4 py-2 text-white"
        >
          Add
        </button>
      </form>
    </div>
  );
}
