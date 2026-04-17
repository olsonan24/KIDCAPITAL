import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import {
  LogOut,
  Flame,
  Trophy,
  Coins,
  Target,
  DoorOpen,
  MapPin,
  Play,
  PartyPopper,
  Zap as Bolt,
  Crown,
} from "lucide-react";

const BADGE_META = {
  route_complete: { label: "Route Complete", icon: Trophy, color: "bg-yellow-400" },
  five_star_hustler: { label: "5-Stop Hustler", icon: Bolt, color: "bg-sky-400" },
  fifty_dollar_day: { label: "$50 Day", icon: Coins, color: "bg-emerald-400" },
  door_knocker: { label: "Door Knocker", icon: DoorOpen, color: "bg-rose-400" },
  speed_demon: { label: "Speed Demon", icon: Bolt, color: "bg-violet-400" },
  quick_start: { label: "Quick Start", icon: Crown, color: "bg-amber-400" },
};

export default function KidDashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [route, setRoute] = useState(null);
  const [gami, setGami] = useState(null);
  const [activeSession, setActiveSession] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    try {
      const [r, g, w] = await Promise.all([
        http.get("/routes/today"),
        http.get("/gamification/kid"),
        http.get("/work/active"),
      ]);
      setRoute(r.data);
      setGami(g.data);
      setActiveSession(!!w.data?.active);
    } catch {
      toast.error("Couldn't load your dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const onLogout = () => {
    logout();
    nav("/");
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center font-play text-slate-500">Loading…</div>;
  }
  if (!route) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center font-play text-slate-600">
        No business yet. Ask your parent to set one up!
      </div>
    );
  }

  const pct = route.total_count === 0 ? 0 : (route.completed_count / route.total_count) * 100;
  const pendingStops = route.total_count - route.completed_count;

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-sky-50 via-white to-yellow-50 pb-24">
      <div className="blob left-[-60px] top-[120px] h-[260px] w-[260px] bg-sky-300" />
      <div className="blob right-[-80px] top-[380px] h-[240px] w-[240px] bg-yellow-300" />

      <div className="relative mx-auto max-w-md px-4 pt-6">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <KidCapitalLogo size={44} />
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-slate-500">Hey {user.name.split(" ")[0]}</div>
              <div className="font-play text-xl font-bold text-slate-900">{route.business.name}</div>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onLogout} className="rounded-full" data-testid="kid-logout">
            <LogOut className="h-5 w-5" />
          </Button>
        </div>

        {/* Big earnings card */}
        <div className="kid-card mt-6 p-6 text-center">
          <div className="font-play text-xs font-semibold uppercase tracking-widest text-slate-500">Earned today</div>
          <div
            key={route.total_earned}
            className="countup mt-2 font-play text-6xl font-black tracking-tighter text-slate-900"
            data-testid="kid-earnings"
          >
            ${route.total_earned.toFixed(2)}
          </div>
          <div className="mt-1 font-play text-sm text-slate-500">
            of ${route.total_possible.toFixed(2)} possible
          </div>
          <div className="mt-4">
            <Progress value={pct} className="h-3 rounded-full" />
            <div className="mt-2 font-play text-xs font-bold text-slate-500">
              {route.completed_count} / {route.total_count} stops done
            </div>
          </div>
        </div>

        {/* Action cards — the main hub */}
        <div className="mt-6 space-y-3">
          {activeSession && (
            <ActionCard
              onClick={() => nav("/kid/work")}
              testId="resume-work-btn"
              title="Resume your work"
              subtitle="You've got a session running"
              icon={Play}
              accent="bg-emerald-400"
              shadow="kid-card-green"
              cta="Jump back in →"
              urgent
            />
          )}
          <ActionCard
            onClick={() => nav("/kid/canvass")}
            testId="canvass-btn"
            title="Knock doors"
            subtitle="Sign up new neighbors for $2/wk"
            icon={DoorOpen}
            accent="bg-rose-400"
            shadow="kid-card-coral"
            cta="Start canvassing →"
          />
          <ActionCard
            onClick={() => nav("/kid/route")}
            testId="route-btn"
            title="Plan my route"
            subtitle={`${pendingStops} stop${pendingStops === 1 ? "" : "s"} to go · map view`}
            icon={MapPin}
            accent="bg-sky-400"
            shadow=""
            cta="Build smart route →"
          />
          {!activeSession && (
            <ActionCard
              onClick={() => nav("/kid/work")}
              testId="work-btn"
              title="Start work"
              subtitle="Live timer, GPS tracking, live earnings"
              icon={Play}
              accent="bg-yellow-400"
              shadow="kid-card-yellow"
              cta="Go time! →"
            />
          )}
        </div>

        {/* Streak + stats strip */}
        {gami && (
          <div className="mt-6 grid grid-cols-3 gap-3">
            <MiniStat icon={Flame} label="Streak" value={`${gami.streak_days}d`} color="kid-card-coral" />
            <MiniStat icon={Target} label="Stops" value={gami.total_stops_done} color="kid-card-yellow" />
            <MiniStat icon={Coins} label="Total" value={`$${gami.total_earned.toFixed(0)}`} color="kid-card-green" />
          </div>
        )}

        {/* Badges */}
        {gami?.badges?.length > 0 && (
          <div className="mt-6">
            <div className="mb-3 flex items-center gap-2 font-play text-sm font-bold uppercase tracking-widest text-slate-600">
              <PartyPopper className="h-4 w-4" />
              Badges
            </div>
            <div className="flex flex-wrap gap-2">
              {gami.badges.map((b) => {
                const meta = BADGE_META[b] || { label: b, icon: Trophy, color: "bg-slate-400" };
                const Icon = meta.icon;
                return (
                  <div
                    key={b}
                    className={`pop flex items-center gap-2 rounded-full px-4 py-2 text-white ${meta.color}`}
                    data-testid={`badge-${b}`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="font-play text-sm font-bold">{meta.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ActionCard({ onClick, testId, title, subtitle, icon: Icon, accent, shadow, cta, urgent }) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      className={`kid-card ${shadow} flex w-full items-center gap-4 p-5 text-left transition ${
        urgent ? "ring-4 ring-emerald-300 ring-offset-2" : ""
      }`}
    >
      <div className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl text-slate-900 ${accent}`}>
        <Icon className="h-7 w-7" strokeWidth={2.5} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-play text-lg font-bold text-slate-900">{title}</div>
        <div className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</div>
      </div>
      <div className="font-play text-xs font-bold text-slate-400">{cta}</div>
    </button>
  );
}

function MiniStat({ icon: Icon, label, value, color }) {
  return (
    <div className={`kid-card ${color} flex flex-col items-center p-3 text-center`}>
      <Icon className="h-5 w-5 text-slate-700" />
      <div className="mt-1 font-play text-xl font-black text-slate-900">{value}</div>
      <div className="font-play text-[10px] font-semibold uppercase tracking-widest text-slate-500">{label}</div>
    </div>
  );
}
