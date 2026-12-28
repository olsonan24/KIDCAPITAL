import { useState, useRef } from "react";
import { cents, usd } from "./numbers";
import { Step } from "./Guide";
export function Term({ name }) {
  const [open, set] = useState(false);
  const meaning = {
    Sales: "Money customers paid your business.",
    Expenses: "Money your business spent.",
    Profit: "Money remaining after refunds and business expenses.",
    Loss: "When expenses exceed sales after refunds.",
    Savings: "Money you have chosen to set aside.",
  };
  return (
    <span>
      <button
        type="button"
        className="gloss"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {name}
      </button>
      {open && <small className="definition">{meaning[name]}</small>}
    </span>
  );
}
const dollars = (v) =>
  (v < 0 ? "−" : "") + "$" + (Math.abs(v) / 100).toFixed(2);
export function Result({ sales, cost, refund = 0 }) {
  const net = sales - cost - refund;
  return (
    <div className="pile">
      <div className="figures">
        {[
          ["Sales", sales],
          ...(refund ? [["Refunds", -refund]] : []),
          ["Expenses", cost],
          [net < 0 ? "Loss" : "Profit", net],
        ].map(([name, n]) => (
          <div className="head" key={name}>
            {name === "Refunds" ? name : <Term name={name} />}
            <strong>{dollars(n)}</strong>
          </div>
        ))}
      </div>
      <p className="memo">
        You sold {usd(sales)} worth of goods or services. You spent {usd(cost)}
        {refund ? " and returned " + usd(refund) + " to customers" : ""}.{" "}
        {net < 0
          ? "You’re " +
            usd(-net) +
            " away from covering your costs. Do you have supplies left for tomorrow?"
          : net === 0
            ? "You broke even."
            : "Your business earned " + usd(net) + " in profit."}
      </p>
    </div>
  );
}
export default function RecordDay({ book, b, send, adult, initial, cancel }) {
  const [day, date] = useState(initial || book.today),
    [step, set] = useState(0),
    [sales, items] = useState([]),
    [expenses, costs] = useState([]),
    [zero, confirm] = useState(false),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const loadedDay = useRef(null),
    snapshot = useRef(null),
    lock = useRef(false);
  const unit = b.plan?.unit || b.service_type?.slice(0, 80) || "item";
  const sale = () => ({
    kind: "sale",
    label: unit,
    price: b.weekly_price ? String(b.weekly_price) : "",
    units: "",
  });
  const rows = (step ? snapshot.current.rows : book.rows).filter(
    (r) => r.day === day && r.status !== "void",
  );
  const fixed = rows.filter((r) => !r.editable && r.status === "confirmed");
  const sum = (k) =>
    fixed.filter((r) => r.kind === k).reduce((v, r) => v + r.cents, 0);
  const otherCost =
    sum("startup") +
    sum("fee") +
    sum("cost") +
    fixed.reduce((v, r) => v + (r.fee || 0), 0);
  const total = sales.reduce(
    (s, r) => s + (cents(r.price) || 0) * (Number(r.units) || 0),
    sum("sale"),
  );
  const spent = expenses.reduce((s, r) => s + (cents(r.price) || 0), otherCost);
  const move = (n) => {
    warn("");
    set(n);
  };
  function load() {
    if (
      rows.some(
        (r) =>
          ["check", "disputed"].includes(r.status) ||
          (r.status === "draft" && !r.editable),
      )
    )
      return warn("Review outstanding payments with a grown-up first.");
    if (loadedDay.current === day && snapshot.current?.rev === book.rev)
      return move(1);
    loadedDay.current = day;
    snapshot.current = book;
    const lines = rows
      .filter((r) => r.editable)
      .map((r) => ({
        kind: r.kind,
        label: r.label || (r.kind === "sale" ? unit : "Supplies"),
        price: String(r.cents / r.units / 100),
        units: String(r.units),
      }));
    items(
      lines.some((r) => r.kind === "sale") || rows.length
        ? lines.filter((r) => r.kind === "sale")
        : [sale()],
    );
    costs(lines.filter((r) => r.kind === "cost"));
    confirm(false);
    move(1);
  }
  async function next() {
    if (!step) return load();
    if (sales.some((r) => !/^\d+$/.test(r.units)))
      return warn("Use whole numbers for quantities.");
    const lines = [...sales, ...expenses].map((r) => ({
      ...r,
      label: r.label.trim(),
      price: cents(r.price),
      units: Number(r.units),
    }));
    if (
      lines
        .slice(0, step === 1 ? sales.length : lines.length)
        .some(
          (r) =>
            !r.label ||
            !r.price ||
            !Number.isInteger(r.units) ||
            r.units < 1 ||
            r.units > 100000,
        )
    )
      return warn(
        "Add a name, a positive price and a whole quantity. Use up to two decimal places.",
      );
    if (
      lines.length > 80 ||
      total + spent - sum("sale") - otherCost > 100000000
    )
      return warn(
        "Check the amounts. Use up to 80 lines and $1,000,000 in total.",
      );
    if (step === 1) return move(2);
    if (!spent && !zero)
      return warn("Confirm zero expenses or add a purchase.");
    if (!lines.length && !adult)
      return warn("Include a sale or an expense to send for review.");
    if (step === 2) return move(3);
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      if (
        await send({
          op: "record",
          revision: snapshot.current.rev,
          lines,
          day,
          zero: !spent && zero,
        })
      )
        cancel(day);
      else
        warn(
          "Couldn’t save. Your entries are still here. If the book changed, go back to the date and reload the day.",
        );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function field(r, i, k, label, isSale = false) {
    const list = isSale ? sales : expenses,
      change = isSale ? items : costs;
    return (
      <label>
        {label}
        <input
          value={r[k]}
          required
          maxLength={k === "label" ? 80 : 10}
          inputMode={
            k === "units" ? "numeric" : k === "price" ? "decimal" : "text"
          }
          onChange={(e) =>
            change(
              list.map((x, j) => (i === j ? { ...x, [k]: e.target.value } : x)),
            )
          }
        />
      </label>
    );
  }
  const name = step === 1 ? "Sales" : step === 2 ? "Expenses" : "";
  return (
    <Step
      step={step + 1}
      count={4}
      title={
        [
          "Which day are we recording?",
          "What did you sell?",
          "What did you spend money on today?",
          "Your business report",
        ][step]
      }
      subtitle={
        [
          "Choose today or an earlier day.",
          "Enter what customers paid. We’ll multiply the price by the number sold.",
          "List each purchase once, even on a day with no sales.",
          adult
            ? "Check the numbers before saving."
            : "Your grown-up will check these numbers.",
        ][step]
      }
      audio={b.assistance === "audio"}
      next={next}
      back={() => (step ? move(step - 1) : cancel())}
      error={error}
      busy={busy}
      button={
        step === 3
          ? adult
            ? "Save My Day"
            : "Send to My Grown-Up"
          : "Continue"
      }
    >
      {name && <Term name={name} />}
      {!step && (
        <>
          <label>
            Business day
            <input
              type="date"
              required
              max={book.today}
              value={day}
              onChange={(e) => date(e.target.value)}
            />
          </label>
          {loadedDay.current === day && (
            <button
              type="button"
              className="sub"
              onClick={() => {
                loadedDay.current = null;
                load();
              }}
            >
              Reload saved entries and discard edits
            </button>
          )}
          {rows.length > 0 && (
            <div className="memo">
              <strong>Already recorded</strong>
              {rows.map((r, i) => (
                <p key={i}>
                  {r.label || r.kind} · {usd(r.cents)} · {r.status}
                </p>
              ))}
              <small>
                Editable sales and expenses will load for review. Other entries
                stay in place.
              </small>
            </div>
          )}
        </>
      )}
      {step === 1 && (
        <>
          {sales.map((r, i) => (
            <fieldset className="lineItem" key={i}>
              <legend>Sale {i + 1}</legend>
              {field(r, i, "label", "Item or service", true)}
              {field(
                r,
                i,
                "price",
                "How much did you charge for one " +
                  (r.label || "item") +
                  "? ($)",
                true,
              )}
              {field(r, i, "units", "How many did you sell?", true)}
              <strong aria-live="polite">
                {usd(cents(r.price) || 0)} × {r.units || 0} ={" "}
                {usd((cents(r.price) || 0) * (+r.units || 0))}
              </strong>
              <button
                className="sub"
                type="button"
                onClick={() => items(sales.filter((_, j) => i !== j))}
              >
                {sales.length === 1 ? "No sales to add" : "Remove sale"}
              </button>
            </fieldset>
          ))}
          {!sales.length && <p>No new sales.</p>}
          <button
            type="button"
            className="light"
            onClick={() =>
              items([...sales, { ...sale(), label: "", price: "" }])
            }
          >
            Add Another Sale
          </button>
          <strong>Sales · {dollars(total)}</strong>
        </>
      )}
      {step === 2 && (
        <>
          {expenses.map((r, i) => (
            <fieldset className="lineItem" key={i}>
              <legend>Expense {i + 1}</legend>
              {field(r, i, "label", "What did you buy?")}
              {field(r, i, "price", "How much did it cost? ($)")}
              <button
                type="button"
                className="sub"
                onClick={() => costs(expenses.filter((_, j) => i !== j))}
              >
                Remove expense
              </button>
            </fieldset>
          ))}
          <button
            className="light"
            type="button"
            onClick={() => {
              confirm(false);
              costs([
                ...expenses,
                { kind: "cost", price: "", label: "", units: "1" },
              ]);
            }}
          >
            {expenses.length ? "Add Another Expense" : "Add Expense"}
          </button>
          {!expenses.length && !otherCost && (
            <label className="tick">
              <input
                type="checkbox"
                checked={zero}
                onChange={(e) => confirm(e.target.checked)}
              />
              I checked. Zero expenses today.
            </label>
          )}
          <strong>Expenses · {dollars(spent)}</strong>
        </>
      )}
      {step === 3 && (
        <>
          <strong>{day}</strong>
          {[...sales, ...expenses].map((r, i) => (
            <div key={i} className="head">
              <span>
                {r.label} · {r.units} × {usd(cents(r.price))}
              </span>
              <b>{usd(r.units * cents(r.price))}</b>
            </div>
          ))}
          {fixed.length > 0 && (
            <small>
              Includes previously confirmed amounts. Linked sales, fees and
              refunds stay in the book.
            </small>
          )}
          {adult && rows.some((r) => r.status === "draft") && (
            <strong>Saving also approves the edited drafts above.</strong>
          )}
          <Result sales={total} cost={spent} refund={sum("refund")} />
          <button type="button" className="sub" onClick={() => move(1)}>
            Edit sales and expenses
          </button>
        </>
      )}
    </Step>
  );
}
