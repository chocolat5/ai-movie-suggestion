import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { evalApiPlugin } from "./scripts/evalApiPlugin.ts";

// https://vite.dev/config/
export default defineConfig({
  // evalApiPlugin: dev-only API for the run viewer at /eval.html
  plugins: [react(), evalApiPlugin()],
  resolve: {
    alias: {
      "@": "/src",
    },
  },
});
