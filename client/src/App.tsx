import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ArtGallery } from "./pages/ArtGallery.js";
import { Home } from "./pages/Home.js";
import { Replay } from "./pages/Replay.js";
import { Room } from "./pages/Room.js";
import { Teacher } from "./pages/Teacher.js";
import { TeacherClass } from "./pages/TeacherClass.js";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/room/:code" element={<Room />} />
        <Route path="/teacher" element={<Teacher />} />
        <Route path="/teacher/:classId" element={<TeacherClass />} />
        <Route path="/replay/:roundId" element={<Replay />} />
        <Route path="/dev/art" element={<ArtGallery />} />
      </Routes>
    </BrowserRouter>
  );
}
