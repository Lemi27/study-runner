import { useCallback, useState, type SubmitEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LoadState } from "../components/LoadState";
import { api, errorMessage } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import type { Course } from "../types";

export function Courses() {
  const { logout, notice } = useAuth();
  const {
    data: courses,
    setData: setCourses,
    error: loadError,
    retry,
  } = useLoad(useCallback(() => api.get<Course[]>("/courses"), []));
  const [newCourseName, setNewCourseName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleAddCourse(e: SubmitEvent) {
    e.preventDefault();
    setError(null);
    try {
      const course = await api.post<Course>("/courses", { name: newCourseName });
      setCourses((prev) => [...(prev ?? []), course]);
      setNewCourseName("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleDeleteCourse(id: string) {
    if (!window.confirm("Are you sure you want to delete this course?")) {
      return;
    }

    setError(null);
    try {
      await api.delete(`/courses/${id}`);
      setCourses((prev) => (prev ?? []).filter((course) => course.id !== id));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  if (courses === null) {
    return <LoadState error={loadError} onRetry={retry} />;
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your Courses</h1>
        <button onClick={logout} className="text-sm text-gray-500 underline">
          Log out
        </button>
      </div>

      {notice && <p className="mb-4 text-sm text-green-700">{notice}</p>}
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <ul className="mb-6 flex flex-col gap-2">
        {courses.length === 0 && (
          <li className="text-sm text-gray-500">
            No courses yet — add one below.
          </li>
        )}
        {courses.map((course) => (
          <li
            key={course.id}
            className="flex items-center justify-between rounded border border-gray-200 px-3 py-2"
          >
            <Link to={`/courses/${course.id}`} className="hover:underline">
              {course.name}
            </Link>
            <button
              onClick={() => handleDeleteCourse(course.id)}
              className="text-sm text-red-600 underline"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={handleAddCourse} className="flex gap-2">
        <input
          type="text"
          value={newCourseName}
          onChange={(e) => setNewCourseName(e.target.value)}
          placeholder="New course name"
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
