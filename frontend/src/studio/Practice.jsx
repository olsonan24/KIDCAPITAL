import { StudyProvider } from "./Academy";
import { study } from "./education";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  House,
  RotateCcw,
  Wallet,
  Store,
} from "lucide-react";
import { Learn } from "./Learn";
import { Field } from "./Money";
import { Game } from "../pages/Landing";
import { cents, usd } from "./numbers";
import {
  emptyShop,
  missions,
  readShop,
  shopReceipt,
  storeShop,
} from "./shopState";
import "./desk.css";
import "./practice.css";

export default function Practice() {
  const [state, set] = useState(readShop);
  const [query, route] = useSearchParams();
  const [input, type] = useState("");
  const [notice, tell] = useState("");
  const [pair, play] = useState(false);
  const [again, reset] = useState(false);
  const [stored, persist] = useState(true);
  const { current, days, skills } = state;
  const tab = query.get("tab") || "Today";
  const mission = missions[Math.min(days.length, missions.length - 1)];
  const last = days.at(-1);
  const paid = current.paid !== undefined;
  const full = days.length >= 30;
  const step = !paid ? "paid" : current.spent === undefined ? "spent" : "check";
  const value = shopReceipt(current);
  const numbers = shopReceipt(last || {});
  function write(next) {
    set(next);
    persist(storeShop(next));
  }
  function go(next) {
    type("");
    tell("");
    play(false);
    reset(false);
    route(next === "Today" ? {} : { tab: next });
    window.scrollTo(0, 0);
  }
  function submit(e) {
    e.preventDefault();
    if (step === "check") {
      if (full || value.kept === null) return;
      write({ ...state, current: {}, days: [...days, current] });
      go("Today");
      return;
    }
    const amount = cents(input);
    if (amount === null) return tell("Type a dollar amount, like 2.50.");
    if (mission[step] !== undefined && amount !== mission[step]) {
      tell(
        step === "paid"
          ? "Multiply the cups by $2. Try again."
          : "Add each cost once. Try again.",
      );
      return;
    }
    write({ ...state, current: { ...current, [step]: amount } });
    type("");
    tell("");
  }
  function edit(field) {
    const next = { ...current };
    type(String(next[field] / 100));
    delete next[field];
    write({ ...state, current: next });
    tell("");
  }
  const action =
    step === "paid"
      ? "Record practice sales"
      : step === "spent"
        ? "Add my costs"
        : "Check my receipt";
  const display = last && !paid ? numbers : value;
  return (
    <main className="desk shop">
      <div className="sheet">
        <header className="head">
          <Link className="line" to="/">
            <img width="34" src="/logo.svg" alt="" />
            <strong>KidCapital</strong>
          </Link>
          <Link to="/game" className="sub">
            Play the game
          </Link>
        </header>
        <div className="head">
          <h1>Sunny Stand</h1>
          <span className="shop-label">
            <Store size={16} />
            Practice
          </span>
        </div>
        <nav className="navBar" aria-label="Practice shop">
          {[
            ["Today", House],
            ["Money", Wallet],
            ["Learn", BookOpen],
          ].map(([name, Icon]) => (
            <button
              className="navItem"
              key={name}
              aria-current={tab === name ? "page" : undefined}
              onClick={() => go(name)}
            >
              <Icon size={20} />
              {name}
            </button>
          ))}
        </nav>
        {!stored && (
          <small role="status">
            Storage is off. Refreshing starts a new shop.
          </small>
        )}
        {tab === "Learn" ? (
          <StudyProvider
            book={{ learning: state.learning }}
            send={(action) => {
              write({
                ...state,
                learning: study(
                  state.learning,
                  action,
                  new Date().toISOString().slice(0, 10),
                ),
              });
              return true;
            }}
          >
            <Learn
              adult={false}
              go={go}
              book={{ skills, total: { owed: 0, kept: numbers.kept ?? 0 } }}
              send={({ op, choice }) => {
                if (op === "skill" && !skills.includes(choice))
                  write({ ...state, skills: [...skills, choice] });
                return true;
              }}
            />
          </StudyProvider>
        ) : tab === "Money" && !full ? (
          <form className="box pile" onSubmit={submit}>
            <span className="tag">
              Practice receipt · Day {days.length + 1}
            </span>
            <h2>
              {step === "paid"
                ? "How much did you get paid?"
                : step === "spent"
                  ? "How much did you spend?"
                  : "What is left?"}
            </h2>
            {step !== "check" && (
              <>
                <p className="memo">
                  {step === "paid" ? mission.story : mission.bill}
                </p>
                <Field
                  key={step}
                  label={step === "paid" ? "Sales ($)" : "Expenses ($)"}
                  value={input}
                  onChange={(x) => {
                    type(x);
                    tell("");
                  }}
                />
                {notice && <p role="alert">{notice}</p>}
              </>
            )}
            {["paid", "spent"].map(
              (field) =>
                current[field] !== undefined && (
                  <div key={field} className="head item">
                    <span>
                      {field === "paid" ? "Sales" : "Expenses"}{" "}
                      <strong>{usd(current[field])}</strong>
                    </span>
                    <button
                      type="button"
                      className="sub"
                      onClick={() => edit(field)}
                    >
                      Edit {field === "paid" ? "sale" : "cost"}
                    </button>
                  </div>
                ),
            )}
            {step === "check" && (
              <div
                className={"memo " + (value.kept < 0 ? "loss" : "ok")}
                role="status"
              >
                <p>
                  {usd(value.paid)} − {usd(value.cost)} = {usd(value.kept)}
                </p>
                <h2>
                  {value.kept < 0
                    ? "Lost " + usd(-value.kept)
                    : "Kept " + usd(value.kept)}
                </h2>
                <p>{mission.lesson}</p>
              </div>
            )}
            <button key={step} className="act" type="submit">
              {step === "paid"
                ? "Save practice sale"
                : step === "spent"
                  ? "Check my receipt"
                  : "Close practice day"}
              <ArrowRight size={19} />
            </button>
            <button className="sub" type="button" onClick={() => go("Today")}>
              Back to Today
            </button>
          </form>
        ) : pair ? (
          <div className="kc box">
            <Game
              days={days.slice(-2).map((x) => [x.paid, x.spent])}
              exit={() => play(false)}
            />
          </div>
        ) : (
          <>
            <section className="box shop-hero">
              <img
                src="/stand-wide.svg"
                alt="Sunny Stand with a pitcher of lemonade"
              />
              <div className="pile">
                <span className="tag">
                  {full ? "Your stand" : `Practice day ${days.length + 1}`}
                </span>
                <h2>{full ? "Look how much you learned!" : mission.title}</h2>
                {!full && (
                  <p>
                    {step === "paid"
                      ? mission.story
                      : step === "spent"
                        ? mission.bill
                        : "You have both numbers. Check what is left."}
                  </p>
                )}
                <button
                  className="act"
                  onClick={() => go(full ? "Learn" : "Money")}
                >
                  {full ? "Try a lesson" : action}
                  <ArrowRight size={18} />
                </button>
              </div>
            </section>
            {display.paid !== null && (
              <section className="box pile" aria-live="polite">
                <div className="head">
                  <h3>
                    {paid
                      ? "Today's receipt"
                      : "Day " + days.length + " receipt"}
                  </h3>
                  {!paid && <Check aria-label="Complete" color="#158049" />}
                </div>
                <div className="shop-stats">
                  {[
                    ["Sales", display.paid],
                    ["Expenses", display.cost],
                    [
                      display.kept < 0 ? "Lost" : "Kept",
                      display.kept === null ? null : Math.abs(display.kept),
                    ],
                  ].map(([name, n]) => (
                    <div key={name}>
                      <small>{name}</small>
                      <strong>{n === null ? "?" : usd(n)}</strong>
                    </div>
                  ))}
                </div>
                {display.kept === null ? (
                  <p>Ask about costs before you count what’s left.</p>
                ) : (
                  <p>
                    {
                      missions[
                        Math.min(
                          days.length - (paid ? 0 : 1),
                          missions.length - 1,
                        )
                      ].lesson
                    }
                  </p>
                )}
                {days.length >= 2 && (
                  <button className="light" onClick={() => play(true)}>
                    Compare the last two days
                  </button>
                )}
              </section>
            )}
            <button className="box shop-learn" onClick={() => go("Learn")}>
              <span className="shop-icon">
                <BookOpen />
              </span>
              <span>
                <strong>Learning Center</strong>
                <small>
                  {skills.length} of 12 skills · Try a short challenge
                </small>
              </span>
              <ArrowRight size={20} />
            </button>
            {days.length > 0 && (
              <details className="box">
                <summary>Past receipts · {days.length}</summary>
                {days.map((x, i) => (
                  <p key={i} className="item">
                    Day {i + 1} · {usd(x.paid)} − {usd(x.spent)} ={" "}
                    <strong>{usd(x.paid - x.spent)}</strong>
                  </p>
                ))}
              </details>
            )}
          </>
        )}
        <footer className="pile">
          <small>
            Pretend money only. Practice stays in this tab and never goes into a
            real account.
          </small>
          {again ? (
            <div className="box pile">
              <p>Clear your practice days and lessons?</p>
              <div className="pair">
                <button className="light" onClick={() => reset(false)}>
                  Keep playing
                </button>
                <button
                  className="light"
                  onClick={() => {
                    write(emptyShop());
                    go("Today");
                  }}
                >
                  Clear practice
                </button>
              </div>
            </div>
          ) : (
            <button className="sub" onClick={() => reset(true)}>
              <RotateCcw size={16} />
              Start over
            </button>
          )}
        </footer>
      </div>
    </main>
  );
}
