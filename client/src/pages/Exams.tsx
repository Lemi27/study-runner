import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { Link } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { ErrorLine, Field, Key, KeyLink, Page, Quiet } from "../components/ui";
import { api, errorMessage } from "../lib/api";
import { countdown, localDay, shortDate } from "../lib/days";
import { useLoad } from "../lib/useLoad";
import type { Course, Exam, Lecture } from "../types";

/** Exams with their countdowns, and the form that plans them. */
export function Exams() {
  const [editing, setEditing] = useState<Exam | "new" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { data, error, retry } = useLoad(
    useCallback(async () => {
      const [exams, courses] = await Promise.all([api.get<Exam[]>("/exams"), api.get<Course[]>("/courses")]);
      return { exams, courses };
    }, []),
    "exams",
  );
  if (data === null) return <LoadState error={error} onRetry={retry} />;
  const { exams, courses } = data;

  if (editing !== null) {
    return (
      <ExamForm
        exam={editing === "new" ? null : editing}
        courses={courses}
        onClose={(changed) => {
          setEditing(null);
          if (changed) retry();
        }}
      />
    );
  }

  async function remove(exam: Exam) {
    if (!window.confirm(`Delete "${exam.name}"? Your cards and progress stay.`)) return;
    setProblem(null);
    try {
      await api.delete(`/exams/${exam.id}`);
      retry();
    } catch (err) {
      setProblem(errorMessage(err));
    }
  }

  const today = localDay();
  const upcoming = exams.filter((e) => e.date >= today);
  const past = exams.filter((e) => e.date < today);
  return (
    <Page
      title="Exams"
      action={
        exams.length > 0 && (
          <Key look="plain" onClick={() => setEditing("new")}>
            Add
          </Key>
        )
      }
    >
      <ErrorLine>{problem}</ErrorLine>
      {exams.length === 0 && (
        <>
          <p className="text-lg">
            Add an exam and its lectures. You get a countdown, and exam runs that lean on the cards you're
            shakiest on.
          </p>
          {courses.length > 0 ? (
            <Key className="mt-6" onClick={() => setEditing("new")}>
              Add an exam
            </Key>
          ) : (
            <KeyLink className="mt-6" to="/courses">
              Add a course first
            </KeyLink>
          )}
        </>
      )}
      <ul className="rows">
        {upcoming.map((exam) => (
          <li key={exam.id} className="py-5">
            <p className="shout text-5xl">{countdown(exam.date, today)}</p>
            <p className="mt-2 text-xl font-black break-words">{exam.name}</p>
            <p className="text-ink-soft">
              {exam.course}, {shortDate(exam.date)}
            </p>
            <Readiness cards={exam.cards} />
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <KeyLink to={`/run/exam/${exam.id}`}>Exam run</KeyLink>
              <Quiet onClick={() => setEditing(exam)}>Edit</Quiet>
              <Quiet danger onClick={() => remove(exam)}>
                Delete
              </Quiet>
            </div>
          </li>
        ))}
      </ul>
      {past.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-black">Behind you</h2>
          <ul className="rows mt-2">
            {past.map((exam) => (
              <li key={exam.id} className="flex items-center justify-between gap-4 py-2">
                <span className="min-w-0 break-words">
                  <strong>{exam.name}</strong>, {shortDate(exam.date)}
                </span>
                <Quiet danger onClick={() => remove(exam)}>
                  Delete
                </Quiet>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}

function Readiness({ cards }: { cards: Exam["cards"] }) {
  if (cards.total === 0) return <p className="mt-3 font-bold">These lectures have no cards yet.</p>;
  const parts = [
    { label: "steady", n: cards.solid, fill: "bg-mat-dark" },
    { label: "shaky", n: cards.weak, fill: "bg-coral" },
    { label: "not seen", n: cards.unseen, fill: "bg-rule" },
  ];
  return (
    <div className="mt-4">
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {parts.map((p) => p.n > 0 && <span key={p.label} className={p.fill} style={{ flex: p.n }} />)}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4">
        {parts.map((p) => (
          <span key={p.label} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-full ${p.fill}`} aria-hidden />
            {p.n} {p.label}
          </span>
        ))}
      </p>
    </div>
  );
}

type ExamFormProps = { exam: Exam | null; courses: Course[]; onClose: (changed: boolean) => void };

function ExamForm({ exam, courses, onClose }: ExamFormProps) {
  const [name, setName] = useState(exam?.name ?? "");
  const [date, setDate] = useState(exam?.date ?? "");
  const [courseId, setCourseId] = useState(exam?.courseId ?? courses[0]?.id ?? "");
  const [chosen, setChosen] = useState<Set<string> | null>(exam ? new Set(exam.lectureIds) : null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { data: lectures, setData: setLectures, error, retry } = useLoad(
    useCallback(() => api.get<Lecture[]>(`/courses/${courseId}/lectures`), [courseId]),
  );
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Until something is ticked, assume the exam covers the whole course.
  const ticked = chosen ?? new Set(lectures?.map((l) => l.id));

  async function save(e: SubmitEvent) {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    const body = { name, date, courseId, lectureIds: [...ticked] };
    try {
      if (exam) await api.put(`/exams/${exam.id}`, body);
      else await api.post("/exams", body);
      onClose(true);
    } catch (err) {
      setProblem(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Page title={exam ? "Edit exam" : "New exam"}>
      <form onSubmit={save} className="grid gap-5">
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Midterm" required maxLength={200} />
        <Field label="Date" type="date" value={date} min={exam ? undefined : localDay()} onChange={(e) => setDate(e.target.value)} required />
        <label className="block">
          <span className="font-bold">Course</span>
          <select
            className="field mt-1.5"
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setLectures(null);
              setChosen(null);
            }}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend className="font-bold">Lectures it covers</legend>
          {error && (
            <p className="mt-2">
              {error} <Quiet onClick={retry}>Try again</Quiet>
            </p>
          )}
          {lectures?.length === 0 && (
            <p className="mt-2">
              This course has no lectures yet.{" "}
              <Link className="font-bold text-blue-dark underline" to={`/courses/${courseId}`}>
                Add one
              </Link>
            </p>
          )}
          <ul className="rows mt-2">
            {lectures?.map((lecture) => (
              <li key={lecture.id}>
                <label className="flex min-h-13 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-6 shrink-0 accent-mat-dark"
                    checked={ticked.has(lecture.id)}
                    onChange={() => {
                      const next = new Set(ticked);
                      if (!next.delete(lecture.id)) next.add(lecture.id);
                      setChosen(next);
                    }}
                  />
                  <span className="min-w-0 break-words">{lecture.name ?? "Untitled lecture"}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <ErrorLine>{problem}</ErrorLine>
        <div className="flex gap-3">
          <Key type="submit" disabled={saving || ticked.size === 0} className="flex-1">
            {saving ? "Saving" : "Save exam"}
          </Key>
          <Key look="plain" onClick={() => onClose(false)}>
            Cancel
          </Key>
        </div>
      </form>
    </Page>
  );
}
