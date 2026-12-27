import { cloneElement, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API } from "../lib/api";

// A static site's fallback can return the home page with HTTP 200.
// Check the service before asking an adult or a child for credentials.
export function AccountGate({ children }) {
  const [family, setFamily] = useState(false);
  const [status, set] = useState("checking");
  useEffect(() => {
    if (status !== "checking") return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 14000);
    fetch(API + "/health", {
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active) setFamily(data?.privateFamily === true);
        if (active) set(data?.status === "ok" ? "ready" : "offline");
      })
      .catch(() => {
        if (active) set("offline");
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [status]);
  if (status === "ready")
    return cloneElement(children, { privateFamily: family });
  return (
    <main className="desk">
      <div className="sheet">
        <Link to="/" className="line">
          <img width="34" src="/logo.svg" alt="" />
          <strong>KidCapital</strong>
        </Link>
        <section className="box pile" role="status">
          {status === "checking" ? (
            <h2>Checking the connection…</h2>
          ) : (
            <>
              <h1>Family accounts are offline</h1>
              <p>
                You can still play and learn. Your account records stay
                separate.
              </p>
              <Link className="act" to="/practice">
                Try the practice shop
              </Link>
              <Link className="light" to="/cashbook">
                Use a cashbook on this device
              </Link>
              <button className="sub" onClick={() => set("checking")}>
                Check again
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
