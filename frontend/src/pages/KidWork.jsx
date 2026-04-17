import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { toPng } from "html-to-image";
import { Map, AdvancedMarker, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { http } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ShiftCard } from "@/components/ShiftCard";
import { Check, Play, Flag, ArrowLeft, Loader2, Trophy, Coins, Clock, TrendingUp, AlertTriangle, Download, Share2 } from "lucide-react";

const MAP_ID = "kidcapital_work_map";
const FALLBACK_CENTER = { lat: 40.7128, lng: -74.006 };

const BADGE_LABEL = {
  route_complete: "🏆 Route Complete!",
  five_star_hustler: "⚡ 5-Stop Hustler!",
  fifty_dollar_day: "💰 $50 Day!",
  speed_demon: "🚀 Speed Demon!",
  quick_start: "👑 Quick Start!",
  door_knocker: "🚪 Door Knocker!",
};

export default function KidWork() {
  const nav = useNavigate();
  const [starting, setStarting] = useState(false);
  const [session, setSession] = useState(null);
  const [route, setRoute] = useState(null);
  const [stops, setStops] = useState([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [userCoords, setUserCoords] = useState(null);
  const [completing, setCompleting] = useState(null);
  const [recap, setRecap] = useState(null);
  const watchId = useRef(null);
  const geocodingLib = useMapsLibrary("geocoding");

  // On mount, check for existing active session
  useEffect(() => {
    (async () => {
      try {
        const { data } = await http.get("/work/active");
        if (data.active) {
          setSession(data.session);
          setRoute(data.route);
          setStops(data.route?.stops || []);
        } else {
          // Auto-start a fresh session
          await startNewSession();
        }
      } catch (e) {
        toast.error("Couldn't check active session");
      }
    })();
    return () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, []);

  // Geocode missing stops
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
          } catch {}
          return s;
        })
      );
      setStops(updated);
    })();
  }, [geocodingLib, stops.length]); // eslint-disable-line

  // Start live GPS tracking + tick timer
  useEffect(() => {
    if (!session || session.ended_at) return;

    if ("geolocation" in navigator && watchId.current == null) {
      watchId.current = navigator.geolocation.watchPosition(
        (p) => setUserCoords({ lat: p.coords.latitude, lng: p.coords.longitude }),
        (err) => console.warn("GPS error", err),
        { enableHighAccuracy: true, maximumAge: 2000 }
      );
    }

    const start = new Date(session.started_at).getTime();
    const tick = () => setElapsedSec(Math.floor((Date.now() - start) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session]);

  const startNewSession = async () => {
    setStarting(true);
    try {
      // Ask for GPS permission upfront
      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (p) => setUserCoords({ lat: p.coords.latitude, lng: p.coords.longitude }),
          () => {},
          { timeout: 4000 }
        );
      }
      const { data } = await http.post("/work/start", { subscription_order: [] });
      setSession({ id: data.session_id, started_at: data.started_at, ended_at: null });
      setRoute(data.route);
      setStops(data.route?.stops || []);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Couldn't start session");
    } finally {
      setStarting(false);
    }
  };

  const nextStop = useMemo(() => stops.find((s) => !s.completed), [stops]);

  const completeStop = async (subId) => {
    setCompleting(subId);
    try {
      const { data } = await http.post(`/work/${session.id}/complete`, {
        subscription_id: subId,
        lat: userCoords?.lat ?? null,
        lng: userCoords?.lng ?? null,
      });
      // Update local state
      setStops((arr) =>
        arr.map((s) => (s.subscription_id === subId ? { ...s, completed: true, completed_at: new Date().toISOString() } : s))
      );
      if (data.new_badges?.length) {
        data.new_badges.forEach((b) => toast.success(BADGE_LABEL[b] || `New badge: ${b}`));
      } else {
        toast.success(`+$${(route?.stops?.find((x) => x.subscription_id === subId)?.weekly_price || 0).toFixed(2)}`);
      }
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Couldn't complete");
    } finally {
      setCompleting(null);
    }
  };

  const endSession = async () => {
    try {
      const { data } = await http.post(`/work/${session.id}/end`);
      // Also get gamification badges for the card
      try {
        const g = await http.get("/gamification/kid");
        data._badges = g.data?.badges || [];
      } catch {}
      setRecap(data);
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Couldn't end");
    }
  };

  if (starting) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  if (recap) return <Recap recap={recap} stops={stops} business={route?.business} />;
  if (!session || !route) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">Loading session…</div>
    );
  }

  const earned = stops.filter((s) => s.completed).reduce((sum, s) => sum + s.weekly_price, 0);
  const total = stops.reduce((sum, s) => sum + s.weekly_price, 0);
  const completedCount = stops.filter((s) => s.completed).length;
  const pct = stops.length === 0 ? 0 : (completedCount / stops.length) * 100;
  const mapsEnabled = Boolean(process.env.REACT_APP_GOOGLE_MAPS_API_KEY);
  const center = userCoords || (nextStop && nextStop.lat != null ? { lat: nextStop.lat, lng: nextStop.lng } : FALLBACK_CENTER);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-emerald-50 via-white to-sky-50 pb-10">
      <div className="relative mx-auto max-w-md px-4 pt-6">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => nav("/dashboard/kid")}
            className="rounded-full"
            data-testid="work-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-xs font-play font-bold text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            LIVE
          </div>
          <KidCapitalLogo size={32} />
        </div>

        {/* Timer + earnings */}
        <div className="kid-card kid-card-green mt-5 p-5 text-center">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="font-play text-xs font-bold uppercase tracking-widest text-slate-500">Earned</div>
              <div
                key={earned}
                className="countup mt-1 font-play text-4xl font-black tracking-tighter text-emerald-600"
                data-testid="work-earned"
              >
                ${earned.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="font-play text-xs font-bold uppercase tracking-widest text-slate-500">Time</div>
              <div className="mt-1 font-play text-4xl font-black tracking-tighter text-slate-900" data-testid="work-timer">
                {fmtTime(elapsedSec)}
              </div>
            </div>
          </div>
          <div className="mt-4">
            <Progress value={pct} className="h-3 rounded-full" />
            <div className="mt-2 font-play text-xs font-bold text-slate-500">
              {completedCount} / {stops.length} stops · ${total.toFixed(2)} possible
            </div>
          </div>
        </div>

        {/* Map */}
        <div className="mt-5 overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm">
          <div className="h-[280px] w-full">
            {mapsEnabled ? (
              <ErrorBoundary fallback={<MapFallback />}>
                <Map
                  mapId={MAP_ID}
                  defaultCenter={center}
                  defaultZoom={15}
                  gestureHandling="greedy"
                  style={{ width: "100%", height: "100%" }}
                >
                  <WorkMarkers stops={stops} userCoords={userCoords} nextStop={nextStop} />
                </Map>
              </ErrorBoundary>
            ) : (
              <MapFallback />
            )}
          </div>
        </div>

        {/* Next stop highlighted */}
        {nextStop && (
          <div className="kid-card kid-card-yellow mt-4 p-4">
            <div className="font-play text-xs font-bold uppercase tracking-widest text-yellow-600">Next stop</div>
            <div className="mt-1 font-play text-xl font-bold text-slate-900">{nextStop.neighbor_name}</div>
            <div className="text-sm text-slate-600">{nextStop.address}</div>
            {nextStop.notes && (
              <div className="mt-2 rounded-lg bg-yellow-100 p-2 text-xs italic text-slate-700">
                🛎️ {nextStop.notes}
              </div>
            )}
            <Button
              onClick={() => completeStop(nextStop.subscription_id)}
              disabled={completing === nextStop.subscription_id}
              className="mt-4 h-14 w-full rounded-full bg-emerald-500 font-play text-lg font-bold text-white shadow-[0_6px_0_0_rgba(16,185,129,0.7)] hover:bg-emerald-600 active:translate-y-1 active:shadow-[0_2px_0_0_rgba(16,185,129,0.7)]"
              data-testid={`work-complete-${nextStop.subscription_id}`}
            >
              <Check className="mr-2 h-6 w-6" />
              {completing === nextStop.subscription_id ? "Saving…" : `Done — +$${nextStop.weekly_price.toFixed(2)}`}
            </Button>
          </div>
        )}

        {/* All stops list */}
        <div className="mt-5 space-y-2">
          {stops.map((s, i) => (
            <div
              key={s.subscription_id}
              className={`kid-card flex items-center gap-3 p-3 ${s.completed ? "opacity-60" : ""}`}
              data-testid={`work-stop-${s.subscription_id}`}
            >
              <div
                className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl font-play text-sm font-black ${
                  s.completed ? "bg-emerald-400 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {s.completed ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              <div className="min-w-0 flex-1">
                <div className={`font-play text-sm font-bold ${s.completed ? "text-slate-500 line-through" : "text-slate-900"}`}>
                  {s.neighbor_name}
                </div>
                <div className="truncate text-[11px] text-slate-500">{s.address}</div>
              </div>
              {!s.completed && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => completeStop(s.subscription_id)}
                  disabled={completing === s.subscription_id}
                  className="h-8 rounded-full font-play text-xs"
                  data-testid={`work-list-complete-${s.subscription_id}`}
                >
                  Done
                </Button>
              )}
            </div>
          ))}
        </div>

        {/* End session */}
        <Button
          onClick={endSession}
          className="mt-6 h-14 w-full rounded-full bg-slate-900 font-play text-base font-bold text-white hover:bg-slate-800"
          data-testid="work-end-btn"
        >
          <Flag className="mr-2 h-5 w-5" />
          End work session
        </Button>
      </div>
    </div>
  );
}

