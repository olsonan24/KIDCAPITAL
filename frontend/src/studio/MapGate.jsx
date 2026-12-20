import { APIProvider } from "@vis.gl/react-google-maps";
import { cloneElement, useEffect, useState } from "react";
import { http } from "@/lib/api";
import { Link } from "react-router-dom";
export default function MapGate({ children }) {
  const [biz, set] = useState(null);
  useEffect(() => {
    http
      .get("/businesses/kid")
      .then((r) => set(r.data || {}))
      .catch(() => set({}));
  }, []);
  if (!biz) return <p>Checking route access…</p>;
  if (!biz.supervised)
    return (
      <p className="p-8">
        Ask a grown-up to turn on supervised jobs.{" "}
        <Link to="/dashboard/kid">Go back</Link>
      </p>
    );
  return biz.maps && process.env.REACT_APP_GOOGLE_MAPS_API_KEY ? (
    <APIProvider apiKey={process.env.REACT_APP_GOOGLE_MAPS_API_KEY}>
      {cloneElement(children, { allowMaps: true })}
    </APIProvider>
  ) : (
    children
  );
}
