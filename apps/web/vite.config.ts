import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@linguavid/shared": path.resolve(rootDir, "../../shared/src/index.ts")
    }
  },
  server: {
    host: true,
    port: 5173,
    // true = allow Cloudflare / Dev Tunnel hostnames (Vite blocks unknown Host headers).
    allowedHosts: true,
    // Same-origin /api proxy so Dev Tunnels only need to forward 5173.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
        ws: true
      }
    }
  }
});
