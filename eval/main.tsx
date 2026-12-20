import { StrictMode } from "react";

import { createRoot } from "react-dom/client";

import "../src/styles/global.css";
import "../src/styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <h1>Run Viewer</h1>
  </StrictMode>
);
