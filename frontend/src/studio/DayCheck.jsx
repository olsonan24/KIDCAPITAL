import { useState } from "react";
import { Listen } from "./Guide";
import { sum } from "./finance";
import { usd } from "./numbers";
import { Term } from "./Academy";
export const waitingDay = (r) =>
  r.status === "draft" && Boolean(r.batch || r.day_entry);
export function dayPreview(book, day) {
  const rows = book.rows.filter(
    (r) => r.day === day && (waitingDay(r) || r.status === "confirmed"),
  );
  const drafts = rows.filter(waitingDay);
  return drafts.length ? { rows, drafts, ...sum(rows) } : null;
}
export function DayCheck({ book, day, adult, b, send, edit }) {
  const [working, lock] = useState(false);
  const data = dayPreview(book, day);
  if (!data) return null;
  const { paid, cost, refund, kept, rows, drafts } = data;
  const message =
    "You sold " +
    usd(paid) +
    ". You spent " +
    usd(cost) +
    "." +
    (refund ? " You refunded " + usd(refund) + "." : "");
  const result =
    kept < 0
      ? usd(-kept) + " more spent than earned"
      : kept === 0
        ? "You broke even"
        : usd(kept) + " in profit";
  const name = b.kid_name || "";
  const status = adult ? "Check your child’s day" : "Waiting for your grown-up";
  return (
    <section
      className="box pile dayCheck"
      data-testid="day-check"
      aria-live="polite"
    >
      <div className="head">
        <span className="pendingBadge">{status}</span>
        <small>{day}</small>
      </div>
      <h2>
        {adult
          ? name
            ? name + "’s numbers"
            : "Day review"
          : "Nice work" + (name ? ", " + name : "") + "!"}
      </h2>
      <p>
        {adult
          ? "Check the sales and costs together before adding them to your reports."
          : message}
      </p>
      {adult &&
        rows
          .filter((r) =>
            ["sale", "cost", "refund", "startup", "fee"].includes(r.kind),
          )
          .map((r, i) => (
            <div className="head" key={r.id || i}>
              <span>
                {r.label || r.kind}
                {r.units > 1 ? " × " + r.units : ""}{" "}
                {r.status === "confirmed" && "· already checked"}
              </span>
              <b>
                {r.kind !== "sale" ? "−" : ""}
                {usd(r.cents)}
              </b>
            </div>
          ))}
      <div className="dayMath">
        <div>
          <Term name="Sales" />
          <b>{usd(paid)}</b>
        </div>
        <span>−</span>
        <div>
          <Term name="Expenses" />
          <b>{usd(cost)}</b>
        </div>
        {refund > 0 && (
          <>
            <span>−</span>
            <div>
              Refunds<b>{usd(refund)}</b>
            </div>
          </>
        )}
      </div>
      <div className="dayTotal">
        <strong>{result}</strong>
        <small>{adult ? "After approval" : "Your result while you wait"}</small>
      </div>
      {!adult && (
        <p>
          Your grown-up just needs to check these numbers. Then they’ll count in
          your reports.
        </p>
      )}
      <Listen
        text={message + " " + result + ". " + status}
        auto={!adult && b.assistance === "audio"}
      />
      {adult && (
        <>
          <small>
            {drafts.length} new {drafts.length === 1 ? "entry" : "entries"} ·
            Savings requests and payment checks stay separate.
          </small>
          <button
            className="act"
            disabled={working}
            onClick={async () => {
              lock(true);
              try {
                await send({ op: "approve_day", day, revision: book.rev });
              } finally {
                lock(false);
              }
            }}
          >
            {working ? "Checking…" : "Approve entire day"}
          </button>
        </>
      )}
      {edit && (
        <button className="light" onClick={edit}>
          Fix a mistake
        </button>
      )}
    </section>
  );
}
export function ChildToday({ book, user, b, go }) {
  const pending = book.rows.filter(waitingDay).at(-1);
  const m = book.monthly[book.today.slice(0, 7)] || {
    paid: 0,
    cost: 0,
    kept: 0,
    refund: 0,
  };
  const young = b.kid_age_range === "4-7",
    strategy = b.kid_age_range === "12-15",
    detailed = b.kid_age_range === "16+";
  const name = b.kid_name || user.name,
    left = Math.max(0, book.goal - book.total.saved);
  const result =
    m.kept > 0
      ? "You’ve made " + usd(m.kept) + " in profit this month!"
      : m.kept < 0
        ? "You’ve spent " + usd(-m.kept) + " more than you earned this month."
        : m.paid
          ? "You broke even this month."
          : "Let’s record your first day this month.";
  const prompt = young
    ? "Count what you sold. I’ll do the math!"
    : strategy
      ? "What would change if you tried a new price?"
      : detailed
        ? "Check your costs and margin before your next decision."
        : "What did you sell? We’ll subtract expenses to find profit.";
  return (
    <>
      {pending && <DayCheck book={book} b={b} day={pending.day} />}
      <section
        data-tour="overview"
        className={
          "box pile childToday " +
          (young
            ? "beginner"
            : strategy
              ? "strategy"
              : detailed
                ? "experienced"
                : "independent")
        }
      >
        {!pending && (
          <>
            <h2>Hey {name}! 👋</h2>
            <span className="tag">This month · Checked by your grown-up</span>
            <strong className="leadProfit">{result}</strong>
            {m.paid > 0 && (
              <div className="dayMath">
                <div>
                  {young ? "💰 " : ""}
                  <Term name="Sales" />
                  <b>{usd(m.paid)}</b>
                </div>
                <div>
                  {young ? "🧺 " : ""}
                  <Term name="Expenses" />
                  <b>{usd(m.cost)}</b>
                </div>
                <div>
                  <Term name={m.kept < 0 ? "Loss" : "Profit"} />
                  <b>{usd(Math.abs(m.kept))}</b>
                </div>
                {!!m.refund && (
                  <div>
                    Refunds<b>{usd(m.refund)}</b>
                  </div>
                )}
                {detailed && m.paid > m.refund && (
                  <div>
                    Margin
                    <b>{((100 * m.kept) / (m.paid - m.refund)).toFixed(1)}%</b>
                  </div>
                )}
              </div>
            )}
            {book.goal > 0 && (
              <>
                <progress
                  value={Math.min(book.goal, book.total.saved)}
                  max={book.goal}
                  aria-label="Savings goal"
                />
                <p>
                  {left
                    ? usd(left) +
                      " left to save for your " +
                      usd(book.goal) +
                      " goal."
                    : "You reached your savings goal!"}
                </p>
              </>
            )}
          </>
        )}
        <p>{prompt}</p>
        <button className="act" onClick={() => go("Money", "record")}>
          {young && <span aria-hidden="true">✏️ </span>}Record My Day
        </button>
        <Listen
          text={
            (pending ? "" : result + " ") +
            prompt +
            " Choose Record My Day. Your grown-up will check it with you."
          }
          auto={!pending && b.assistance === "audio"}
        />
        {strategy && (
          <button className="light" onClick={() => go("Money", "What if?")}>
            Try a price change
          </button>
        )}
        {detailed && (
          <button className="light" onClick={() => go("Money", "Reports")}>
            Review my financial report
          </button>
        )}
        {young && <p className="helper">Ask a grown-up to sit with you.</p>}
      </section>
    </>
  );
}
