import { useLayoutEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Courses } from "./pages/Courses";
import { Demo } from "./pages/Demo";
import { Exams } from "./pages/Exams";
import { Flashcards } from "./pages/Flashcards";
import { History } from "./pages/History";
import { Home } from "./pages/Home";
import { Import } from "./pages/Import";
import { Lectures } from "./pages/Lectures";
import { Locker } from "./pages/Locker";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { Run } from "./pages/Run";

const LECTURE = "/courses/:courseId/lectures/:lectureId";

const PAGES: [path: string, page: ReactNode][] = [
  ["/", <Home />],
  ["/run", <Run key="daily" mode="daily" />],
  ["/run/exam/:examId", <Run key="exam" mode="exam" />],
  ["/courses", <Courses />],
  ["/courses/:courseId", <Lectures />],
  [LECTURE, <Flashcards />],
  [`${LECTURE}/play`, <Run key="lecture" mode="lecture" />],
  [`${LECTURE}/history`, <History />],
  [`${LECTURE}/import`, <Import />],
  ["/exams", <Exams />],
  ["/locker", <Locker />],
];

function App() {
  const { pathname } = useLocation();
  const how = useNavigationType();
  // A page that shows at once would otherwise open as far down as the last one.
  useLayoutEffect(() => {
    if (how !== "POP") window.scrollTo(0, 0);
  }, [pathname, how]);

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/demo" element={<Demo />} />
      <Route path="/register" element={<Register />} />
      {PAGES.map(([path, page]) => (
        <Route key={path} path={path} element={<ProtectedRoute>{page}</ProtectedRoute>} />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
