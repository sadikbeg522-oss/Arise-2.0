import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(<App />);

// Make the app installable + work offline
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js").catch(() => {});
  });
}
// Ask the browser not to wipe saved progress when storage runs low
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
