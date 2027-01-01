import { useCallback } from "react";
import { AddByName } from "../components/AddByName";
import { LoadState } from "../components/LoadState";
import { RowLink } from "../components/RowLink";
import { Page } from "../components/ui";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import type { Course } from "../types";

export function Courses() {
  const { data: courses, setData, error, retry } = useLoad(
    useCallback(() => api.get<Course[]>("/courses"), []),
    "courses",
  );
  if (courses === null) return <LoadState error={error} onRetry={retry} />;

  return (
    <Page title="Courses">
      {courses.length === 0 && <p className="text-lg">Add a course, then its lectures, then their flashcards.</p>}
      <ul className="rows">
        {courses.map((course) => {
          const n = course._count?.lectures ?? 0;
          return (
            <li key={course.id}>
              <RowLink to={`/courses/${course.id}`} title={course.name} note={n === 1 ? "1 lecture" : `${n} lectures`} />
            </li>
          );
        })}
      </ul>
      <AddByName
        label="New course"
        placeholder="Organic Chemistry"
        look={courses.length === 0 ? "main" : "plain"}
        onAdd={async (name) => {
          const course = await api.post<Course>("/courses", { name });
          setData((all) => [...(all ?? []), course]);
        }}
      />
    </Page>
  );
}
