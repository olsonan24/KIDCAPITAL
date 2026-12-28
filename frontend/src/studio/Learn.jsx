import Pip from "./Pip";
import { useSearchParams } from "react-router-dom";
import { enabled } from "@/studio/features";
import Market from "./Market";
import Paths from "./Paths";
import { Library } from "./Academy";
import { Link } from "react-router-dom";
import { Listen } from "./Guide";
import { useState } from "react";
import { Field, cents } from "./Money";
import { usd } from "../pages/Landing";
import { toast } from "sonner";

import { cases, compute } from "./lessons";
import Compare from "./Compare";
export function Learn({ book, send, adult, go, b, user, scope }) {
  const [query] = useSearchParams();
  const lessonsFirst = query.get("lab") !== "citrus";
  const guided = !adult && b?.kid_age_range === "4-7";
  const detailed = adult || b?.kid_age_range === "16+";
  const advanced = b?.kid_age_range === "12-15";
  const course =
    advanced || detailed ? [...cases.slice(4), ...cases.slice(0, 4)] : cases;
  const [item, select] = useState(null),
    [second, swap] = useState(false),
    [hit, answer] = useState(null);
  const passed = (c) => book.skills.includes(c.id);
  const suggested =
    advanced && !book.total.owed && book.total.kept >= 0
      ? "setup"
      : book.total.owed
        ? "paid"
        : book.total.kept < 0
          ? "loss"
          : "profit";
  const current =
    course.find((c) => !passed(c) && c.id === suggested) ||
    course.find((c) => !passed(c)) ||
    cases[0];
  function open(c) {
    window.scrollTo(0, 0);
    select(c);
    swap(false);
    answer(null);
  }
  if (!item)
    return (
      <>
        {lessonsFirst && <Library />}
        {enabled("simulator") && (
          <Market scope={scope || (user ? user.id + "-" + b.id : "practice")} />
        )}
        {enabled("careers") && <Paths />}
        {!lessonsFirst && <Library />}
        {enabled("simulator") && (
          <details className="box">
            <summary>More practice · Pip’s Lemonade</summary>
            <Pip scope={scope || (user ? user.id + "-" + b.id : "practice")} />
          </details>
        )}
        <div className="box pile">
          <span className="tag">
            Learning center · {book.skills.length} of 12
          </span>
          <Link className="light" to="/game">
            🍋 Play the lemonade game
          </Link>
          <Link className="sub" to="/#ideas">
            Explore business ideas
          </Link>
          {advanced && <p>Strategy lab · Compare prices and plan a budget.</p>}
          <h2>
            {book.skills.length === cases.length
              ? "All 12 skills learned. Play again?"
              : "Try next"}
          </h2>
          <button className="act" onClick={() => open(current)}>
            {current.icon} {detailed ? current.adult : current.title}
          </button>
          <small>
            Practice money only. Solve a new example to learn each skill.
          </small>
          {course
            .filter((c) => c !== current)
            .map((c) => (
              <button className="light" key={c.id} onClick={() => open(c)}>
                <span className="pic">{c.icon}</span>
                {detailed ? c.adult : c.title} {passed(c) && "✓"}
              </button>
            ))}
        </div>
      </>
    );
  const simple = guided && ["profit", "paid", "loss", "save"].includes(item.id);
  const example = simple
    ? item.id === "loss"
      ? second
        ? [3, 5]
        : [2, 3]
      : second
        ? [6, 2]
        : [4, 1]
    : second
      ? item.transfer
      : item.example;
  const [q, a, why] = item.question(example);
  const opts = [a, a + 2, a > 2 ? a - 2 : a + 4].sort((x, y) => x - y);
  return (
    <div className="box pile" aria-live="polite">
      <div className="head">
        <span className="symbol">{item.icon}</span>
        <span className="tag">
          {second ? "Try new numbers" : "Make a guess"}
        </span>
      </div>
      <h2>{detailed ? item.adult : item.title}</h2>
      <p>{q}</p>
      {(simple ||
        (b?.assistance === "pictures" &&
          example.every((v) => Number.isInteger(v) && v >= 0 && v <= 10))) && (
        <div>
          {example.map((v, i) => (
            <p key={i}>
              {item.fields[i]} ·{" "}
              <span aria-hidden="true">{"🟡".repeat(v)}</span>
            </p>
          ))}
        </div>
      )}
      <Listen text={q} auto={b?.assistance === "audio"} />
      <div className="line">
        {opts.map((x) => (
          <button
            className="light flex-1"
            aria-pressed={hit === x}
            key={x}
            onClick={async () => {
              answer(x);
              if (x === a && second && !passed(item))
                await send({ op: "skill", choice: item.id });
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {hit !== null && (
        <p className={"memo " + (hit === a ? "ok" : "")}>
          {hit === a
            ? why
            : `${hit} is ${hit > a ? "too high" : "too low"}. ${item.hint}`}
        </p>
      )}
      {hit === a &&
        (second ? (
          <>
            <h3>Try it for real</h3>
            <p>{item.act}</p>
            <button
              className="act"
              onClick={() => {
                const next = cases.find((c) => c !== item && !passed(c));
                open(next || null);
              }}
            >
              {cases.some((c) => c !== item && !passed(c))
                ? "Next challenge"
                : "Back to my skills"}
            </button>
            <button className="sub" onClick={() => go("Money")}>
              Open Money
            </button>
          </>
        ) : (
          <button
            className="act"
            onClick={() => {
              swap(true);
              answer(null);
            }}
          >
            Try new numbers
          </button>
        ))}
      {(item.id === "setup" ||
        (adult && book.tier >= item.tier && item.tier > 0)) && (
        <Tool {...{ item, send }} />
      )}
      <button className="sub" onClick={() => open(null)}>
        All challenges
      </button>
    </div>
  );
}
function Tool({ item, send }) {
  const [numbers, change] = useState(item.example);
  const valid = numbers.every(
    (x) => x !== "" && Number.isInteger(+x) && x >= 0 && x <= 100000,
  );
  const v = numbers.map(Number);
  return (
    <details>
      <summary>Try your numbers</summary>
      <div className="pile">
        <small>What if? Use whole numbers. No cash is recorded.</small>
        {item.fields.map((f, i) => (
          <Field
            key={f}
            label={f}
            value={numbers[i]}
            onChange={(x) => change(numbers.map((n, j) => (j === i ? x : n)))}
            type="number"
            min="0"
            max="100000"
          />
        ))}
        <p className="memo">
          {valid ? compute(item.id, v) : "Check your numbers."}
        </p>
        {valid && item.id !== "setup" && (
          <button
            className="light"
            onClick={() =>
              send({ op: "save_tool", choice: item.id, values: v })
            }
          >
            Save this comparison
          </button>
        )}
      </div>
    </details>
  );
}
export function Meeting({ adult, book, send }) {
  const [choice, pick] = useState("Compare supplies"),
    [amount, amt] = useState(""),
    [result, set] = useState("Keep"),
    [same, compare] = useState(false),
    [chosen, show] = useState(null);
  const latest = book.closed.at(-1);
  const s = book.daily[latest];
  const question =
    s?.kept < 0 ? "Which cost could we check?" : "Which number surprised us?";
  return (
    <>
      <section className="box pile">
        <span className="tag">90-second meeting</span>
        <h2>Take the lead</h2>
        <p>What did you think? What did you find? What will you try?</p>
        {s ? (
          <p className="memo">
            Our last checked day had {usd(s.paid)} in sales and a{" "}
            {s.kept < 0 ? "loss" : "profit"} of {usd(Math.abs(s.kept))}.{" "}
            {question}
          </p>
        ) : (
          <p>Start by checking the first day’s costs together.</p>
        )}
        {adult && latest && <Compare key={latest} day={s} />}
        {adult && latest && (
          <details>
            <summary>Test one change</summary>
            <div className="pile">
              <p>
                Choose one idea. For supplies, get a real quote including
                delivery before you guess.
              </p>
              <select
                aria-label="Planned change"
                value={choice}
                onChange={(e) => pick(e.target.value)}
              >
                {[
                  "Compare supplies",
                  "Test a price",
                  "Track time",
                  "Check demand",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <Field
                label="How much do you think you’ll keep next time? ($)"
                value={amount}
                onChange={amt}
              />
              {cents(amount) !== null && (
                <p>
                  Last time you kept {usd(s.kept)}. Your guess changes that by{" "}
                  {usd(cents(amount) - s.kept)}. Check the next full day with
                  similar work.
                </p>
              )}
              <button
                className="act"
                onClick={() =>
                  cents(amount) !== null
                    ? send({
                        op: "plan",
                        day: latest,
                        choice,
                        cents: cents(amount),
                      })
                    : toast.error("Enter a prediction")
                }
              >
                Save prediction
              </button>
            </div>
          </details>
        )}
        {book.trials
          .slice()
          .reverse()
          .map((t) => (
            <article className="item pile" key={t.id}>
              <div className={"pile " + (chosen === t.id ? "printable" : "")}>
                <h3>{t.move}</h3>
                <p>
                  We kept {usd(t.before.kept)}. Our guess was {usd(t.target)}.
                </p>
                {t.stale ? (
                  <p>Records changed. Try again with checked amounts.</p>
                ) : t.result ? (
                  <>
                    <p>
                      {t.comparable
                        ? "We kept " +
                          usd(t.result.kept) +
                          " (" +
                          usd(t.result.kept - t.target) +
                          " versus our guess)."
                        : "Different conditions. We cannot tell yet."}{" "}
                      Next move · {t.decision}
                    </p>
                    <small>
                      Items or jobs · {t.before.units} → {t.result.units}. Costs
                      · {usd(t.before.cost)} → {usd(t.result.cost)}. Other
                      things may have changed too.
                    </small>
                  </>
                ) : (
                  <p>Check back after another day.</p>
                )}
              </div>
              {adult && t.result && (
                <button
                  className="light no-print"
                  onClick={() => {
                    show(t.id);
                    setTimeout(() => window.print(), 100);
                  }}
                >
                  Print private card
                </button>
              )}
              {adult && !t.stale && !t.result && latest > t.day && (
                <>
                  <p>Last checked result · {usd(s.kept)}</p>
                  <label className="tick">
                    <input
                      type="checkbox"
                      checked={same}
                      onChange={() => compare(!same)}
                    />
                    Both days had similar hours and work.
                  </label>
                  <select
                    aria-label="Decision"
                    value={result}
                    onChange={(e) => set(e.target.value)}
                  >
                    {["Keep", "Change", "Drop"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <button
                    className="act"
                    onClick={() =>
                      send({
                        op: "result",
                        choice: result,
                        day: latest,
                        ref: t.id,
                        comparable: same,
                      })
                    }
                  >
                    Record result
                  </button>
                </>
              )}
            </article>
          ))}
      </section>
      {adult && book.tools.length > 0 && (
        <details className="box">
          <summary>Saved comparisons</summary>
          {book.tools.map((t, i) => (
            <p key={i} className="item">
              {t.day} · {compute(t.tool, t.values)}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
