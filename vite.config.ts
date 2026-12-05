import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Khi phát triển: API chạy ở cổng 8000 (uvicorn ose_shas.api.app:app)
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8000" } },
  build: { outDir: "dist", sourcemap: false },
});
