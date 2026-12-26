import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Users, RotateCcw, Lock } from "lucide-react";
import { useAuth } from "@/lib/auth";
import "../studio/stand.css";

import { usd } from "../studio/numbers";
export { usd };
const example = [
  [3000, 2200],
  [2000, 800],
];
export function Game({ days = example, exit }) {
  const [step, set] = useState("pick"),
    [duo, together] = useState(false),
    [votes, vote] = useState([]),
    [answer, pick] = useState(null),
    [trial, tryIt] = useState(null),
    [cup, guess] = useState(null);
  const ref = useRef();
  const custom = days !== example;
  const names = custom ? ["Day one", "Day two"] : ["Saturday", "Sunday"];
  const kept = days.map(([a, b]) => a - b),
    win = kept[0] === kept[1] ? 2 : +(kept[1] > kept[0]);
  const phase = ["pick", "pass", "cost", "show"].includes(step)
    ? 1
    : step === "beat"
      ? 2
      : 3;
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [step]);
  function choose(i) {
    if (step === "pick") {
      vote([...votes, i]);
      set(duo && !votes.length ? "pass" : "cost");
    } else {
      pick(i);
      set("show");
    }
  }
  const reset = () => {
    set("pick");
    together(false);
    vote([]);
    pick(null);
    tryIt(null);
    guess(null);
  };
  return (
    <section ref={ref} tabIndex={-1} className="content" aria-live="polite">
      <div className="meta">
        <span className="steps">
          {[1, 2, 3].map((n) => (
            <i key={n} className={n <= phase ? "on" : ""} />
          ))}
        </span>
        {custom
          ? "Family challenge"
          : duo && step === "pick"
            ? votes.length
              ? "Grown-up’s turn"
              : "Your turn"
            : step === "transfer"
              ? "Bin jobs"
              : "Lemonade stand"}{" "}
        {!custom && (step === "transfer" ? " · bonus" : ` · ${phase} of 3`)}
      </div>
      {step === "pass" && (
        <>
          <h1>Pass the phone.</h1>
          <p>Your choice is hidden. Let a grown-up pick next.</p>
          <button className="primary" onClick={() => set("pick")}>
            Ready to pick <ArrowRight />
          </button>
        </>
      )}
      {["pick", "cost", "show"].includes(step) && (
        <>
          <h1>
            {step === "pick"
              ? "Which day did you keep more money?"
              : step === "cost"
                ? "Which day left more?"
                : win === 2
                  ? "They tied!"
                  : names[win] + " wins!"}
          </h1>
          <p className="intro">
            {step === "pick"
              ? "Pick a day or ask for a clue."
              : step === "cost"
                ? (votes.includes(2)
                    ? "Good question! You needed the costs. "
                    : "Check the costs. ") + "Take away what you spent."
                : (answer === win
                    ? "You got it. "
                    : "Look at the money left. ") +
                  (win === 2
                    ? "Both days had the same result."
                    : names[win] +
                      " kept " +
                      usd(Math.abs(kept[1] - kept[0])) +
                      " more.")}
          </p>
          <div className={custom ? "homecase receipts" : "receipts"}>
            {days.map(([got, cost], i) => (
              <button
                key={i}
                disabled={step === "show"}
                className="receipt"
                onClick={() => choose(i)}
              >
                <span className="day">{names[i]}</span>
                <span className="slip">
                  {step === "show" ? (
                    <>
                      <span className="math">
                        {usd(got)} − {usd(cost)}
                      </span>
                      <span className="balance">
                        <i
                          style={{
                            width:
                              (got ? Math.max(0, (kept[i] * 100) / got) : 0) +
                              "%",
                          }}
                        />
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="help">Money in</span>
                      <strong className="dollars">{usd(got)}</strong>
                    </>
                  )}
                </span>
                <span key={step} className="stub revealCost">
                  {step === "show" ? (
                    <b className="total">
                      {kept[i] < 0 ? "Lost " : "Kept "}
                      {usd(Math.abs(kept[i]))}
                    </b>
                  ) : (
                    <>
                      Spent{" "}
                      {step === "pick" ? (
                        <span className="qmark">?</span>
                      ) : (
                        usd(cost)
                      )}
                    </>
                  )}
                </span>
              </button>
            ))}
          </div>
          {step === "pick" && (
            <>
              <button className="primary" onClick={() => choose(2)}>
                <Search size={22} />
                Show me the costs
              </button>
              {!duo && (
                <button className="link" onClick={() => together(true)}>
                  <Users size={21} />
                  Play together
                </button>
              )}
            </>
          )}
          {step === "cost" && (
            <>
              <button className="second" onClick={() => choose(2)}>
                They tie
              </button>
              {duo && (
                <p>
                  First picks ·{" "}
                  {votes.map((v) => names[v] || "Asked for costs").join(" / ")}
                </p>
              )}
            </>
          )}
          {step === "show" && (
            <>
              {custom ? (
                <p>Which number helped you decide? What would you change?</p>
              ) : (
                <>
                  <details>
                    <summary>What does “kept” mean?</summary>Profit is what’s
                    left after all the costs.
                  </details>
                  <button className="primary" onClick={() => set("beat")}>
                    Can you beat Sunday? <ArrowRight />
                  </button>
                </>
              )}
              <button className="link" onClick={() => set("cost")}>
                Check the numbers again
              </button>
            </>
          )}
        </>
      )}
      {step === "beat" && (
        <>
          <h1>Can you beat $12?</h1>
          <p>
            Start from Saturday’s $8 each time. A cheaper order keeps sales the
            same.
          </p>
          {[
            "Sell 2 more cups at $2 each. Each costs $1 to make.",
            "Buy the same supplies for $5 less.",
          ].map((s, i) => (
            <button
              className="option"
              key={s}
              aria-pressed={trial === i}
              onClick={() => tryIt(i)}
            >
              {s}
            </button>
          ))}
          {trial !== null && (
            <>
              <p className="note">
                {trial
                  ? "$30 − $17 = $13. You beat Sunday without selling another cup."
                  : "$34 − $24 = $10. Two extra cups left $2 more. Try the other move."}
              </p>
              <button className="primary" onClick={() => set("teach")}>
                Teach the trick <ArrowRight />
              </button>
            </>
          )}
        </>
      )}
      {step === "teach" && (
        <>
          <h1>How many more cups?</h1>
          <p>
            Each extra cup leaves $1. How many would give you the same $5 you
            saved?
          </p>
          <div className="answers">
            {[2, 5, 10].map((n) => (
              <button
                className="second answer"
                key={n}
                onClick={() => guess(n)}
              >
                {n}
              </button>
            ))}
          </div>
          {cup && (
            <p className="note">
              {cup} cups × $1 = {usd(cup * 100)}.{" "}
              {cup === 5 ? "Exactly!" : "Try for $5."}
            </p>
          )}
          {cup === 5 && (
            <button className="primary" onClick={() => set("card")}>
              Make my teaching card
            </button>
          )}
        </>
      )}
      {step === "card" && (
        <>
          <span className="stamp">Profit</span>
          <h1>You’re the teacher.</h1>
          <p className="quote">
            “I found $5 without selling another cup. Can you show me how?”
          </p>
          <details>
            <summary>Show my answer</summary>I bought the same supplies for $17
            instead of $22.
          </details>
          <button className="primary" onClick={() => set("transfer")}>
            Try a different business
          </button>
        </>
      )}
      {step === "transfer" && (
        <>
          <h1>Which leaves more?</h1>
          <p>
            Two small bin jobs pay $6 each and cost $1 each. One big job pays
            $10 and costs $2.
          </p>
          {["Two small jobs", "One big job"].map((x, i) => (
            <button className="second" key={x} onClick={() => pick(i + 5)}>
              {x}
            </button>
          ))}
          {answer >= 5 && (
            <p className="note">
              {answer === 5 ? "Right!" : "Check both jobs."} $12 − $2 = $10. The
              big job leaves $8. Would travel time change your choice?
            </p>
          )}
          <Link className="primary" to="/practice">
            Run a practice shop
          </Link>
        </>
      )}
      {(step !== "pick" || duo || exit) && (
        <button className="link" onClick={exit || reset}>
          <RotateCcw size={19} />
          {exit ? "Back to my business" : "Start over"}
        </button>
      )}
    </section>
  );
}
export default function Landing() {
  const { user } = useAuth();
  const deviceFirst =
    !process.env.REACT_APP_BACKEND_URL?.trim() &&
    window.location.hostname.endsWith(".vercel.app");
  return (
    <div className="kc">
      <header>
        <div className="wrap bar">
          <div className="brand">
            <img src="/logo.svg" alt="" width="34" />
            <span>
              Kid<span className="accent">Capital</span>
            </span>
          </div>
          <nav className="miniNav">
            {user ? (
              <Link to={"/dashboard/" + user.role}>My business</Link>
            ) : deviceFirst ? (
              <>
                <Link to="/practice?tab=Learn">Learn</Link>
                <Link to="/cashbook" className="bookEntry">
                  My cashbook
                </Link>
              </>
            ) : (
              <>
                <Link to="/login/kid">Kid login</Link>
                <Link to="/login/parent">Adult login</Link>
                <Link className="pill" to="/register/parent">
                  Start free
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div className="board">
          <div className="art">
            <picture>
              <source media="(max-width:760px)" srcSet="/stand-wide.svg" />
              <img
                className="land"
                src="/stand.svg"
                alt="A lemonade stand selling cups for $2"
              />
            </picture>
            <div className="badge">
              <Lock size={13} />
              Practice
            </div>
          </div>
          <Game />
        </div>
        <div className="foot">
          <Link to="/practice" className="shoplink">
            Try the practice shop <ArrowRight size={17} />
          </Link>
          <Link
            to={
              user
                ? "/dashboard/" + user.role
                : deviceFirst
                  ? "/cashbook"
                  : "/register/parent"
            }
          >
            {user ? "My business" : "Start a business"} →
          </Link>
        </div>
        {!user && (
          <div className="otherPaths">
            {deviceFirst ? (
              <Link to="/login/parent">Family accounts</Link>
            ) : (
              <Link to="/cashbook">Use a cashbook on this device</Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