function WorkMarkers({ stops, userCoords, nextStop }) {
  const map = useMap();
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
    if (any) map.fitBounds(bounds, 80);
  }, [map, stops, userCoords]);

  return (
    <>
      {userCoords && (
        <AdvancedMarker position={userCoords}>
          <div className="flex h-5 w-5 items-center justify-center">
            <div className="absolute h-5 w-5 animate-ping rounded-full bg-sky-500 opacity-60" />
            <div className="relative h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-600 shadow" />
          </div>
        </AdvancedMarker>
      )}
      {stops.map((s, i) =>
        s.lat == null || s.lng == null ? null : (
          <AdvancedMarker key={s.subscription_id} position={{ lat: s.lat, lng: s.lng }}>
            <div
              className={`flex items-center justify-center rounded-full border-2 border-white font-play font-black text-white shadow-lg ${
                s.completed
                  ? "h-9 w-9 bg-emerald-500 text-sm"
                  : s.subscription_id === nextStop?.subscription_id
                    ? "h-11 w-11 bg-amber-500 text-base ring-4 ring-amber-300/60"
                    : "h-8 w-8 bg-slate-400 text-xs"
              }`}
            >
              {s.completed ? "✓" : i + 1}
            </div>
          </AdvancedMarker>
        )
      )}
    </>
  );
}

