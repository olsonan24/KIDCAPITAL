import { DayCheck, waitingDay } from "./DayCheck";
import { Term } from "./Academy";
import { MoneyTools } from "./Tools";
import { buckets } from "./finance";
import { useState, useRef, useEffect } from "react";
import { Game, usd } from "../pages/Landing";
import Workshop from "./Workshop";
import RecordDay from "./RecordDay";
import { toast } from "sonner";
import { cents } from "./numbers";
export { cents };
export function Field({
  label,
  value,
  onChange,
  max,
  required = true,
  type = "text",
  ...rest
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        required={required}
        value={value}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        {...(type === "text"
          ? { inputMode: "decimal", pattern: "[0-9]{1,7}([.][0-9]{1,2})?" }
          : {})}
        {...rest}
      />
    </label>
  );
}
const kinds = {
  sale: "Sales",
  cost: "Expenses",
  owed: "Still owed",
  startup: "Startup cost",
  fee: "Fee",
  tax: "Tax held separately",
  save: "Set aside savings",
  funding: "Funding or loan",
  refund: "Refund",
};
export function Report({ s, pro = false, closed = false }) {
  const net = s.paid - s.refund;
  return (
    <div className="pile">
      <div className="head">
        <Term name="Sales" />
        <b>{usd(s.paid)}</b>
      </div>
      {!!s.refund && (
        <div className="head">
          <Term name="Refunds" />
          <b>− {usd(s.refund)}</b>
        </div>
      )}
      <div className="head">
        <span>
          <Term name="Expenses" /> {s.fees > 0 && "(fees included)"}
        </span>
        <b>− {usd(s.cost)}</b>
      </div>
      <div className={"memo " + (closed ? (s.kept < 0 ? "loss" : "ok") : "")}>
        <strong>
          {closed
            ? pro
              ? (s.kept < 0 ? "Loss" : "Profit") + " before income tax"
              : s.kept < 0
                ? "Loss"
                : "Profit"
            : "So far · check all costs"}
        </strong>
        <div className="cash">{usd(s.kept)}</div>
        {s.kept < 0 && (
          <p>
            You spent {usd(-s.kept)} more than you got. Which cost should we
            check?
          </p>
        )}
        {pro && (
          <small>
            {net > 0
              ? "Cash margin " +
                ((100 * s.kept) / net).toFixed(1) +
                "% of net sales. "
              : ""}
            Cash moves when paid. Accounting profit can include unpaid sales and
            costs over time.
          </small>
        )}
      </div>
      {!!s.owed && <p>Still owed · {usd(s.owed)}</p>}
    </div>
  );
}
export function Money({
  b,
  book,
  adult,
  send,
  open,
  go,
  device = false,
  tour,
  setTour,
}) {
  const [record, show] = useState(open === "record");
  const firstReview =
    open === "review"
      ? book.rows.find(waitingDay) ||
        book.rows.find((x) => ["draft", "check", "disputed"].includes(x.status))
      : null;
  const [d, date] = useState(firstReview?.day || book.today),
    [kind, set] = useState(["sale", "cost", "owed"].includes(open) ? open : ""),
    [amount, amt] = useState(""),
    [units, qty] = useState("1"),
    [ref, link] = useState(""),
    [pro, terms] = useState(adult && !b.kid_id && !device),
    [goal, target] = useState(""),
    [play, start] = useState(null),
    [agree, agreeTo] = useState(""),
    [review, preview] = useState(false);
  const goalBox = useRef(null);
  useEffect(() => {
    if (open === "goal") goalBox.current?.scrollIntoView({ block: "center" });
  }, [open]);
  const s = book.daily[d],
    m = d.slice(0, 7),
    rows = book.rows.filter((x) => x.day === d),
    closed = book.closed.includes(d);
  const days = book.pair || [];
  const previous = book.closed
    .filter((k) => k < d && book.daily[k]?.paid > 0)
    .at(-1);
  const comparable = !!previous && agree === previous + d;
  const pair = days.map((k) => [
    book.daily[k].paid,
    book.daily[k].cost + book.daily[k].refund,
  ]);
  const ready = days.length === 2 && pair.flat().every((v) => v <= 99999);
  function entry(k, r = "", val = "") {
    set(k);
    link(r);
    amt(val);
    qty("1");
    preview(false);
  }
  async function save(e) {
    e.preventDefault();
    if (d && d > book.today)
      return toast.error("Choose today or an earlier day.");
    if (!d) return toast.error("Pick a day first.");
    if (!cents(amount))
      return toast.error("Use a positive amount with up to two decimals.");
    if (!review) return preview(true);
    if (
      await send({
        op: "entry",
        day: d,
        kind,
        cents: cents(amount),
        units: Number(units),
        ref,
      })
    )
      entry("");
  }
  if (record)
    return (
      <RecordDay
        {...{ b, book, adult, send }}
        initial={d}
        cancel={(day) => {
          if (day) date(day);
          show(false);
          window.scrollTo(0, 0);
        }}
      />
    );
  if (play)
    return (
      <div className="kc moneyGame">
        <Game days={pair} exit={() => start(null)} />
      </div>
    );
  if (kind)
    return (
      <form className="box" onSubmit={save}>
        <h2>{kinds[kind]}</h2>
        {!review ? (
          <>
            {!ref && (
              <label>
                What happened?
                <select value={kind} onChange={(e) => entry(e.target.value)}>
                  {Object.entries(kinds)
                    .filter(
                      ([k]) =>
                        k !== "refund" &&
                        (adult || ["sale", "cost", "owed"].includes(k)),
                    )
                    .map(([k, t]) => (
                      <option key={k} value={k}>
                        {t}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <Field label="Total dollars" value={amount} onChange={amt} />
            {kind === "sale" && (
              <Field
                type="number"
                min="1"
                step="1"
                max="100000"
                label="How many items or jobs?"
                value={units}
                onChange={qty}
              />
            )}
            <Field
              type="date"
              label="Day"
              value={d}
              max={book.today}
              onChange={date}
            />
            <small>
              {kind === "tax"
                ? "Enter only the tax you collected."
                : adult
                  ? "Leave out sales tax. Check for an existing payment first."
                  : "Use real amounts. Ask a grown-up if you’re unsure."}
            </small>
          </>
        ) : (
          <>
            <h1>{usd(cents(amount))}</h1>
            <p>
              {d} · {kind === "sale" ? units + " sold" : ""}
            </p>
            <button
              type="button"
              className="light"
              onClick={() => preview(false)}
            >
              Edit
            </button>
          </>
        )}
        <button className="act">
          {review
            ? adult
              ? "Confirm entry"
              : "Send to a grown-up"
            : "Check entry"}
        </button>
        <button type="button" className="sub" onClick={() => entry("")}>
          Cancel
        </button>
      </form>
    );
  const pending = book.rows.filter((r) =>
    ["draft", "check", "disputed"].includes(r.status),
  );
  return (
    <>
      <DayCheck {...{ book, day: d, adult, b, send }} edit={() => show(true)} />
      <div className="box pile">
        <h2>Money</h2>
        <button
          className="act"
          data-tour="record"
          onClick={() => (tour === 7 ? setTour(8) : show(true))}
        >
          Record My Day
        </button>
        {!adult && b.kid_age_range === "4-7" ? (
          <details>
            <summary>More money tools</summary>
            <MoneyTools {...{ book, b, adult, send }} />
          </details>
        ) : (
          <MoneyTools {...{ book, b, adult, send, open }} />
        )}
        {adult && !device && <Workshop {...{ book, b }} />}
        <details>
          <summary>More Options</summary>
          <div className="pile">
            <div className="pair">
              <button className="act" onClick={() => entry("sale")}>
                Add a single sale
              </button>
              <button className="light" onClick={() => entry("cost")}>
                Add an expense
              </button>
            </div>
            <button className="sub" onClick={() => entry("owed")}>
              Still owed
            </button>
            {adult && (
              <label className="tick">
                <input
                  type="checkbox"
                  checked={pro}
                  onChange={() => terms(!pro)}
                />{" "}
                Show business words
              </label>
            )}
          </div>
        </details>
        {pending.some((r) => !waitingDay(r) || r.day !== d) && (
          <div className="memo">
            {adult ? "Review needed" : "Waiting for your grown-up"} ·{" "}
            {pending.length}
            {adult &&
              [...new Set(pending.map((r) => r.day))].map((x) => (
                <button key={x} className="sub" onClick={() => date(x)}>
                  Review {x}
                </button>
              ))}
          </div>
        )}
        <Field
          label="Choose day"
          type="date"
          max={book.today}
          value={d}
          onChange={date}
        />
        <div className="line">
          {Object.keys(book.daily)
            .sort()
            .reverse()
            .slice(0, 8)
            .map((x) => (
              <button className="light" key={x} onClick={() => date(x)}>
                {x.slice(5)} {book.closed.includes(x) ? "✓" : ""}
              </button>
            ))}
        </div>
        {rows.some(waitingDay) ? null : s ? (
          <Report s={s} closed={closed} pro={pro} />
        ) : (
          <p>No entries this day. Did anyone pay you?</p>
        )}
        {!rows.some(waitingDay) && rows.some((r) => r.editable) && (
          <button className="light" onClick={() => show(true)}>
            Review or correct this day
          </button>
        )}
        {rows
          .filter((r) => r.status !== "void" && !waitingDay(r))
          .map((r, i) => (
            <div key={r.id || i} className="item pile">
              <div className="head">
                <b>
                  {r.label || kinds[r.kind] || "Profit split"} · {usd(r.cents)}
                </b>
                <small>
                  {{
                    draft: "Waiting for your grown-up",
                    confirmed: "Checked",
                    check: "Check payment",
                    settled: "Paid",
                    void: "Removed",
                    matched: "Matched",
                    disputed: "Under review",
                  }[r.status] || r.status}
                  {r.source === "stripe" ? " · Stripe" : ""}
                </small>
              </div>
              {r.parts && (
                <p>
                  {r.parts
                    .map((v, i) => (v ? buckets[i] + " " + usd(v) : null))
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {adult && (
                <div className="line">
                  {r.status === "draft" && (
                    <button
                      className="light"
                      onClick={() => send({ op: "approve", ref: r.id })}
                    >
                      Approve
                    </button>
                  )}
                  {r.status === "check" && (
                    <PaymentReview key={r.id} r={r} book={book} send={send} />
                  )}
                  {r.status === "confirmed" && r.kind === "owed" && (
                    <button
                      className="light"
                      onClick={() => {
                        date(book.today);
                        entry("sale", r.id, String(r.cents / 100));
                      }}
                    >
                      Paid today
                    </button>
                  )}
                  {r.source === "manual" &&
                    r.status === "confirmed" &&
                    r.kind === "sale" && (
                      <button
                        className="sub"
                        onClick={() => entry("refund", r.id)}
                      >
                        Refund
                      </button>
                    )}
                  {r.source === "manual" &&
                    ["confirmed", "draft"].includes(r.status) && (
                      <button
                        className="sub"
                        onClick={() => {
                          if (
                            window.confirm(
                              "Remove this entry from totals? You can add a corrected entry. The original stays in history.",
                            )
                          )
                            send({ op: "void", ref: r.id });
                        }}
                      >
                        Fix a mistake
                      </button>
                    )}
                </div>
              )}
            </div>
          ))}
        {adult && rows.some((r) => r.status === "void") && (
          <details>
            <summary>Correction history</summary>
            {rows
              .filter((r) => r.status === "void")
              .map((r) => (
                <p key={r.id}>
                  {r.label || r.kind} · {usd(r.cents)} · replaced or voided
                </p>
              ))}
          </details>
        )}
        {adult && !closed && s?.paid > 0 && previous && (
          <label className="tick">
            <input
              type="checkbox"
              checked={comparable}
              onChange={(e) => agreeTo(e.target.checked ? previous + d : "")}
            />
            Similar hours and work as {previous}. Use both days’ totals in our
            private challenge.
          </label>
        )}
        {!s && adult && d && (
          <button
            className="light"
            onClick={() => {
              if (
                window.confirm(
                  "No payments or costs on this day? Close it with zero for both.",
                )
              )
                send({ op: "day", choice: "zero", day: d });
            }}
          >
            Close a quiet day
          </button>
        )}
        {s && adult && !closed && !rows.some(waitingDay) && (
          <button
            className="act"
            onClick={() =>
              send({
                op: "day",
                comparable,
                ref: comparable ? previous : "",
                choice: s.cost ? "checked" : "zero",
                day: d,
              })
            }
          >
            {s.cost
              ? "All costs recorded. Close day"
              : "I checked. Zero costs. Close day"}
          </button>
        )}
        <button className="sub" onClick={() => go("Learn")}>
          How much did I keep?
        </button>
        {ready && (
          <>
            <button className="light" onClick={() => start("compare")}>
              Stump a grown-up · two approved days
            </button>
            <small>
              Compare two reviewed days with similar work. Only totals appear.
            </small>
          </>
        )}
      </div>
      <div className="box pile">
        <h2 ref={goalBox}>Savings goal</h2>
        <p>
          Set aside {usd(book.total.saved)}{" "}
          {book.goal > 0 && "of " + usd(book.goal)}. Moving savings does not
          change your costs.
        </p>
        {adult && (
          <>
            <Field label="Goal ($)" value={goal} onChange={target} />
            <button
              className="light"
              onClick={() =>
                cents(goal) !== null
                  ? send({ op: "goal", cents: cents(goal) })
                  : toast.error("Add an amount")
              }
            >
              Set goal
            </button>
            <button className="sub" onClick={() => entry("save")}>
              Set aside money
            </button>
          </>
        )}
      </div>
      {adult && (
        <div className="box pile">
          <h2>Monthly review · {m}</h2>
          <details>
            <summary>Check older payments</summary>
            <p>
              Compare your bank and checkout records with each date above. Enter
              missing receipts once, on the date paid, and record any fees once.
              {!device &&
                "Match a checkout to its manual entry before approving. "}{" "}
              Jobs alone do not count as money.
            </p>
          </details>
          {book.monthly[m] && (
            <>
              <Report
                s={book.monthly[m]}
                pro
                closed={book.months.includes(m)}
              />
              {book.months.includes(m) ? (
                <p>Reviewed ✓</p>
              ) : (
                m < book.today.slice(0, 7) && (
                  <button
                    className="act"
                    onClick={() => send({ op: "month", day: d })}
                  >
                    Confirm all days and close month
                  </button>
                )
              )}
            </>
          )}
          <a
            className="light"
            download="my-cashbook.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(book, null, 2))
            }
          >
            Download my records
          </a>
        </div>
      )}
    </>
  );
}

function PaymentReview({ r, book, send }) {
  const [fee, setFee] = useState(""),
    [match, select] = useState("");
  return (
    <div className="pile">
      <p>
        Compare this Stripe payment with your records. Include its fee once,
        here only.
      </p>
      <Field label="Actual fee ($)" value={fee} onChange={setFee} />
      <label>
        Same sale already recorded?
        <select value={match} onChange={(e) => select(e.target.value)}>
          <option value="">No duplicate</option>
          {book.rows
            .filter(
              (x) =>
                x.kind === "sale" &&
                x.status === "confirmed" &&
                x.source === "manual" &&
                x.cents === r.cents,
            )
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.day} · {usd(x.cents)} · {x.id.slice(0, 5)}
              </option>
            ))}
        </select>
      </label>
      <button
        className="light"
        onClick={async () => {
          if (cents(fee) === null)
            return toast.error("Enter the fee, including zero.");
          if (
            await send({
              op: match ? "match" : "approve",
              ref: r.id,
              match_id: match,
              fee: cents(fee),
              choice: "fees_checked",
            })
          ) {
            setFee("");
            select("");
          }
        }}
      >
        Confirm fee and payment
      </button>
    </div>
  );
}
