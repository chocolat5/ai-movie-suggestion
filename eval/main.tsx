import { StrictMode } from "react";

import { createRoot } from "react-dom/client";

import { EvalApp } from "./EvalApp";

import "../src/styles/global.css";
import "../src/styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <EvalApp />
  </StrictMode>
);
