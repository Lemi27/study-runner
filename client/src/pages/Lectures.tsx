import { useCallback, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { api, errorMessage } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import type { Course, Lecture } from "../types";

export function Lectures() {
  const { courseId } = useParams<{ courseId: string }>();
  const [newLectureName, setNewLectureName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const {
    data,
    setData,
    error: loadError,
    retry,
  } = useLoad(
    useCallback(async () => {
      const [course, lectures] = await Promise.all([
        api.get<Course>(`/courses/${courseId}`),
        api.get<Lecture[]>(`/courses/${courseId}/lectures`),
      ]);
      const flashcardCounts = Object.fromEntries(
        await Promise.all(
          lectures.map(async ({ id }) => {
            const path = `/courses/${courseId}/lectures/${id}/flashcards`;
            return [id, (await api.get<unknown[]>(path)).length] as const;
          }),
        ),
      );
      return { course, lectures, flashcardCounts };
    }, [courseId]),
  );

  if (data === null) return <LoadState error={loadError} onRetry={retry} />;
  const { course, lectures, flashcardCounts } = data;

  function setLectures(update: (prev: Lecture[]) => Lecture[]) {
    setData((prev) => prev && { ...prev, lectures: update(prev.lectures) });
  }

  async function handleAddLecture(e: SubmitEvent) {
    e.preventDefault();
    let name: string = "Untitled";
    let slot: number = 0;

    if (newLectureName.trim() !== "") {
      name = newLectureName;
    } else {
      while (lectures.some((lecture) => lecture.name === name)) {
        slot++;
        name = `Untitled (${slot})`;
      }
    }

    setError(null);
    try {
      const lecture = await api.post<Lecture>(`/courses/${courseId}/lectures`, { name });
      setLectures((prev) => [...prev, lecture]);
      setNewLectureName("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleDeleteLecture(id: string) {
    if (
      !window.confirm(
        "Delete this lecture? This also deletes all of its flashcards.",
      )
    ) {
      return;
    }

    setError(null);
    try {
      await api.delete(`/courses/${courseId}/lectures/${id}`);
      setLectures((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link to="/" className="text-sm text-gray-500 underline">
        ← Your Courses
      </Link>
      <h1 className="mt-2 mb-6 text-2xl font-semibold">{course.name}</h1>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <ul className="mb-6 flex flex-col gap-2">
        {lectures.length === 0 && (
          <li className="text-sm text-gray-500">
            No lectures yet — add one below.
          </li>
        )}
        {lectures.map((lecture) => {
          const canPlay = (flashcardCounts[lecture.id] ?? 0) >= 2;
          return (
            <li
              key={lecture.id}
              className="flex items-center justify-between rounded border border-gray-200 px-3 py-2"
            >
              <Link
                to={`/courses/${courseId}/lectures/${lecture.id}`}
                className="hover:underline"
              >
                {lecture.name ?? "Untitled lecture"}
              </Link>
              <div className="flex items-center gap-3">
                {canPlay ? (
                  <Link
                    to={`/courses/${courseId}/lectures/${lecture.id}/play`}
                    className="text-sm text-green-700 underline"
                  >
                    Play
                  </Link>
                ) : (
                  <span
                    className="text-sm text-gray-400"
                    title="Add at least 2 flashcards to play"
                  >
                    Play
                  </span>
                )}
                <button
                  onClick={() => handleDeleteLecture(lecture.id)}
                  className="text-sm text-red-600 underline"
                >
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <form onSubmit={handleAddLecture} className="flex gap-2">
        <input
          type="text"
          value={newLectureName}
          onChange={(e) => setNewLectureName(e.target.value)}
          placeholder="New lecture name"
          className="flex-1 rounded border border-gray-300 px-3 py-2"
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
