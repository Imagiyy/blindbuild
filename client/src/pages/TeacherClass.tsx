import { useParams } from "react-router-dom";

export function TeacherClass() {
  const { classId } = useParams();
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-bold">Class {classId}</h1>
      <p className="text-slate-600">Teacher dashboard placeholder (Lane E).</p>
    </main>
  );
}
