import "@fontsource-variable/fredoka";
import "@fontsource-variable/outfit";
import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
const notice = document.createElement("div");
notice.setAttribute("role", "status");
notice.style.cssText =
  "position:sticky;top:0;background:#ffda43;text-align:center;padding:10px;z-index:9999;color:#10283a";
document.body.prepend(notice);
function updateNetwork() {
  notice.hidden = navigator.onLine;
  notice.textContent = navigator.onLine
    ? ""
    : "Offline · Reconnect before saving family records.";
}
window.addEventListener("online", updateNetwork);
window.addEventListener("offline", updateNetwork);
updateNetwork();
