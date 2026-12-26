import { errorText } from "@/lib/connection";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Map,
  AdvancedMarker,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { http } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  ArrowLeft,
  Sparkles,
  Play,
  MapPin,
  Loader2,
  AlertTriangle,
} from "lucide-react";

const MAP_ID = "kidcapital_map";
const FALLBACK_CENTER = { lat: 40.7128, lng: -74.006 }; // NYC default

export default function KidRoute({ allowMaps = false }) {
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState(null);
  const [stops, setStops] = useState([]); // enriched with lat/lng once geocoded
  const [optimized, setOptimized] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [totalMeters, setTotalMeters] = useState(null);
  const [totalSeconds, setTotalSeconds] = useState(null);
  const [encodedPath, setEncodedPath] = useState(null);
  const [userCoords, setUserCoords] = useState(null);

  const geocodingLib = useMapsLibrary("geocoding");
  const routesLib = useMapsLibrary("routes");

  useEffect(() => {
    http
      .get("/routes/today")
      .then(({ data }) => {
        setRoute(data);
        setStops(
          (data.stops || []).map((s) => ({
            ...s,
            lat: s.lat ?? null,
            lng: s.lng ?? null,
          })),
        );
      })
      .catch(() => toast.error("Couldn't load route"))
      .finally(() => setLoading(false));
  }, [allowMaps]);

  // Geocode any stops that don't have lat/lng
  useEffect(() => {
    if (!geocodingLib || !stops.length) return;
    const missing = stops.filter((s) => s.lat == null || s.lng == null);
    if (!missing.length) return;
    const geocoder = new geocodingLib.Geocoder();
    (async () => {
      const updated = await Promise.all(
        stops.map(async (s) => {
          if (s.lat != null && s.lng != null) return s;
          try {
            const res = await geocoder.geocode({ address: s.address });
            if (res.results?.[0]?.geometry?.location) {
              const loc = res.results[0].geometry.location;
              return { ...s, lat: loc.lat(), lng: loc.lng() };
            }
          } catch (e) {}
          return s;
        }),
      );
      setStops(updated);
    })();
  }, [geocodingLib, stops.length]); // eslint-disable-line

  const pendingStops = useMemo(
    () => stops.filter((s) => !s.completed && s.lat != null && s.lng != null),
    [stops],
  );
  const center = useMemo(() => {
    if (userCoords) return userCoords;
    if (pendingStops[0])
      return { lat: pendingStops[0].lat, lng: pendingStops[0].lng };
    return FALLBACK_CENTER;
  }, [userCoords, pendingStops]);

  const optimizeRoute = async () => {
    if (!routesLib || pendingStops.length < 2) {
      toast.info("Add at least 2 stops to optimize");
      return;
    }
    setOptimizing(true);
    try {
      const ds = new routesLib.DirectionsService();
      const origin = userCoords || {
        lat: pendingStops[0].lat,
        lng: pendingStops[0].lng,
      };
      const destination = {
        lat: pendingStops[pendingStops.length - 1].lat,
        lng: pendingStops[pendingStops.length - 1].lng,
      };
      const waypoints = pendingStops.slice(userCoords ? 0 : 1, -1).map((s) => ({
        location: { lat: s.lat, lng: s.lng },
        stopover: true,
      }));
      const result = await ds.route({
        origin,
        destination,
        waypoints: waypoints.length ? waypoints : undefined,
        travelMode: "WALKING",
        optimizeWaypoints: true,
      });
      const leg = result.routes[0].legs;
      const meters = leg.reduce((sum, l) => sum + l.distance.value, 0);
      const secs = leg.reduce((sum, l) => sum + l.duration.value, 0);
      setTotalMeters(meters);
      setTotalSeconds(secs);
      setEncodedPath(result.routes[0].overview_polyline);

      // Reorder stops according to waypoint_order
      const order = result.routes[0].waypoint_order || [];
      const reorderedPending = [
        ...(userCoords ? [] : [pendingStops[0]]),
        ...order.map((i) => pendingStops[i + (userCoords ? 0 : 1)]),
        pendingStops[pendingStops.length - 1],
      ];
      const completed = stops.filter((s) => s.completed);
      const others = stops.filter(
        (s) => !s.completed && (s.lat == null || s.lng == null),
      );
      setStops([...completed, ...reorderedPending, ...others]);
      setOptimized(true);
      toast.success(
        `Route optimized — ${(meters / 1000).toFixed(2)} km, ~${Math.round(secs / 60)} min walking`,
      );
    } catch (e) {
      toast.error("Couldn't optimize: " + (e.message || "unknown error"));
    } finally {
      setOptimizing(false);
    }
  };

  const startWork = async () => {
    const ids = stops.filter((s) => !s.completed).map((s) => s.subscription_id);
    try {
      await http.post("/work/start", { subscription_order: ids });
      nav("/kid/work");
    } catch (e) {
      toast.error(errorText(e, "Couldn't start"));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sky-500" />
      </div>
    );
  }

  if (!route)
    return (
      <main className="desk">
        <div className="sheet">
          <div className="box pile" role="alert">
            <h2>Couldn’t load this route.</h2>
            <button className="act" onClick={() => window.location.reload()}>
              Try again
            </button>
            <button className="sub" onClick={() => nav("/dashboard/kid")}>
              Back to Today
            </button>
          </div>
        </div>
      </main>
    );
  const mapsEnabled =
    allowMaps && Boolean(process.env.REACT_APP_GOOGLE_MAPS_API_KEY);

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 pb-10">
      <div className="relative mx-auto max-w-md px-4 pt-6">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => nav("/dashboard/kid")}
            className="rounded-full"
            data-testid="route-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <KidCapitalLogo size={36} />
          <div className="w-10" />
        </div>

        <div className="mt-4 text-center">
          <h1 className="font-play text-3xl font-black tracking-tight text-slate-900">
            My route
          </h1>
          <p className="mt-1 font-play text-sm text-slate-500">
            {stops.length} stop{stops.length === 1 ? "" : "s"} ·{" "}
            {pendingStops.length} to go
          </p>
        </div>

        {/* Map */}
        <div className="mt-5 overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-[0_6px_0_0_rgba(56,189,248,0.2)]">
          <div className="h-[360px] w-full">
            {mapsEnabled ? (
              <ErrorBoundary fallback={<MapFallback />}>
                <Map
                  mapId={MAP_ID}
                  defaultCenter={center}
                  defaultZoom={14}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  style={{ width: "100%", height: "100%" }}
                >
                  <StopMarkers
                    stops={stops}
                    userCoords={userCoords}
                    encodedPath={encodedPath}
                  />
                </Map>
              </ErrorBoundary>
            ) : (
              <MapFallback />
            )}
          </div>
        </div>

        {/* Stats strip */}
        {optimized && (
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white p-3 shadow-sm">
            <Stat
              label="Distance"
              value={`${(totalMeters / 1000).toFixed(2)} km`}
            />
            <Stat
              label="Walking"
              value={`${Math.round(totalSeconds / 60)} min`}
            />
            <Stat
              label="Job prices"
              value={`$${pendingStops.reduce((s, x) => s + x.weekly_price, 0).toFixed(2)}`}
            />
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 grid grid-cols-1 gap-3">
          {mapsEnabled && "geolocation" in navigator && (
            <Button
              className="h-12"
              onClick={() =>
                userCoords
                  ? setUserCoords(null)
                  : navigator.geolocation.getCurrentPosition(
                      (p) =>
                        setUserCoords({
                          lat: p.coords.latitude,
                          lng: p.coords.longitude,
                        }),
                      () => toast.info("Start from the first job instead."),
                      { timeout: 5000 },
                    )
              }
            >
              {userCoords
                ? "Forget my starting point"
                : "Use my location once with a grown-up"}
            </Button>
          )}
          {mapsEnabled && (
            <Button
              onClick={optimizeRoute}
              disabled={optimizing || pendingStops.length < 2}
              className="h-14 rounded-full bg-sky-500 font-play text-base font-bold text-white shadow-[0_6px_0_0_rgba(14,165,233,0.7)] hover:bg-sky-600"
              data-testid="optimize-btn"
            >
              {optimizing ? (
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-5 w-5" />
              )}
              {optimized ? "Re-optimize route" : "Optimize with Google"}
            </Button>
          )}
          <Button
            onClick={startWork}
            disabled={!stops.some((s) => !s.completed)}
            className="h-14 rounded-full bg-emerald-500 font-play text-base font-bold text-white shadow-[0_6px_0_0_rgba(16,185,129,0.7)] hover:bg-emerald-600"
            data-testid="start-work-btn"
          >
            <Play className="mr-2 h-5 w-5" />
            Start Work
          </Button>
        </div>

        {/* Ordered list */}
        <div className="mt-6 space-y-2">
          {stops.map((s, i) => (
            <div
              key={s.subscription_id}
              className={`kid-card flex items-center gap-3 p-3 ${s.completed ? "opacity-60" : ""}`}
              data-testid={`route-stop-${s.subscription_id}`}
            >
              <div
                className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl font-play text-sm font-black ${
                  s.completed
                    ? "bg-emerald-400 text-white"
                    : "bg-sky-100 text-sky-600"
                }`}
              >
                {s.completed ? "✓" : i + 1}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-play text-sm font-bold text-slate-900">
                  {s.neighbor_name}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-slate-500">
                  <MapPin className="h-3 w-3" />
                  <span className="truncate">{s.address}</span>
                </div>
              </div>
              <div className="font-play text-sm font-bold text-slate-900">
                ${s.weekly_price.toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StopMarkers({ stops, userCoords, encodedPath }) {
  const map = useMap();
  const geometryLib = useMapsLibrary("geometry");

  // Fit bounds to stops
  useEffect(() => {
    if (!map) return;
    const bounds = new window.google.maps.LatLngBounds();
    let any = false;
    stops.forEach((s) => {
      if (s.lat != null && s.lng != null) {
        bounds.extend({ lat: s.lat, lng: s.lng });
        any = true;
      }
    });
    if (userCoords) {
      bounds.extend(userCoords);
      any = true;
    }
    if (any) {
      map.fitBounds(bounds, 60);
    }
  }, [map, stops, userCoords]);

  // Draw optimized polyline
  useEffect(() => {
    if (!map || !encodedPath || !geometryLib) return;
    const path = geometryLib.encoding.decodePath(encodedPath);
    const polyline = new window.google.maps.Polyline({
      path,
      geodesic: true,
      strokeColor: "#0EA5E9",
      strokeOpacity: 0.85,
      strokeWeight: 5,
    });
    polyline.setMap(map);
    return () => polyline.setMap(null);
  }, [map, encodedPath, geometryLib]);

  return (
    <>
      {userCoords && (
        <AdvancedMarker position={userCoords}>
          <div className="flex h-4 w-4 items-center justify-center">
            <div className="absolute h-4 w-4 animate-ping rounded-full bg-sky-500 opacity-60" />
            <div className="relative h-3 w-3 rounded-full border-2 border-white bg-sky-600 shadow" />
          </div>
        </AdvancedMarker>
      )}
      {stops.map((s, i) =>
        s.lat == null || s.lng == null ? null : (
          <AdvancedMarker
            key={s.subscription_id}
            position={{ lat: s.lat, lng: s.lng }}
          >
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white font-play text-sm font-black text-white shadow-lg ${
                s.completed ? "bg-emerald-500" : "bg-sky-500"
              }`}
            >
              {s.completed ? "✓" : i + 1}
            </div>
          </AdvancedMarker>
        ),
      )}
    </>
  );
}

function MapFallback() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-sky-50 to-yellow-50 p-6 text-center">
      <AlertTriangle className="h-6 w-6 text-yellow-500" />
      <div className="font-play text-sm font-bold text-slate-700">
        Use the job list
      </div>
      <p className="max-w-[80%] text-xs text-slate-500">
        Use the list below with a grown-up.
      </p>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="text-center">
      <div className="font-play text-[10px] font-semibold uppercase tracking-widest text-slate-400">
        {label}
      </div>
      <div className="font-play text-base font-bold text-slate-900">
        {value}
      </div>
    </div>
  );
}
