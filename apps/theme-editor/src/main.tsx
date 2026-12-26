// Order matters: the component styles are `var(--zui-*)` pointers that resolve
// only once the token layer exists. Same order as apps/storybook and apps/dashboard.
import "@zevaui/tokens/styles.css";
import "@zevaui/components/styles.css";
import "./app.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html is missing #root");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
