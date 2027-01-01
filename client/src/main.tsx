import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { AuthProvider } from "./context/AuthContext.tsx";
import { readToken, wakeServer } from "./lib/api.ts";

// After an update, an app left open asks for files that no longer exist. Load
// the new version, but only once, in case something else is wrong.
window.addEventListener("vite:preloadError", (event) => {
  try {
    const last = Number(sessionStorage.getItem("reloadedAt"));
    if (!navigator.onLine || Date.now() - last < 60_000) return;
    sessionStorage.setItem("reloadedAt", String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  location.reload();
});

// A saved login renews itself as the app opens, which wakes the server too.
if (readToken() === null) wakeServer();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // Fails quietly on plain-http addresses, where browsers don't allow it.
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
