import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Check, LogOut, Flame, Trophy, Zap as Bolt, Coins, Target, PartyPopper } from "lucide-react";

const BADGE_META = {
  route_complete: { label: "Route Complete", icon: Trophy, color: "bg-yellow-400" },
  five_star_hustler: { label: "5-Stop Hustler", icon: Bolt, color: "bg-sky-400" },
  fifty_dollar_day: { label: "$50 Day", icon: Coins, color: "bg-emerald-400" },
};

export default function KidDashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [route, setRoute] = useState(null);
  const [gami, setGami] = useState(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(null);

  const loadAll = async () => {
    try {
      const [r, g] = await Promise.all([http.get("/routes/today"), http.get("/gamification/kid")]);
      setRoute(r.data);
      setGami(g.data);
    } catch (e) {
      toast.error("Couldn't load your route");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const completeStop = async (subId) => {
    setCompleting(subId);
    try {
      const { data } = await http.post("/routes/today/complete", { subscription_id: subId });
      if (data.new_badges?.length) {
        data.new_badges.forEach((b) => toast.success(`🏆 New badge: ${BADGE_META[b]?.label || b}!`));
      }
      loadAll();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Couldn't mark done");
    } finally {
      setCompleting(null);
    }
  };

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

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-sky-50 via-white to-yellow-50">
      <div className="blob left-[-60px] top-[120px] h-[260px] w-[260px] bg-sky-300" />
      <div className="blob right-[-80px] top-[380px] h-[240px] w-[240px] bg-yellow-300" />

      <div className="relative mx-auto max-w-md px-4 pb-32 pt-6">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-500">Hey {user.name.split(" ")[0]}</div>
            <div className="font-play text-2xl font-bold text-slate-900">{route.business.name}</div>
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

        {/* Streak + stats strip */}
        {gami && (
          <div className="mt-4 grid grid-cols-3 gap-3">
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
              Badges earned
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

        {/* Route */}
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="font-play text-lg font-bold text-slate-900">Today's route</div>
            <div className="font-play text-xs text-slate-500">{route.date}</div>
          </div>
          {route.stops.length === 0 ? (
            <div className="kid-card p-8 text-center">
              <div className="font-play text-xl font-bold">No neighbors yet!</div>
              <p className="mt-2 text-sm text-slate-500">Ask your parent to share the signup link.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {route.stops.map((s, i) => (
                <StopCard
                  key={s.subscription_id}
                  s={s}
                  idx={i}
                  onComplete={() => completeStop(s.subscription_id)}
                  disabled={completing === s.subscription_id}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StopCard({ s, idx, onComplete, disabled }) {
  const done = s.completed;
  return (
    <div
      className={`kid-card flex items-center gap-3 p-4 ${done ? "opacity-70" : ""}`}
      data-testid={`stop-${s.subscription_id}`}
    >
      <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl font-play font-black ${
        done ? "bg-emerald-400 text-white" : "bg-slate-100 text-slate-500"
      }`}>
        {done ? <Check className="h-5 w-5" /> : idx + 1}
      </div>
      <div className="min-w-0 flex-1">
        <div className={`font-play text-base font-bold ${done ? "line-through text-slate-500" : "text-slate-900"}`}>
          {s.neighbor_name}
        </div>
        <div className="truncate text-xs text-slate-500">{s.address}</div>
        {s.notes && <div className="mt-0.5 truncate text-xs italic text-slate-400">Note: {s.notes}</div>}
      </div>
      <div className="flex flex-col items-end gap-2">
        <div className="font-play text-sm font-bold text-slate-900">+${s.weekly_price.toFixed(2)}</div>
        {!done && (
          <Button
            onClick={onComplete}
            disabled={disabled}
            size="sm"
            className="h-9 rounded-full bg-sky-500 px-4 font-play text-xs font-bold text-white shadow-[0_3px_0_0_rgba(14,165,233,0.7)] hover:bg-sky-600 active:translate-y-0.5 active:shadow-[0_1px_0_0_rgba(14,165,233,0.7)]"
            data-testid={`complete-${s.subscription_id}`}
          >
            {disabled ? "…" : "Done!"}
          </Button>
        )}
      </div>
    </div>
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
