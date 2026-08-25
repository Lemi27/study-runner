import { useEffect, useState, type SubmitEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import type { Course } from "../types";

export function Courses() {
  const { logout } = useAuth();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [newCourseName, setNewCourseName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get("/courses")
      .then(setCourses)
      .catch(() => setError("Couldn't load courses"));
  }, []);

  async function handleAddCourse(e: SubmitEvent) {
    e.preventDefault();
    setError(null);
    try {
      const course = await api.post("/courses", { name: newCourseName });
      setCourses((prev) => [...(prev ?? []), course]);
      setNewCourseName("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    }
  }

  async function handleDeleteCourse(id: string) {
    if (!window.confirm("Are you sure you want to delete this course?")) {
      return;
    }

    try {
      await api.delete(`/courses/${id}`);
      setCourses((prev) => (prev ?? []).filter((course) => course.id !== id));
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Something went wrong");
      }
    }
  }

  if (courses === null) {
    return <p className="p-8 text-sm text-gray-500">Loading courses...</p>;
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your Courses</h1>
        <button onClick={logout} className="text-sm text-gray-500 underline">
          Log out
        </button>
      </div>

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