function MapFallback() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-emerald-50 to-sky-50 p-6 text-center">
      <AlertTriangle className="h-6 w-6 text-yellow-500" />
      <div className="font-play text-sm font-bold text-slate-700">Map needs Google billing</div>
      <p className="max-w-[80%] text-xs text-slate-500">
        Session is running — scroll down to check off stops.
      </p>
    </div>
  );
}

function Recap({ recap, stops, business }) {
  const nav = useNavigate();
  const cardRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        backgroundColor: "transparent",
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `kidcapital-shift-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Saved! Share it on socials 📲");
    } catch (e) {
      toast.error("Couldn't export card");
    } finally {
      setDownloading(false);
    }
  };

  const nativeShare = async () => {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], "kidcapital-shift.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${business?.kid_name || "Kid"}'s shift`,
          text: `Just crushed a shift with ${business?.name || "my business"}!`,
        });
      } else {
        await download();
      }
    } catch (e) {
      if (e?.name !== "AbortError") await download();
    }
  };

  const badges = recap?._badges || [];

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-yellow-50 via-white to-emerald-50">
      <div className="blob left-[-60px] top-[100px] h-[260px] w-[260px] bg-yellow-300" />
      <div className="blob right-[-60px] bottom-[100px] h-[240px] w-[240px] bg-emerald-300" />
      <div className="relative mx-auto max-w-md px-4 py-10">
        <div className="text-center">
          <div className="pop mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-yellow-400 shadow-[6px_6px_0_0_rgba(15,23,42,0.15)]">
            <Trophy className="h-12 w-12 text-slate-900" strokeWidth={2.5} />
          </div>
          <h1 className="mt-5 font-play text-5xl font-black tracking-tight text-slate-900" data-testid="recap-title">
            Shift complete!
          </h1>
          <p className="mt-2 font-play text-lg text-slate-600">That's how you hustle.</p>
        </div>

        <div className="kid-card kid-card-yellow mt-8 p-6 text-center">
          <div className="font-play text-xs font-bold uppercase tracking-widest text-slate-500">You made</div>
          <div className="mt-1 font-play text-6xl font-black tracking-tighter text-emerald-600" data-testid="recap-earned">
            ${recap.total_earned.toFixed(2)}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <RecapStat icon={Clock} label="Time" value={fmtTime(recap.duration_seconds)} />
          <RecapStat icon={Check} label="Stops" value={`${recap.completed_count} / ${recap.total_count}`} />
          <RecapStat icon={Coins} label="Per stop" value={`~${Math.round(recap.avg_seconds_per_stop)}s`} />
          <RecapStat icon={TrendingUp} label="Hourly" value={`$${recap.hourly_rate.toFixed(2)}/hr`} />
        </div>

        {/* Shareable card (hidden off-screen, captured via ref) */}
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="font-play text-sm font-bold uppercase tracking-widest text-slate-600">
              📣 Share your brag
            </div>
          </div>
          <div className="overflow-hidden rounded-3xl bg-white p-4 shadow-sm">
            <div className="mx-auto" style={{ maxWidth: 540 }}>
              <div className="origin-top-left scale-[0.65] sm:scale-[0.8]" style={{ transformOrigin: "top left" }}>
                <ShiftCard
                  ref={cardRef}
                  kidName={business?.kid_name || "Founder"}
                  businessName={business?.name || "My Business"}
                  recap={recap}
                  badges={badges}
                />
              </div>
              <div className="h-[220px] sm:h-0" />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              onClick={nativeShare}
              className="h-12 rounded-full bg-sky-500 font-play text-sm font-bold text-white shadow-[0_4px_0_0_rgba(14,165,233,0.7)] hover:bg-sky-600"
              data-testid="recap-share"
            >
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </Button>
            <Button
              onClick={download}
              disabled={downloading}
              variant="outline"
              className="h-12 rounded-full font-play text-sm font-bold"
              data-testid="recap-download"
            >
              <Download className="mr-2 h-4 w-4" />
              {downloading ? "…" : "Download PNG"}
            </Button>
          </div>
        </div>

        <Button
          onClick={() => nav("/dashboard/kid")}
          className="mt-8 h-14 w-full rounded-full bg-slate-900 font-play text-base font-bold text-white hover:bg-slate-800"
          data-testid="recap-home"
        >
          Back to dashboard
        </Button>
      </div>
    </div>
  );
}

function RecapStat({ icon: Icon, label, value }) {
  return (
    <div className="kid-card p-4 text-center">
      <Icon className="mx-auto h-5 w-5 text-slate-600" />
      <div className="mt-1 font-play text-xl font-black text-slate-900">{value}</div>
      <div className="font-play text-[10px] font-semibold uppercase tracking-widest text-slate-500">{label}</div>
    </div>
  );
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
