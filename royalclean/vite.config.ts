import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/",
  server: { host: "0.0.0.0", port: 3000, strictPort: true, allowedHosts: true, proxy: { "/__analyzer-sandbox": { target: "http://127.0.0.1:54330", changeOrigin: true, rewrite: path => path.replace(/^\/__analyzer-sandbox/, "") } } },
  build: { outDir: "dist", assetsDir: "assets" },
});
