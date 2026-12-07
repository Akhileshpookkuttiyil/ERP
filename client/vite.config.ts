import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const serverDir = fileURLToPath(new URL("../server/", import.meta.url));
  const port = process.env.PORT || loadEnv(mode, serverDir, "PORT").PORT || "3000";
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { "/api": { target: `http://127.0.0.1:${port}` } }
    }
  };
});
