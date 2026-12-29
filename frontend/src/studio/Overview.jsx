import { ChildToday, waitingDay } from "./DayCheck";
import { useState, useEffect, useRef } from "react";
import { ArrowRight, Volume2 } from "lucide-react";
import { usd } from "./numbers";
import { Term } from "./Academy";
import { Coaching } from "./Tools";
import { levels } from "./Guide";
import { voice } from "./narration";
const pending = (r) => ["draft", "check", "disputed"].includes(r.status);
export function Overview({ user, b, book, go, adult, send }) {
  const m = book.monthly?.[book.today.slice(0, 7)] || {
    paid: 0,
    cost: 0,
    refund: 0,
    kept: 0,
  };
  const saved = book.total.saved,
    percent = book.goal
      ? Math.min(100, Math.floor((saved * 100) / book.goal))
      : 0;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: b.zone,
    }).format(new Date()),
  );
  const drafts = book.rows.filter(pending);
  const loss = m.kept < 0;
  const review = drafts.some(waitingDay)
    ? "Check your child’s day"
    : "Check a request";
  if (!adult)
    return (
      <>
        <ChildToday {...{ book, user, b, go }} />
        {drafts.some((r) => !waitingDay(r)) && (
          <button className="light" onClick={() => go("Money", "review")}>
            Waiting for your grown-up · See requests
          </button>
        )}
        {b.kid_age_range === "4-7" ? (
          <details className="box">
            <summary>Learn with a grown-up</summary>
            <Coaching {...{ book, b, adult, send }} />
          </details>
        ) : (
          <Coaching {...{ book, b, adult, send }} />
        )}
        <button className="sub" onClick={() => go("Money")}>
          See my records
        </button>
      </>
    );
  const next = drafts.length
    ? review
    : !book.goal
      ? "Set a savings goal"
      : "Practice a money skill";
  return (
    <>
      <section className="box pile overview" data-tour="overview">
        <h2>
          Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}
          {user ? ", " + user.name : ""}!
        </h2>
        <span className="tag">This month · Checked entries</span>
        <div className="tiles">
          {[
            ["Sales", m.paid],
            ["Expenses", m.cost],
            [loss ? "Loss" : "Profit", m.kept],
          ].map(([n, x]) => (
            <div key={n}>
              <Term name={n} />
              <b>{usd(x)}</b>
            </div>
          ))}
        </div>
        {!!m.refund && (
          <small>
            Refunds of {usd(m.refund)} are deducted from sales when calculating
            profit.
          </small>
        )}
        {loss && (
          <p>
            You’re {usd(-m.kept)} away from covering your costs. Do you have
            supplies left for tomorrow?
          </p>
        )}
        {drafts.length > 0 && (
          <button className="act" onClick={() => go("Money", "review")}>
            {review}
            <ArrowRight />
          </button>
        )}
        <button
          className={drafts.length ? "light" : "act"}
          onClick={() => go("Money", "record")}
        >
          Record My Day <ArrowRight />
        </button>
      </section>
      {drafts.length > 0 && (
        <div className="box pile">
          <strong>{drafts.length} waiting for you</strong>
          {drafts.slice(-4).map((r, i) => (
            <p key={i}>
              {r.day} · {r.label || r.kind} · {usd(r.cents)}
            </p>
          ))}
          <small>These will count after you check them.</small>
        </div>
      )}
      <div className="box pile">
        <div className="head">
          <Term name="Savings" />
          <strong>
            {usd(saved)} {book.goal > 0 && "toward " + usd(book.goal)}
          </strong>
        </div>
        {book.goal > 0 && (
          <>
            <progress value={percent} max="100" aria-label="Savings goal" />
            <small>{percent}% complete</small>
          </>
        )}
        {adult && (
          <button className="sub" onClick={() => go("Money", "goal")}>
            {book.goal ? "Update savings" : "Set a savings goal"}
          </button>
        )}
      </div>
      <Coaching {...{ book, b, adult, send }} />
      <section className="box pile">
        <h2>Recent activity</h2>
        {!book.rows.some((r) => r.status === "confirmed") && (
          <p>Your checked sales and expenses will appear here.</p>
        )}
        {book.rows
          .filter((r) => r.status === "confirmed")
          .slice(-4)
          .reverse()
          .map((r, i) => (
            <div className="head" key={i}>
              <span>
                {r.day} · {r.label || r.kind}
              </span>
              <b>{usd(r.cents)}</b>
            </div>
          ))}
        <button className="sub" onClick={() => go("Money")}>
          See my records
        </button>
      </section>
      {!drafts.length && (
        <button
          className="light"
          onClick={() =>
            go(
              adult && (drafts.length || !book.goal) ? "Money" : "Learn",
              drafts.length ? "review" : "goal",
            )
          }
        >
          Next · {adult ? next : "Practice a money skill"}
        </button>
      )}
      {adult && b.kid_id && (
        <section className="box pile">
          <h2>
            {b.avatar} {b.kid_name}’s learning
          </h2>
          <p>
            {levels[b.kid_age_range] || "Independent"} · Skills learned ·{" "}
            {book.child_skills || 0}
          </p>
          <button className="sub" onClick={() => go("Settings")}>
            Adjust learning level
          </button>
        </section>
      )}
      {b.plan && (
        <details className="box">
          <summary>My business plan</summary>
          <p>
            {b.service_type} · {usd(Math.round(b.weekly_price * 100))} per{" "}
            {b.plan.unit}
          </p>
          {b.plan.quantity && <p>Sales target · {b.plan.quantity}</p>}
          {b.plan.supplies && <p>Supplies · {b.plan.supplies}</p>}
          {b.plan.estimate != null && (
            <p>Estimated expenses · {usd(b.plan.estimate)} (planning only)</p>
          )}
          {b.plan.minutes && <p>{b.plan.minutes} minutes per unit</p>}
        </details>
      )}
    </>
  );
}
const artLabels = [
  "Your business",
  "Lemonade · $2 a cup",
  "5 × $2 = $10 in sales",
  "$3 + $2 + $1 = $6 spent",
  "$10 − $6 = $4 profit",
];
const scenes = [
  [
    "🍋",
    "Welcome to KidCapital. Run a business together and discover where the money goes.",
  ],
  [
    "🪧",
    "Pick something to sell, give your business a name and set a price for one item.",
  ],
  [
    "🥤🥤🥤🥤🥤",
    "Record sales when customers pay. Five cups at two dollars each make ten dollars.",
  ],
  [
    "🍋🥤🧂",
    "Record expenses when you pay for supplies. Our lemons, cups and sugar cost six dollars.",
  ],
  [
    "💰",
    "Ten dollars in sales minus six dollars in expenses leaves four dollars in profit.",
  ],
  [
    "",
    "This is your dashboard. Here you see confirmed sales, expenses and profit.",
  ],
  ["", "Tap Money. This is where you record what you sold and what you spent."],
  [
    "",
    "Tap Record My Day to practice. Nothing will be saved in your business.",
  ],
  [
    "",
    "Practice sale. We sold five cups at $2 each. Enter how many cups we sold.",
  ],
  [
    "",
    "Five times $2 makes $10 in sales. Subtract $6 of expenses for a $4 profit. You’re ready!",
  ],
];
export function Tour({ step, set, go, send, intent }) {
  const [qty, enter] = useState(""),
    [saving, wait] = useState(false);
  const panel = useRef(null);
  const [paused, pause] = useState(false);
  const [muted, mute] = useState(false);
  const [art, caption] = scenes[step];
  const sound = useRef(null);
  const [replay, again] = useState(0);
  const [speaking, speakingNow] = useState(false);
  const [unavailable, warn] = useState(false);
  useEffect(() => {
    const target = document.querySelector(
      '[data-tour="' +
        (["overview", "money", "record"][step - 5] || "none") +
        '"]',
    );
    const root = panel.current.closest(".sheet");
    const previous = [];
    for (const el of root.querySelectorAll(
      "button,input,select,summary,a,textarea",
    )) {
      if (!panel.current.contains(el) && el !== target) {
        previous.push(el);
        el.inert = true;
      }
    }
    target?.classList.add("spotlight");
    const focus = step === 6 || step === 7 ? target : panel.current;
    focus?.focus({ preventScroll: true });
    if (target) target.scrollIntoView({ block: "center" });
    else window.scrollTo(0, 0);

    return () => {
      target?.classList.remove("spotlight");
      previous.forEach((el) => (el.inert = false));
    };
  }, [step]);
  useEffect(() => {
    warn(false);
    if (!muted && (!paused || replay)) {
      speakingNow(true);
      sound.current = voice(caption, (reason) => {
        speakingNow(false);
        warn(reason === "unavailable");
      });
    }
    return () => sound.current?.();
  }, [caption, muted, paused, replay]);
  useEffect(() => {
    if (step >= 5 || paused || saving || speaking) return;
    const timer = setTimeout(
      () => set(step + 1),
      muted || unavailable ? 7000 : 1500,
    );
    return () => clearTimeout(timer);
  }, [step, set, paused, saving, muted, unavailable, speaking]);
  async function finish(choice) {
    wait(true);
    if (await send({ op: "tour", choice })) {
      set(null);
      go(intent === "learn" ? "Learn" : intent === "track" ? "Money" : "Today");
    }
    wait(false);
  }
  const spotlight = step >= 5 && step <= 7;
  return (
    <>
      <div className="shade" aria-hidden="true" />
      <section
        className={"tourPanel box pile " + (spotlight ? "tourDock" : "")}
        tabIndex={-1}
        ref={panel}
        aria-label="Business tour"
      >
        <div className="head">
          <strong>
            {step < 5 ? "Welcome" : "Take a Tour"} · {step + 1}/10
          </strong>
          <button
            className="sub"
            disabled={saving}
            onClick={() => finish("skipped")}
          >
            Skip Tour
          </button>
        </div>
        {art && (
          <div
            className="scene"
            key={step}
            style={{ animationPlayState: paused ? "paused" : "running" }}
          >
            <div aria-hidden="true">
              {Array.from(art).map((icon, index) => (
                <span
                  key={index}
                  style={{ animationDelay: index * 0.24 + "s" }}
                >
                  {icon}
                </span>
              ))}
            </div>
            <b>{artLabels[step]}</b>
          </div>
        )}
        <p aria-live="polite">{caption}</p>
        {unavailable && (
          <small>Audio needs an English voice installed on this device.</small>
        )}
        {step < 5 && (
          <div className="head">
            <button
              className="sub"
              onClick={() => {
                again(0);
                pause(!paused);
              }}
            >
              {paused ? "Resume" : "Pause"}
            </button>
            {window.speechSynthesis && (
              <button className="sub" onClick={() => mute(!muted)}>
                {muted ? "Turn on voice" : "Mute"}
              </button>
            )}
          </div>
        )}
        {step === 8 && (
          <label>
            Practice quantity
            <input
              inputMode="numeric"
              value={qty}
              onChange={(e) => enter(e.target.value)}
            />
            {qty && (
              <strong>{qty === "5" ? "$2 × 5 = $10" : "Try five cups."}</strong>
            )}
          </label>
        )}
        <div className="line">
          <button
            className="sub"
            disabled={!step || saving}
            onClick={() => {
              if (step === 7) go("Today");
              set(step - 1);
            }}
          >
            Back
          </button>
          <button
            className="sub"
            onClick={() => {
              if (muted) mute(false);
              again((i) => i + 1);
            }}
          >
            <Volume2 size={18} />
            Replay Audio
          </button>
          {step !== 6 && step !== 7 && (
            <button
              className="act"
              disabled={saving || (step === 8 && qty !== "5")}
              onClick={() => (step === 9 ? finish("complete") : set(step + 1))}
            >
              {step === 9 ? "Finish Tour" : "Continue"}
            </button>
          )}
        </div>
      </section>
    </>
  );
}
