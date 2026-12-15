import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const backend = "http://localhost:8080";
const httpRoutes = ["/download", "/delete", "/addFile", "/removeFile", "/log"];

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    rolldownOptions: {
      output: {
        entryFileNames: "bundle.js",
        chunkFileNames: "[name].js",
        assetFileNames: "[name].[ext]",
      },
    },
  },
  server: {
    // Forward API and websocket calls to the Go backend during `npm run dev`.
    proxy: {
      ...Object.fromEntries(httpRoutes.map((route) => [route, backend])),
      "/tail": { target: backend, ws: true },
      "/state": { target: backend, ws: true },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.{spec,test}.{ts,tsx}"],
  },
});
