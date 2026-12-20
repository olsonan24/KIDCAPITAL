import { useState } from "react";
import { Field, cents } from "./Money";
import { usd } from "../pages/Landing";
import { toast } from "sonner";

export const cases = [
  [
    "profit",
    "🍋",
    "What did I keep?",
    "Cash after costs",
    ["Money in", "Spent"],
    [20, 8],
    [30, 22],
    ([a, b]) => [
      `You got $${a} and spent $${b}. How many dollars are left?`,
      a - b,
      `$${a} − $${b} = $${a - b}.`,
    ],
    "Take away every cost.",
    "Check your receipt with a grown-up.",
  ],
  [
    "paid",
    "🧹",
    "Did they pay?",
    "Collecting sales",
    ["Paid", "Promised"],
    [6, 3],
    [5, 8],
    ([a, b]) => [
      `One person paid $${a}. Another promised $${b} tomorrow. How many dollars came in today?`,
      a,
      `Only $${a} arrived. $${b} is still owed.`,
    ],
    "Count only money you got.",
    "Check if a promised payment arrived.",
  ],
  [
    "loss",
    "🍓",
    "What if I lose money?",
    "Loss",
    ["Sales", "Costs"],
    [9, 12],
    [8, 15],
    ([a, b]) => [
      `You got $${a} and spent $${b}. How many dollars did you lose?`,
      b - a,
      `$${b} − $${a} = $${b - a} lost.`,
    ],
    "How much more did you spend?",
    "Check what went to waste before buying again.",
  ],
  [
    "save",
    "🐷",
    "Save or spend?",
    "Savings allocation",
    ["Cash", "Supplies"],
    [13, 5],
    [21, 6],
    ([a, b]) => [
      `You have $${a}. Next time you need $${b} for supplies. How many dollars could you save?`,
      a - b,
      `$${a} − $${b} leaves $${a - b} to save.`,
    ],
    "Leave enough to restock.",
    "Choose a goal and set aside some money.",
  ],
  [
    "supplier",
    "📦",
    "Which box costs less?",
    "Delivered cost",
    ["Box A $", "Delivery A $", "Box B $", "Delivery B $"],
    [8, 4, 10, 1],
    [12, 1, 10, 5],
    ([a, b, c, d]) => [
      `Same box. A costs $${a} plus $${b} delivery. B costs $${c} plus $${d}. What is the cheaper total in dollars?`,
      Math.min(a + b, c + d),
      `A costs $${a + b}. B costs $${c + d}.`,
    ],
    "Add delivery to each box.",
    "Get two quotes for the same size and quality.",
  ],
  [
    "setup",
    "🛒",
    "When do I break even?",
    "Break-even units",
    ["Setup $", "Price $", "Each costs $"],
    [10, 4, 2],
    [13, 5, 2],
    ([a, b, c]) => [
      `Setup costs $${a}. Each sale brings $${b} and costs $${c}. How many sales cover setup?`,
      Math.ceil(a / (b - c)),
      `Each leaves $${b - c}. Round $${a} ÷ $${b - c} up to a whole sale.`,
    ],
    "Take out the cost per item first.",
    "Check whether an extra item leaves any money.",
  ],
  [
    "price",
    "🍪",
    "What if I sell fewer?",
    "Price and volume",
    ["Price $", "Each costs $", "Units sold"],
    [4, 1, 5],
    [6, 2, 3],
    ([a, b, c]) => [
      `At $${a} each, you sell ${c} bags. Each costs $${b}. How many dollars are left?`,
      (a - b) * c,
      `${c} × $${a - b} = $${(a - b) * c}.`,
    ],
    "Take away each cost before multiplying.",
    "Compare two guesses for how many people buy.",
  ],
  [
    "return",
    "🔁",
    "Who came back?",
    "Repeat customers",
    ["Buyers", "New buyers"],
    [9, 4],
    [12, 9],
    ([a, b]) => [
      `${a} people bought today. ${b} were new. How many came back?`,
      a - b,
      `${a} − ${b} = ${a - b} returning buyers.`,
    ],
    "Count people once.",
    "Tally first and repeat visits without collecting names.",
  ],
  [
    "capacity",
    "⏳",
    "How many jobs fit?",
    "Time capacity",
    ["Minutes free", "Minutes per job"],
    [60, 25],
    [75, 20],
    ([a, b]) => [
      `Each job takes ${b} minutes with travel. How many whole jobs fit in ${a} minutes?`,
      Math.floor(a / b),
      `${Math.floor(a / b)} jobs use ${Math.floor(a / b) * b} minutes.`,
    ],
    "A part of a job cannot count.",
    "Time one job including cleanup.",
  ],
  [
    "helper",
    "🧤",
    "What would help cost?",
    "Labor break-even",
    ["Helper cost $", "Left per job $"],
    [12, 4],
    [16, 5],
    ([a, b]) => [
      `Help costs $${a}. Each extra job leaves $${b}. How many extra jobs cover the help?`,
      Math.ceil(a / b),
      `Round ${a} ÷ ${b} up to ${Math.ceil(a / b)} jobs.`,
    ],
    "Count only extra jobs.",
    "Compare extra capacity with the cost of help.",
  ],
  [
    "slow",
    "🌧️",
    "Can I handle a slow week?",
    "Cash planning",
    [
      "Starting cash $",
      "Week 1 in $",
      "Week 1 out $",
      "Week 2 in $",
      "Week 2 out $",
      "Week 3 in $",
      "Week 3 out $",
      "Week 4 in $",
      "Week 4 out $",
    ],
    [20, 6, 12, 8, 6, 4, 8, 10, 2],
    [15, 4, 10],
    ([a, b, c]) => [
      `You start with $${a}. You get $${b} and pay $${c}. How many dollars remain?`,
      a + b - c,
      `$${a} + $${b} − $${c} = $${a + b - c}.`,
    ],
    "Include what you had at the start.",
    "List next week’s bills before spending.",
  ],
  [
    "constraint",
    "🛠️",
    "Where am I stuck?",
    "Constraint review",
    ["Orders", "Items ready", "Delivery slots"],
    [12, 8, 10],
    [7, 13, 5],
    ([a, b, c]) => [
      `${a} orders. ${b} items ready. Room to deliver ${c}. How many can you finish?`,
      Math.min(a, b, c),
      `Only ${Math.min(a, b, c)} fit all three limits.`,
    ],
    "Look for the smallest number.",
    "Test the smallest limit before adding more orders.",
  ],
].map(
  (
    [id, icon, title, adult, fields, example, transfer, question, hint, act],
    i,
  ) => ({
    id,
    icon,
    title,
    adult,
    fields,
    example,
    transfer,
    question,
    hint,
    act,
    tier: Math.floor(i / 4),
  }),
);

