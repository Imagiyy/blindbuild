import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const serverPort = Number(process.env.PORT ?? 3000);
const serverOrigin = `http://localhost:${serverPort}`;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: serverOrigin,
        changeOrigin: true,
      },
      "/socket.io": {
        target: serverOrigin,
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
