import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Users, RotateCcw, Coins } from "lucide-react";
import { SiteHeader } from "./Welcome";

import FirstStand from "../studio/FirstStand";
import { usd } from "../studio/numbers";
export { usd };
const example = [
  [3000, 2200],
  [2000, 800],
];
export function Game({ days = example, exit, restart }) {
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
    if (ref.current?.getBoundingClientRect().top < -10)
      ref.current.scrollIntoView({ block: "start" });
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
              : "Kid’s turn"
            : step === "transfer"
              ? "Bin jobs"
              : "Weekend challenge"}{" "}
        {!custom && (step === "transfer" ? " · bonus" : ` · ${phase} of 3`)}
      </div>
      {step === "pass" && (
        <>
          <h1>Pass the phone.</h1>
          <p>
            Your pick is secret. Give the screen to a grown-up. You’ll see the
            costs after their turn.
          </p>
          <button className="primary" onClick={() => set("pick")}>
            Ready to pick <ArrowRight />
          </button>
        </>
      )}
      {["pick", "cost", "show"].includes(step) && (
        <>
          {step === "pick" && (
            <p className="intro">
              Sales are what customers paid. Expenses are what you spent. Keep
              the difference as profit. For example, $10 in sales − $6 in
              expenses = $4 profit.
            </p>
          )}
          <h1>
            {step === "pick"
              ? "Which day earned more profit?"
              : step === "cost"
                ? "Which day left more?"
                : win === 2
                  ? "They tied!"
                  : names[win] + " wins!"}
          </h1>
          <p className="intro">
            {step === "pick"
              ? custom
                ? "Pick a day or ask for a clue."
                : duo
                  ? votes.length
                    ? "Grown-up, pick a day or ask for help subtracting. Then compare together."
                    : "Kids go first. Pick a day or ask for help subtracting. We’ll hide your pick until the grown-up chooses."
                  : "Subtract each day’s expenses from its sales. Pick the day with more profit."
              : step === "cost"
                ? (votes.includes(2)
                    ? "Start with sales. "
                    : "Check your choice. ") +
                  "Take away what you spent. Tap the day with more left, or pick a tie."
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
                      <span className="help">Sales</span>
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
                    <>Expenses {usd(cost)}</>
                  )}
                </span>
              </button>
            ))}
          </div>
          {step === "pick" && (
            <>
              <button className="primary" onClick={() => choose(2)}>
                <Search size={22} />
                {duo && !votes.length
                  ? "Help me subtract"
                  : "Compare the numbers"}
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
                  Kid picked {names[votes[0]] || "“Help me subtract”"}. Grown-up
                  picked {names[votes[1]] || "“Compare the numbers”"}.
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
            You kept $8 on Saturday. Tap a change to see if you can keep more
            than Sunday’s $12. Each try starts at $8.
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
              {trial === 1 && (
                <button className="primary" onClick={() => set("teach")}>
                  Teach the trick <ArrowRight />
                </button>
              )}
            </>
          )}
        </>
      )}
      {step === "teach" && (
        <>
          <h1>How many more cups?</h1>
          <p>
            Each extra cup sells for $2 and costs $1 to make. You keep $1. How
            many cups would give you the same $5 you saved?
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
      {(step !== "pick" || duo || exit || restart) && (
        <button className="link" onClick={exit || restart || reset}>
          <RotateCcw size={19} />
          {exit ? "Back to my business" : "Start over"}
        </button>
      )}
    </section>
  );
}
export function LemonadeGame() {
  const [weekend, setWeekend] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="kc">
      <SiteHeader game />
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
              <Coins size={14} />
              Lemonade game
            </div>
          </div>
          {weekend ? (
            <Game restart={() => setWeekend(false)} />
          ) : (
            <FirstStand challenge={() => setWeekend(true)} />
          )}
        </div>
        <div className="foot">
          {weekend && (
            <Link to="/practice" className="shoplink">
              Try the practice shop <ArrowRight size={17} />
            </Link>
          )}
          <Link to="/">Back to home</Link>
        </div>
      </main>
    </div>
  );
}
