import { useState } from "react";
import {
  lastProduct,
  balance,
  split,
  buckets,
  coach,
  projection,
  milestones,
} from "./finance";
import { usd, cents } from "./numbers";
import { findLesson } from "./education";
import { Term, Related } from "./Academy";
import { Reports } from "./Reports";
import { Listen } from "./Guide";

export function Calculator({ book, b, send }) {
  const [fields, set] = useState([
    String(b?.weekly_price || 3),
    "50",
    "1",
    "0",
    "100",
    "20",
  ]);
  const [saved, compare] = useState(null);
  const values = fields.map((s, i) =>
    i === 1 ? (/^\d+$/.test(s) ? Number(s) : null) : cents(s),
  );
  const [price, quantity, variable, fixed, startup] = values;
  const t = projection(...values);
  const base = fixed + startup;
  const [attempt, answer] = useState(""),
    [msg, say] = useState("");
  return (
    <section className="box pile">
      <span className="tag">Practice only · Sample amounts</span>
      <h2>What if?</h2>
      <p>
        Change the price and quantity together. A higher price can mean fewer
        buyers.
      </p>
      <div className="inputGrid">
        {[
          "Product price ($)",
          "Quantity sold",
          "Cost per product ($)",
          "Fixed expenses ($)",
          "Startup costs ($)",
          "Target profit ($)",
        ].map((label, i) => (
          <label key={label}>
            {label}
            <input
              inputMode={i === 1 ? "numeric" : "decimal"}
              value={fields[i]}
              onChange={(e) => {
                set(fields.map((x, j) => (j === i ? e.target.value : x)));
                say("");
                answer("");
              }}
            />
          </label>
        ))}
      </div>
      {!t ? (
        <p role="alert">
          Use whole quantities up to 100,000 and nonnegative dollar amounts with
          up to two decimal places.
        </p>
      ) : (
        <>
          <div className="tiles">
            {[
              ["Sales", t.paid],
              ["Expenses", t.cost],
              [t.kept < 0 ? "Loss" : "Profit", t.kept],
            ].map(([k, v]) => (
              <div key={k}>
                <Term name={k} />
                <b>{usd(v)}</b>
              </div>
            ))}
          </div>
          <p>
            Profit margin ·{" "}
            {t.margin == null ? "No sales" : Number(t.margin.toFixed(2)) + "%"}
          </p>
          <div className="memo">
            {usd(price)} − {usd(variable)} = <b>{usd(t.contribution)}</b> per
            unit before fixed costs.
          </div>
          {t.contribution <= 0 && (
            <p>
              Each extra sale{" "}
              {t.contribution === 0 ? "adds nothing" : "increases the loss"}.
              Sales at this price cannot cover positive fixed costs.
            </p>
          )}
          <p>
            <Term name="Break-even" /> ·{" "}
            {t.even == null ? "Unreachable" : t.even + " units"}{" "}
            {t.contribution > 0 &&
              "(" + usd(base) + " ÷ " + usd(t.contribution) + ", rounded up)"}
          </p>
          <p>
            To reach your target ·{" "}
            {t.goal == null ? "Unreachable" : t.goal + " units"}
          </p>
          {t.contribution > 0 && base > 0 && (
            <div className="pile">
              <label>
                Check your math. How many units cover startup and fixed costs?
                <input
                  value={attempt}
                  inputMode="numeric"
                  onChange={(e) => answer(e.target.value)}
                />
              </label>
              <button
                className="light"
                onClick={async () => {
                  if (attempt !== String(t.even))
                    return say(
                      "Divide your one-time and fixed costs by what each sale adds. Round up.",
                    );
                  if (
                    !book.badges?.calculator &&
                    !(await send({
                      op: "badge",
                      choice: "calculator",
                      values: [price, variable, base, t.even],
                    }))
                  )
                    return say("Try saving again.");
                  say("Correct! Break-even calculated.");
                }}
              >
                Check my answer
              </button>
              <p role="status">{msg}</p>
            </div>
          )}
          <button
            className="act"
            onClick={() => compare({ ...t, price, quantity })}
          >
            {saved ? "Use this as baseline" : "Compare a second plan"}
          </button>
          {saved && (
            <>
              <p>Try another price or quantity. Compare estimated profit.</p>
              {[saved, { ...t, price, quantity }].map((x, i) => (
                <div key={i}>
                  <b>
                    {i ? "Now" : "First"} · {usd(x.price)} × {x.quantity} →{" "}
                    {usd(x.kept)}
                  </b>
                  <div className="strip">
                    <i
                      style={{
                        width:
                          (100 * Math.abs(x.kept)) /
                            Math.max(
                              Math.abs(saved.kept),
                              Math.abs(t.kept),
                              1,
                            ) +
                          "%",
                        background: x.kept < 0 ? "#c34732" : "#137d78",
                      }}
                    />
                  </div>
                </div>
              ))}
            </>
          )}
          <Related id="break" />
        </>
      )}
    </section>
  );
}
export function Allocation({ book, adult, send }) {
  const [raw, set] = useState(buckets.map(() => "")),
    [percent, mode] = useState(false),
    [msg, say] = useState("");
  const free = balance(book.rows);
  const parts = split(
    raw.map((v) => (v ? cents(v) : 0)),
    free,
    percent,
  );
  const total = parts?.reduce((s, x) => s + x, 0);
  const rows = book.rows.filter(
    (r) => r.kind === "allocation" && r.status === "confirmed",
  );
  const colors = ["#1769b0", "#ad5196", "#087962", "#dc8829", "#664cb4"];
  async function submit() {
    if (await send({ op: "allocate", values: parts, revision: book.rev })) {
      set(buckets.map(() => ""));
      say(
        adult
          ? "Split saved. Profit is unchanged."
          : "Waiting for your grown-up to review this split.",
      );
    } else say("Please check available profit and try again.");
  }
  return (
    <section className="box pile">
      <h2>Give your profit a job</h2>
      <strong>Available profit · {usd(Math.max(free, 0))}</strong>
      <small>
        All confirmed profit less prior savings, splits and pending proposals. A
        split is a plan. No money moves. Record actual purchases separately,
        then adjust your plan in Money.
      </small>
      {free < 0 && (
        <div className="memo">
          Plans exceed current profit by {usd(-free)}. Review earlier
          allocations with a grown-up before assigning more.
        </div>
      )}
      {free > 0 && (
        <>
          <div className="pair">
            {["Dollars", "Percent"].map((x, i) => (
              <button
                className="light"
                key={x}
                aria-pressed={percent === !!i}
                onClick={() => {
                  mode(!!i);
                  set(buckets.map(() => ""));
                  say("");
                }}
              >
                {x}
              </button>
            ))}
          </div>
          <div className="inputGrid">
            {buckets.map((k, i) => (
              <label key={k}>
                {k} ({percent ? "%" : "$"})
                <input
                  value={raw[i]}
                  placeholder="0"
                  inputMode="decimal"
                  onChange={(e) => {
                    say("");
                    set(raw.map((x, j) => (i === j ? e.target.value : x)));
                  }}
                />
              </label>
            ))}
          </div>
          {parts ? (
            <>
              <div className="strip">
                {parts.map((v, i) => (
                  <i
                    key={i}
                    style={{
                      width: (100 * v) / free + "%",
                      background: colors[i],
                    }}
                  />
                ))}
              </div>
              {parts.map(
                (v, i) =>
                  v > 0 && (
                    <div className="head" key={i}>
                      <strong
                        style={{
                          borderLeft: "12px solid " + colors[i],
                          paddingLeft: 10,
                        }}
                      >
                        {buckets[i]}
                      </strong>
                      {usd(v)}
                    </div>
                  ),
              )}
              <p>Unassigned after this split · {usd(free - total)}</p>
              <button className="act" disabled={!total} onClick={submit}>
                {adult ? "Save split" : "Send split for approval"}
              </button>
            </>
          ) : (
            <p role="alert">
              Stay within available profit. Use up to two decimal places.
            </p>
          )}
        </>
      )}
      {msg && <p role="status">{msg}</p>}
      <h3>Assigned so far</h3>
      {buckets.map((k, i) => (
        <div className="head" key={k}>
          <Term name={k} />
          <strong>
            {usd(
              i === 0
                ? book.total.saved
                : rows.reduce((s, r) => s + r.parts[i], 0),
            )}
          </strong>
        </div>
      ))}
      {book.goal > 0 && (
        <>
          <progress
            value={Math.min(book.goal, book.total.saved)}
            max={book.goal}
            aria-label="Personal savings goal"
          />
          <b>
            {usd(book.total.saved)} of {usd(book.goal)}
          </b>
          {book.total.saved >= book.goal ? (
            <strong>🎉 Goal reached!</strong>
          ) : (
            book.total.saved >= book.goal / 2 && (
              <strong>⭐ At least halfway there!</strong>
            )
          )}
        </>
      )}
      <Related id="budget" />
    </section>
  );
}
export function MoneyTools(props) {
  const [tab, go] = useState(
    ["Reports", "What if?"].includes(props.open) ? props.open : "",
  );
  const views = {
    Reports: Reports,
    "What if?": Calculator,
    "Split profit": Allocation,
  };
  const View = views[tab];
  return (
    <>
      <div className="line tools">
        {Object.keys(views).map((k) => (
          <button
            className="sub"
            key={k}
            aria-pressed={tab === k}
            onClick={() => go(k === tab ? "" : k)}
          >
            {k}
          </button>
        ))}
      </div>
      {View && <View {...props} />}
    </>
  );
}
function CostNote({ sale, send, book }) {
  const [raw, enter] = useState(
    sale.unit_cost == null ? "" : String(sale.unit_cost / 100),
  );
  const [saved, report] = useState("");
  return (
    <details>
      <summary>Know the cost per {sale.label}?</summary>
      <div className="pile">
        <p>
          Latest sale · {sale.day} · {usd(sale.price)} each. Only include costs
          for one more unit, such as materials. This note never posts an
          expense. Check it again if you replace this sale.
        </p>
        <label>
          Extra cost per unit ($)
          <input
            inputMode="decimal"
            value={raw}
            onChange={(e) => {
              report("");
              enter(e.target.value);
            }}
          />
        </label>
        <button
          className="light"
          disabled={cents(raw) === null}
          onClick={async () => {
            if (
              await send({
                op: "basis",
                ref: sale.id,
                cents: cents(raw),
                revision: book.rev,
              })
            )
              report("Cost note saved.");
          }}
        >
          Save cost note
        </button>
        <small role="status">{saved}</small>
      </div>
    </details>
  );
}
export function Coaching({ book, b, adult, send }) {
  const product = lastProduct(book);
  const advice = coach(book, !adult && b.kid_age_range === "4-7");
  const family = adult && b.kid_id;
  const learning = (family ? book.child_learning : book.learning) || {};
  const done = Object.keys(learning).filter((k) => learning[k].completed);
  const practice = Object.keys(learning).filter((k) => learning[k].practice);
  const medals = milestones(
    family ? { ...book, badges: book.child_badges } : book,
  );
  return (
    <>
      <section className="box pile coach">
        <span className="tag">
          {family ? "Talk with " + b.kid_name : "Business coach"}
        </span>
        <h2>{advice.question}</h2>
        <p>{advice.evidence}</p>
        <p>{advice.activity}</p>
        <Listen
          text={advice.evidence + " " + advice.question + " " + advice.activity}
        />
        <details>
          <summary>Why this matters</summary>
          <p>{findLesson(advice.id).definition}</p>
          <Related id={advice.id} />
        </details>
        {adult && product && (
          <CostNote key={product.id} sale={product} {...{ book, send }} />
        )}
      </section>
      <details className="box">
        <summary>
          🏅 {family ? b.kid_name + " · " : ""}
          {medals.length} milestones · {done.length}{" "}
          {done.length === 1 ? "lesson" : "lessons"}
        </summary>
        <div className="pile">
          {medals.map((x) => (
            <b key={x}>⭐ {x}</b>
          ))}
          <h3>Completed lessons</h3>
          {done.length ? (
            done.map((x) => <Related key={x} id={x} />)
          ) : (
            <p>Choose a first lesson in Learn.</p>
          )}
          <h3>Practice together</h3>
          {practice.length ? (
            practice.map((x) => <Related id={x} key={x} />)
          ) : (
            <p>No exercises flagged for review.</p>
          )}
          {Object.values(learning).some(
            (x) => x.misses && !x.practice && x.proved,
          ) && <p>🌟 You solved a new example after trying again.</p>}
        </div>
      </details>
    </>
  );
}
