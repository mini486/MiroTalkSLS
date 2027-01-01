import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "@fontsource/montserrat/latin-500.css";
import "@fontsource/montserrat/latin-600.css";
import "@fontsource/montserrat/latin-700.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./styles.css";
import "./mirotalk.css";
import "./chat-ui-overrides.css";
import "./meeting-stage-overrides.css";

// Keep the app dark by default, regardless of the operating-system theme.
document.documentElement.classList.add("dark");

const router = getRouter();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
