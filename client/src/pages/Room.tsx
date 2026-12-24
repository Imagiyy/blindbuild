import { useParams } from "react-router-dom";

export function Room() {
  const { code } = useParams();
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-bold">Room {code}</h1>
      <p className="text-slate-600">Game UI placeholder (Lane B).</p>
    </main>
  );
}
