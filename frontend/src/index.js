import "@fontsource-variable/fredoka";
import "@fontsource-variable/outfit";
import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";

function Offline() {
  const [offline, set] = React.useState(!navigator.onLine);
  React.useEffect(() => {
    const check = () => set(!navigator.onLine);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, []);
  return offline ? (
    <div className="offline-ribbon" role="status">
      Offline · Practice works here. Keep unsaved forms open and retry after
      reconnecting.
    </div>
  ) : null;
}
if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register("/learn-worker.js", { updateViaCache: "none" })
      .catch(() => {}),
  );
}
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <Offline />
    <App />
  </React.StrictMode>,
);
