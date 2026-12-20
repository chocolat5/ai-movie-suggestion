import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { evalApiPlugin } from "./eval/apiPlugin.ts";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), evalApiPlugin()],
  resolve: {
    alias: {
      "@": "/src",
    },
  },
});
