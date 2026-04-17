import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Trophy, Wallet, Users, CheckCircle2, Zap } from "lucide-react";

const HERO_IMG =
  "https://images.unsplash.com/photo-1765635648081-73f1e9e2189a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxOTF8MHwxfHNlYXJjaHwzfHxraWQlMjBzdXBlcmhlcm98ZW58MHx8fHwxNzc2NDUyNTE0fDA&ixlib=rb-4.1.0&q=85";
const COIN_IMG =
  "https://images.unsplash.com/photo-1691404819847-dab7d769aca7?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzd8MHwxfHNlYXJjaHwyfHxnb2xkJTIwY29pbiUyMDNkfGVufDB8fHx8MTc3NjQ1MjUxNHww&ixlib=rb-4.1.0&q=85";
const HIGH_FIVE =
  "https://images.unsplash.com/photo-1756982784534-ff7ba8b6daab?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NjZ8MHwxfHNlYXJjaHwzfHxwYXJlbnQlMjBhbmQlMjBraWQlMjBoaWdoJTIwZml2ZXxlbnwwfHx8fDE3NzY0NTI1MDd8MA&ixlib=rb-4.1.0&q=85";

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      {/* NAV */}
      <header
        data-testid="landing-header"
        className="sticky top-0 z-50 border-b border-slate-100 bg-white/70 backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 md:px-12">
          <Link to="/" className="flex items-center gap-2" data-testid="brand-logo">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Zap className="h-5 w-5" />
            </div>
            <span className="font-play text-2xl font-bold tracking-tight">KidCapital</span>
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <a href="#how" className="text-sm font-medium text-slate-600 hover:text-slate-900">How it works</a>
            <a href="#metrics" className="text-sm font-medium text-slate-600 hover:text-slate-900">Metrics</a>
            <a href="#pricing" className="text-sm font-medium text-slate-600 hover:text-slate-900">For kids</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login/kid">
              <Button variant="ghost" className="rounded-full" data-testid="nav-kid-login">
                Kid login
              </Button>
            </Link>
            <Link to="/login/parent">
              <Button variant="outline" className="rounded-full" data-testid="nav-parent-login">
                Parent login
              </Button>
            </Link>
            <Link to="/register/parent">
              <Button
                className="rounded-full bg-slate-900 text-white hover:bg-slate-800"
                data-testid="nav-get-started"
              >
                Get started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden grid-bg">
        <div className="blob left-[-120px] top-[-120px] h-[360px] w-[360px] bg-sky-300" />
        <div className="blob right-[-100px] top-[40px] h-[320px] w-[320px] bg-yellow-300" />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 py-20 md:grid-cols-2 md:px-12 md:py-28">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-slate-700 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-yellow-500" />
              Real businesses for real kids
            </div>
            <h1 className="font-play text-5xl font-black leading-[0.95] tracking-tighter text-slate-900 md:text-6xl lg:text-7xl">
              Your kid's first
              <br />
              <span className="bg-gradient-to-br from-sky-500 via-sky-600 to-indigo-600 bg-clip-text text-transparent">
                six-figure lesson.
              </span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
              KidCapital turns your block into a subscription customer base.
              Neighbors sign up for services like trash-take-out; your kid runs the route,
              checks off stops, and watches their profit stack in real time.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register/parent">
                <Button
                  size="lg"
                  className="w-full rounded-full bg-slate-900 px-8 text-base font-semibold text-white hover:bg-slate-800 sm:w-auto"
                  data-testid="hero-get-started"
                >
                  Launch a business
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
              <a href="#how">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full rounded-full border-slate-300 px-8 text-base font-semibold sm:w-auto"
                  data-testid="hero-learn"
                >
                  See how it works
                </Button>
              </a>
            </div>
            <div className="mt-10 flex items-center gap-6 text-xs font-medium text-slate-500">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                No crypto, no games
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Stripe-powered
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Parent supervised
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -left-4 -top-4 z-10 rotate-[-4deg] rounded-3xl border-2 border-slate-900 bg-white px-5 py-4 shadow-[6px_6px_0_0_rgba(15,23,42,1)]">
              <div className="font-play text-xs font-bold uppercase text-slate-500">This week</div>
              <div className="font-play text-3xl font-black text-slate-900">$312.00</div>
              <div className="text-xs text-slate-500">26 active neighbors</div>
            </div>
            <div className="absolute -right-2 bottom-8 z-10 rotate-[3deg] rounded-3xl border-2 border-slate-900 bg-yellow-300 px-5 py-4 shadow-[6px_6px_0_0_rgba(15,23,42,1)]">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                <div className="font-play text-sm font-bold">Route complete badge</div>
              </div>
              <div className="font-play text-xs font-medium text-slate-700">+50 hustle pts</div>
            </div>
            <div className="overflow-hidden rounded-[2rem] border-4 border-slate-900 shadow-[10px_10px_0_0_rgba(15,23,42,1)]">
              <img src={HERO_IMG} alt="Young entrepreneur" className="h-[520px] w-full object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* METRICS STRIP */}
      <section id="metrics" className="border-y border-slate-100 bg-slate-900 text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-6 py-12 md:grid-cols-4 md:px-12">
          {[
            { k: "Avg. weekly MRR", v: "$184" },
            { k: "Stops per hour", v: "11" },
            { k: "Profit margin", v: "78%" },
            { k: "Retention", v: "94%" },
          ].map((m) => (
            <div key={m.k} data-testid={`stat-${m.k}`}>
              <div className="font-pro text-xs uppercase tracking-[0.2em] text-slate-400">{m.k}</div>
              <div className="font-pro text-4xl font-black tracking-tighter md:text-5xl">{m.v}</div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="mx-auto max-w-7xl px-6 py-24 md:px-12 md:py-32">
        <div className="mb-16 max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-sky-600">How it works</div>
          <h2 className="mt-3 font-play text-4xl font-black tracking-tight text-slate-900 md:text-5xl">
            Three steps to a real P&amp;L.
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {[
            {
              n: "01",
              icon: Users,
              t: "Recruit the block",
              d: "Share your kid's signup page. Neighbors subscribe via Stripe for a weekly service — it's a real recurring business.",
            },
            {
              n: "02",
              icon: CheckCircle2,
              t: "Run the route",
              d: "Your kid opens their mobile dashboard and checks off addresses. Earnings tick up live. Badges unlock. Hustle becomes a habit.",
            },
            {
              n: "03",
              icon: Wallet,
              t: "Read the numbers",
              d: "You see gross revenue, fees, equipment, and net profit in your parent dashboard. Teach unit economics with real data.",
            },
          ].map((s) => (
            <div
              key={s.n}
              className="group rounded-2xl border border-slate-100 bg-white p-8 transition-all hover:-translate-y-1 hover:shadow-xl"
              data-testid={`step-${s.n}`}
            >
              <div className="mb-6 font-pro text-sm font-bold tracking-widest text-slate-400">{s.n}</div>
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                <s.icon className="h-6 w-6" />
              </div>
              <h3 className="mb-3 font-play text-2xl font-bold text-slate-900">{s.t}</h3>
              <p className="text-slate-600">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* KID CALLOUT */}
      <section id="pricing" className="bg-slate-50">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 py-24 md:grid-cols-2 md:px-12">
          <div className="relative">
            <img
              src={HIGH_FIVE}
              alt="Parent and kid high five"
              className="rounded-[2rem] shadow-xl"
            />
            <img
              src={COIN_IMG}
              alt="Gold coins"
              className="absolute -bottom-8 -right-6 h-32 w-32 rounded-3xl border-4 border-white object-cover shadow-2xl"
            />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-600">Built for ages 8–14</div>
            <h2 className="mt-3 font-play text-4xl font-black tracking-tight text-slate-900 md:text-5xl">
              A dashboard that feels like a game,
              <br />taught by the numbers.
            </h2>
            <ul className="mt-8 space-y-4">
              {[
                "Tap-to-complete route checklist with bouncy animations",
                "Live earnings counter (Hormozi-style, big and bold)",
                "Daily streaks + route density + $50/day badges",
                "No email needed — parent-created username & PIN",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-slate-700">
                  <CheckCircle2 className="mt-1 h-5 w-5 flex-shrink-0 text-emerald-500" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <Link to="/register/parent">
              <Button
                size="lg"
                className="mt-10 rounded-full bg-slate-900 px-8 text-white hover:bg-slate-800"
                data-testid="cta-start-business"
              >
                Start your kid's business
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-100 bg-white py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 md:flex-row md:px-12">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Zap className="h-4 w-4" />
            </div>
            <span className="font-play text-lg font-bold">KidCapital</span>
          </div>
          <div className="text-xs text-slate-500">© {new Date().getFullYear()} KidCapital. Raising founders, one route at a time.</div>
        </div>
      </footer>
    </div>
  );
}
