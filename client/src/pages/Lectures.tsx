import { useEffect, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import type { Course, Lecture } from "../types";

export function Lectures() {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<Course | null>(null);
  const [lectures, setLectures] = useState<Lecture[] | null>(null);
  const [newLectureName, setNewLectureName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get(`/courses/${courseId}`)
      .then(setCourse)
      .catch(() => setError("Couldn't load course"));
    api
      .get(`/courses/${courseId}/lectures`)
      .then(setLectures)
      .catch(() => setError("Couldn't load lectures"));
  }, [courseId]);

  async function handleAddLecture(e: SubmitEvent) {
    e.preventDefault();
    // TODO(human): create a lecture, auto-naming it if left blank
    //
    // If newLectureName is non-blank, send it as-is. If it's blank, treat
    // "Untitled" as slot 0 and "Untitled (n)" as slot n (n >= 1), find the
    // lowest slot not already used by an existing lecture's name in this
    // course (`lectures` is already in state), and render slot 0 as plain
    // "Untitled", any other slot as "Untitled (n)". E.g. if "Untitled",
    // "Untitled (1)", "Untitled (2)" all exist and "Untitled (1)" gets
    // deleted, the next auto-name reuses slot 1 -> "Untitled (1)" again;
    // if "Untitled" itself gets deleted, the next one reuses slot 0 ->
    // plain "Untitled".
    //
    // Then call api.post(`/courses/${courseId}/lectures`, { name }) and
    // update `lectures` state + clear the input, mirroring handleAddCourse.
    let name: string = "Untitled";
    let slot: number = 0;

    if (newLectureName.trim() !== "") {
      name = newLectureName;
    } else {
      while (lectures?.some((lecture) => lecture.name === name)) {
        slot++;
        name = `Untitled (${slot})`;
      }
    }

    try {
      const lecture = await api.post(`/courses/${courseId}/lectures`, { name });
      setLectures((prev) => [...(prev ?? []), lecture]);
      setNewLectureName("");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Something went wrong");
      }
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

    try {
      await api.delete(`/courses/${courseId}/lectures/${id}`);
      setLectures((prev) => (prev ?? []).filter((l) => l.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    }
  }

  if (course === null || lectures === null) {
    return <p className="p-8 text-sm text-gray-500">Loading...</p>;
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
        {lectures.map((lecture) => (
          <li
            key={lecture.id}
            className="flex items-center justify-between rounded border border-gray-200 px-3 py-2"
          >
            <span>{lecture.name ?? "Untitled lecture"}</span>
            <button
              onClick={() => handleDeleteLecture(lecture.id)}
              className="text-sm text-red-600 underline"
            >
              Delete
            </button>
          </li>
        ))}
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
