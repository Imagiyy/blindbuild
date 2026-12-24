import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { socket } from "../net/socket.js";

export function Home() {
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    setConnected(socket.connected);
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, []);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 bg-slate-50 text-slate-900">
      <h1 className="text-4xl font-bold">Blind Build</h1>
      <p className="text-slate-600">Say it so they can build it.</p>
      <p className="text-sm font-mono">Socket: {connected ? "connected" : "disconnected"}</p>
      <nav className="flex gap-4 text-sm text-blue-600 underline">
        <Link to="/room/DEMO">Room</Link>
        <Link to="/teacher">Teacher</Link>
        <Link to="/replay/demo">Replay</Link>
      </nav>
    </main>
  );
}