export function Learn({ book, send, adult, go }) {
  const [item, select] = useState(null),
    [second, swap] = useState(false),
    [hit, answer] = useState(null);
  const passed = (c) => book.skills.includes(c.id);
  const suggested = book.total.owed
    ? "paid"
    : book.total.kept < 0
      ? "loss"
      : "profit";
  const current =
    cases.find((c) => !passed(c) && c.id === suggested) ||
    cases.find((c) => !passed(c)) ||
    cases[0];
  function open(c) {
    select(c);
    swap(false);
    answer(null);
  }
  if (!item)
    return (
      <div className="box pile">
        <span className="tag">
          Learning center · {book.skills.length} of 12
        </span>
        <h2>Try next</h2>
        <button className="act" onClick={() => open(current)}>
          {current.icon} {current.title}
        </button>
        <small>
          Practice money only. Solve a new example to learn each skill.
        </small>
        {cases
          .filter((c) => c !== current)
          .map((c) => (
            <button className="light" key={c.id} onClick={() => open(c)}>
              <span className="pic">{c.icon}</span>
              {adult ? c.adult : c.title} {passed(c) && "✓"}
            </button>
          ))}
      </div>
    );
  const [q, a, why] = item.question(second ? item.transfer : item.example);
  const opts = [a, a + 2, a > 2 ? a - 2 : a + 4].sort((x, y) => x - y);
  return (
    <div className="box pile" aria-live="polite">
      <div className="head">
        <span className="symbol">{item.icon}</span>
        <span className="tag">
          {second ? "Try new numbers" : "Make a guess"}
        </span>
      </div>
      <h2>{adult ? item.adult : item.title}</h2>
      <p>{q}</p>
      <div className="line">
        {opts.map((x) => (
          <button
            className="light flex-1"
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
            <button className="act" onClick={() => go("Money")}>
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
export function compute(id, v) {
  const [a, b, c, d] = v;
  switch (id) {
    case "supplier":
      return `A costs $${a + b}. B costs $${c + d}. Difference $${Math.abs(a + b - c - d)}. Check quantity and quality.`;
    case "setup":
      return b > c
        ? `${Math.ceil(a / (b - c))} sales cover setup.`
        : "No break-even with zero or negative money per sale.";
    case "price":
      return `${usd((a - b) * c * 100)} left before fixed costs. Volume is a guess.`;
    case "return":
      return b <= a
        ? `${a - b} came back. ${a ? Math.round((100 * (a - b)) / a) + "% of buyers." : "No sales yet."}`
        : "Check your counts.";
    case "capacity":
      return b
        ? `${Math.floor(a / b)} complete jobs fit, including travel.`
        : "Add minutes per job.";
    case "helper":
      return b
        ? `${Math.ceil(a / b)} additional jobs cover this cost.`
        : "No extra money per job to pay for help.";
    case "slow": {
      let total = a;
      return [1, 2, 3, 4]
        .map((w) => {
          total += v[2 * w - 1] - v[2 * w];
          return `Week ${w} · $${total}${total < 0 ? " short" : ""}`;
        })
        .join(" / ");
    }
    case "constraint":
      return `Up to ${Math.min(...v)} fulfilled. Check ${["orders", "stock", "delivery"].filter((_, i) => v[i] === Math.min(...v)).join(" and ")} first.`;
    default:
      return "";
  }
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
            We got {usd(s.paid)} and kept {usd(s.kept)} on our last checked day.{" "}
            {question}
          </p>
        ) : (
          <p>Start by checking the first day’s costs together.</p>
        )}
        {adult && latest && (
          <details>
            <summary>Test one change</summary>
            <div className="pile">
              <p>
                Choose one idea. For supplies, get a real quote including
                delivery before you guess.
              </p>
              <select value={choice} onChange={(e) => pick(e.target.value)}>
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
                  <select value={result} onChange={(e) => set(e.target.value)}>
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
