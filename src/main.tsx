import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-500.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/newsreader/latin-400.css";
import "@fontsource/newsreader/latin-500.css";
import "@fontsource/newsreader/latin-600.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/noto-sans-oriya/oriya-400.css";
import "@fontsource/noto-sans-oriya/oriya-500.css";
import "@fontsource/noto-sans-oriya/oriya-600.css";
import "katex/dist/katex.min.css";
import "./index.css";
import App from "./App";
import { applyConsentPreferences, readStoredConsent } from "./lib/consentManager";

applyConsentPreferences(readStoredConsent());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
