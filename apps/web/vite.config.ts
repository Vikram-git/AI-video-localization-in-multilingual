import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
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
