import { forwardRef } from "react";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import { Trophy, Coins, Clock, Check, Flame } from "lucide-react";

/**
 * Branded, square-ish shareable card of a kid's shift results.
 * Designed to be captured with html-to-image and posted to socials.
 * Width ~1080px for 1080x1350 instagram-ish ratio when captured at 1x.
 */
export const ShiftCard = forwardRef(function ShiftCard(
  { kidName, businessName, recap, badges = [] },
  ref
) {
  const m = Math.floor((recap?.duration_seconds || 0) / 60);
  const s = Math.floor((recap?.duration_seconds || 0) % 60);
  return (
    <div
      ref={ref}
      className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-sky-400 via-sky-500 to-indigo-600 p-10 text-white"
      style={{ width: 540, height: 675, fontFamily: "Fredoka, sans-serif" }}
      data-testid="shift-card"
    >
      {/* Bg accents */}
      <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-yellow-300/40 blur-2xl" />
      <div className="absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-rose-300/40 blur-2xl" />

      {/* Header */}
      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <KidCapitalLogo size={44} />
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
              KidCapital
            </div>
            <div className="text-sm font-bold">Shift Report</div>
          </div>
        </div>
        <div className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest">
          {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </div>
      </div>

      {/* Hero */}
      <div className="relative mt-6">
        <div className="text-sm font-semibold uppercase tracking-[0.3em] text-white/70">
          {kidName} just crushed it
        </div>
        <div className="mt-2 text-4xl font-black leading-none tracking-tight">
          {businessName}
        </div>
      </div>

      {/* Big stat */}
      <div className="relative mt-6 rounded-3xl bg-white/10 p-5 backdrop-blur-sm">
        <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/70">
          Job prices · check payments
        </div>
        <div className="mt-1 text-7xl font-black tracking-tighter text-yellow-300">
          ${(recap?.work_value ?? 0).toFixed(2)}
        </div>
        <div className="mt-1 text-sm font-semibold text-white/80">
          in {m}:{s.toString().padStart(2, "0")} minutes
        </div>
      </div>

      {/* Stats row */}
      <div className="relative mt-5 grid grid-cols-3 gap-3">
        <MiniStat icon={Check} label="Stops" value={`${recap?.completed_count ?? 0}/${recap?.total_count ?? 0}`} />
        <MiniStat icon={Clock} label="Per stop" value={`~${Math.round(recap?.avg_seconds_per_stop || 0)}s`} />
        <MiniStat icon={Coins} label="Rate" value={`$${(recap?.estimated_work_value_per_hour || 0).toFixed(0)}/hr`} />
      </div>

      {/* Badges */}
      {badges.length > 0 && (
        <div className="relative mt-5 flex flex-wrap gap-2">
          {badges.slice(0, 4).map((b) => (
            <div
              key={b}
              className="inline-flex items-center gap-1 rounded-full bg-yellow-300 px-3 py-1 text-xs font-bold text-slate-900"
            >
              <Trophy className="h-3 w-3" /> {b.replace(/_/g, " ")}
            </div>
          ))}
        </div>
      )}

      {/* Watermark / CTA */}
      <div className="absolute bottom-5 left-10 right-10 flex items-center justify-between border-t border-white/20 pt-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80">
        <span>Raising founders</span>
        <span className="inline-flex items-center gap-1">
          <Flame className="h-3 w-3" /> kidcapital.app
        </span>
      </div>
    </div>
  );
});

function MiniStat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur-sm">
      <Icon className="mx-auto h-4 w-4 text-white/80" />
      <div className="mt-1 text-lg font-black leading-none tracking-tighter">{value}</div>
      <div className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/70">{label}</div>
    </div>
  );
}

export default ShiftCard;
