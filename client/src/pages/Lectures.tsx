import { useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AddByName } from "../components/AddByName";
import { LoadState } from "../components/LoadState";
import { Rename } from "../components/Rename";
import { RowLink } from "../components/RowLink";
import { Page } from "../components/ui";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import type { Course, Lecture } from "../types";

/** One course and its lectures. */
export function Lectures() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { data, setData, error, retry } = useLoad(
    useCallback(async () => {
      const [course, lectures] = await Promise.all([
        api.get<Course>(`/courses/${courseId}`),
        api.get<Lecture[]>(`/courses/${courseId}/lectures`),
      ]);
      return { course, lectures };
    }, [courseId]),
    `course ${courseId}`,
  );
  if (data === null) return <LoadState error={error} onRetry={retry} />;
  const { course, lectures } = data;

  return (
    <Page title={course.name} back={{ to: "/courses", label: "Courses" }}>
      {lectures.length === 0 && <p className="text-lg">No lectures yet. Add the first one to start making cards.</p>}
      <ul className="rows">
        {lectures.map((lecture) => {
          const n = lecture.flashcardCount ?? 0;
          return (
            <li key={lecture.id}>
              <RowLink
                to={`/courses/${courseId}/lectures/${lecture.id}`}
                title={lecture.name ?? "Untitled lecture"}
                note={n === 0 ? "No cards yet" : n === 1 ? "1 card" : `${n} cards`}
              />
            </li>
          );
        })}
      </ul>
      <AddByName
        label="New lecture"
        placeholder={`Lecture ${lectures.length + 1}`}
        look={lectures.length === 0 ? "main" : "plain"}
        onAdd={async (name) => {
          const lecture = await api.post<Lecture>(`/courses/${courseId}/lectures`, { name });
          navigate(`/courses/${courseId}/lectures/${lecture.id}`);
        }}
      />
      <Rename
        what="course"
        name={course.name}
        warning="Its lectures, flashcards and exams go too."
        onSave={async (name) => {
          const saved = await api.patch<Course>(`/courses/${courseId}`, { name });
          setData((d) => d && { ...d, course: saved });
        }}
        onDelete={async () => {
          await api.delete(`/courses/${courseId}`);
          navigate("/courses", { replace: true });
        }}
      />
    </Page>
  );
}
