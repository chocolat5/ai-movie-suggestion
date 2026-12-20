import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { evalApiPlugin } from "./eval/apiPlugin";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), evalApiPlugin()],
  resolve: {
    alias: {
      "@": "/src",
    },
  },
});
