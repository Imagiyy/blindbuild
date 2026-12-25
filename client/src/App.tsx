import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Home } from "./pages/Home.js";

// Route-level code splitting: players only download the game; teacher, replay and art load on demand.
const Room = lazy(() => import("./pages/Room.js").then((m) => ({ default: m.Room })));
const Teacher = lazy(() => import("./pages/Teacher.js").then((m) => ({ default: m.Teacher })));
const TeacherClass = lazy(() =>
  import("./pages/TeacherClass.js").then((m) => ({ default: m.TeacherClass })),
);
const Replay = lazy(() => import("./pages/Replay.js").then((m) => ({ default: m.Replay })));
const Privacy = lazy(() => import("./pages/Privacy.js").then((m) => ({ default: m.Privacy })));
const ArtGallery = lazy(() =>
  import("./pages/ArtGallery.js").then((m) => ({ default: m.ArtGallery })),
);

function PageLoading() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <p className="font-display text-xl text-ink-muted">Loading…</p>
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/room/:code" element={<Room />} />
          <Route path="/teacher" element={<Teacher />} />
          <Route path="/teacher/:classId" element={<TeacherClass />} />
          <Route path="/replay/:roundId" element={<Replay />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/dev/art" element={<ArtGallery />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
