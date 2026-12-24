import { useParams } from "react-router-dom";

export function Replay() {
  const { roundId } = useParams();
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-bold">Replay {roundId}</h1>
      <p className="text-slate-600">Replay page placeholder (Lane E).</p>
    </main>
  );
}
