import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";

import "./index.css";
import "./styles/docs.css";
import { hydrateThemeStudio } from "./lib/theme-studio";
import { router } from "./router";

hydrateThemeStudio();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
