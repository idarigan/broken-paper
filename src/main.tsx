import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "dara-ui/style.css";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/newsreader";
import "./styles/theme.css";
import "./styles/magazine.css";
import "./styles/panel.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
