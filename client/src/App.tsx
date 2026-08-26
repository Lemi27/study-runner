import { Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Courses } from "./pages/Courses";
import { Flashcards } from "./pages/Flashcards";
import { History } from "./pages/History";
import { Lectures } from "./pages/Lectures";
import { Login } from "./pages/Login";
import { Play } from "./pages/Play";
import { Register } from "./pages/Register";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Courses />
          </ProtectedRoute>
        }
      />
      <Route
        path="/courses/:courseId"
        element={
          <ProtectedRoute>
            <Lectures />
          </ProtectedRoute>
        }
      />
      <Route
        path="/courses/:courseId/lectures/:lectureId"
        element={
          <ProtectedRoute>
            <Flashcards />
          </ProtectedRoute>
        }
      />
      <Route
        path="/courses/:courseId/lectures/:lectureId/play"
        element={
          <ProtectedRoute>
            <Play />
          </ProtectedRoute>
        }
      />
      <Route
        path="/courses/:courseId/lectures/:lectureId/history"
        element={
          <ProtectedRoute>
            <History />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default App;
