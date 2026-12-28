import { useState } from "react";
import {
  series,
  within,
  period,
  compare,
  delta,
  csv,
  sum,
  shift,
} from "./finance";
import { usd } from "./numbers";
import { Term } from "./Academy";

const metrics = {
  paid: "Sales",
  cost: "Expenses",
  kept: "Profit",
  cumulative: "Cumulative profit",
  savings: "Savings progress",
  recovery: "Startup cost recovery",
};
const pct = (n) => (n == null ? "—" : Number(n.toFixed(2)) + "%");
function download(rows) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "kidcapital-records.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function Calendar({ today, all, picks, set }) {
  const [month, change] = useState(today.slice(0, 7));
  const [start, end] = period(month + "-01", "Month");
  const keys = new Map(all.map((d) => [d.day, d]));
  return (
    <div className="pile">
      <label>
        Calendar month
        <input
          type="month"
          value={month}
          max={today.slice(0, 7)}
          onChange={(e) => {
            if (/^\d{4}-\d\d$/.test(e.target.value)) change(e.target.value);
          }}
        />
      </label>
      <div className="dates">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((x) => (
          <small key={x}>{x}</small>
        ))}
        {Array.from({ length: +end.slice(-2) }, (_, i) => {
          const d = shift(start, i),
            known = keys.get(d);
          return (
            <button
              key={d}
              aria-label={d + (known ? " recorded" : " missing")}
              aria-pressed={picks.includes(d)}
              style={{
                gridColumn: i ? undefined : new Date(start).getUTCDay() + 1,
              }}
              disabled={d > today}
              onClick={() =>
                set(
                  picks.includes(d)
                    ? picks.filter((x) => x !== d)
                    : [...picks, d],
                )
              }
            >
              {i + 1}
              {known && <b>•</b>}
            </button>
          );
        })}
      </div>
      <small>
        • Recorded or checked. Tap dates to add or remove them, even across
        months.
      </small>
      <p>{[...picks].sort().join(", ")}</p>
      <button className="sub" onClick={() => set([])}>
        Clear dates
      </button>
    </div>
  );
}
export function Reports({ book, adult, send }) {
  const today = book.today,
    all = series(book),
    first = all[0]?.day || today;
  const [preset, select] = useState("This month"),
    [start, from] = useState(first),
    [end, to] = useState(today),
    [picks, set] = useState([today]),
    [metric, show] = useState("kept"),
    [inspect, pick] = useState(""),
    [unit, change] = useState("Month"),
    [offset, back] = useState(0);
  const presets = {
    Today: [today, today],
    "Pick dates": null,
    "This week": [period(today, "Week")[0], today],
    "Last week": period(today, "Week", -1),
    "This month": [period(today, "Month")[0], today],
    "Last month": period(today, "Month", -1),
    "Year to date": [today.slice(0, 4) + "-01-01", today],
    ...Object.fromEntries(
      [...new Set(all.map((d) => d.day.slice(0, 4)))]
        .filter((y) => y < today.slice(0, 4))
        .map((y) => [y, [y + "-01-01", y + "-12-31"]]),
    ),
    "Custom range": [start, end],
    "All time": [first, today],
  };
  const range = presets[preset];
  const valid = range
    ? range[0] && range[1] && range[0] <= range[1] && range[1] <= today
    : picks.length > 0;
  const rows = valid
    ? all.filter((d) => (range ? within(d.day, range) : picks.includes(d.day)))
    : [];
  const totals = sum(rows.flatMap((d) => d.rows));
  const expected = valid
    ? range
      ? 1 + (Date.parse(range[1]) - Date.parse(range[0])) / 86400000
      : picks.length
    : 0;
  const max = rows.reduce((m, d) => Math.max(m, Math.abs(d[metric] || 0)), 1);
  const selected = rows.find((d) => d.day === inspect) || rows.at(-1);
  const [a, b] = compare(book, unit, offset);
  const complete = a.days === a.count && b.days === b.count;
  return (
    <section className="box pile reports">
      <h2>Business reports</h2>
      <p>Confirmed entries only · {book.today} in your business calendar</p>
      <label>
        Report dates
        <select
          value={preset}
          onChange={(e) => {
            select(e.target.value);
            pick("");
          }}
        >
          {Object.keys(presets).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {preset === "Custom range" && (
        <div className="pair">
          <label>
            From
            <input
              type="date"
              value={start}
              max={today}
              onChange={(e) => from(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={end}
              max={today}
              onChange={(e) => to(e.target.value)}
            />
          </label>
        </div>
      )}
      {!range && <Calendar {...{ today, all, picks, set }} />}
      {!valid ? (
        <p role="alert">Choose valid dates up to today.</p>
      ) : (
        <>
          <p>
            {range?.join(" → ")} · {rows.length} recorded{" "}
            {rows.length === 1 ? "day" : "days"} · {expected - rows.length}{" "}
            missing
          </p>
          {!rows.length ? (
            <p>
              No confirmed records or checked days. Missing days are unknown.
            </p>
          ) : (
            <>
              <div className="tiles">
                {Object.entries({
                  paid: "Sales",
                  cost: "Expenses",
                  kept: totals.kept < 0 ? "Loss" : "Profit",
                  refund: "Refunds",
                  units: "Units sold",
                  saved: "Savings",
                  margin: "Profit margin",
                }).map(([k, v]) => (
                  <div key={k}>
                    <Term name={v} />
                    <b>
                      {k === "margin"
                        ? pct(totals[k])
                        : k === "units"
                          ? totals[k]
                          : usd(totals[k])}
                    </b>
                  </div>
                ))}
              </div>
              <small>
                Margin uses net sales after refunds. A dash means net sales are
                zero or less. Savings shows contributions.
              </small>
              <label>
                Chart
                <select
                  aria-label="Chart"
                  value={metric}
                  onChange={(e) => show(e.target.value)}
                >
                  {Object.entries(metrics).map(([k, n]) => (
                    <option key={k} value={k}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {["cumulative", "savings", "recovery"].includes(metric) && (
                <small>
                  Running values include all recorded days through each selected
                  date. Startup recovery counts operating profit against paid
                  startup costs, capped at their total.
                </small>
              )}
              <div className="bars" aria-label={metrics[metric]}>
                {rows.map((d) => (
                  <button
                    key={d.day}
                    aria-pressed={d.day === selected.day}
                    onClick={() => pick(d.day)}
                  >
                    <span>{d.day}</span>
                    <span>
                      <i
                        style={{
                          width: (Math.abs(d[metric]) * 100) / max + "%",
                          background: d[metric] < 0 ? "#c34732" : "#137d78",
                        }}
                      />
                    </span>
                    <b>{d[metric] == null ? "—" : usd(d[metric])}</b>
                  </button>
                ))}
              </div>
              <div className="memo" aria-live="polite">
                <b>
                  {selected.day} ·{" "}
                  {book.closed.includes(selected.day)
                    ? "Checked"
                    : "Still open"}
                </b>
                {!selected.rows.length && <p>Confirmed zero activity</p>}
                {selected.rows.map((r, i) => (
                  <p key={i}>
                    {r.label || r.kind} · {usd(r.cents)}{" "}
                    {r.kind === "sale" && " · " + r.units + " sold"}{" "}
                    {r.fee > 0 && " · fee " + usd(r.fee)}
                  </p>
                ))}
                {metric === "recovery" && (
                  <p>Startup costs to date · {usd(selected.invested)}</p>
                )}
              </div>
              <details>
                <summary>Daily table</summary>
                <div className="scrollTable">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Day",
                          ...Object.values(metrics),
                          "Refunds",
                          "Units",
                          "Savings added",
                        ].map((n) => (
                          <th key={n}>{n}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((d) => (
                        <tr key={d.day}>
                          <td>
                            <button className="sub" onClick={() => pick(d.day)}>
                              {d.day}
                            </button>
                          </td>
                          {[
                            ...Object.keys(metrics),
                            "refund",
                            "units",
                            "saved",
                          ].map((k) => (
                            <td key={k}>
                              {d[k] == null
                                ? "—"
                                : k === "units"
                                  ? d[k]
                                  : usd(d[k])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
              {adult && (
                <button className="light" onClick={() => download(rows)}>
                  Export selected CSV
                </button>
              )}
              {book.badges?.report ? (
                <strong>✓ Report reviewed</strong>
              ) : (
                <button
                  className="act"
                  onClick={() => send({ op: "badge", choice: "report" })}
                >
                  I reviewed my report
                </button>
              )}
            </>
          )}
        </>
      )}
      <h3>Compare periods</h3>
      <div className="pair">
        <label>
          Compare by
          <select value={unit} onChange={(e) => change(e.target.value)}>
            {["Day", "Week", "Month", "Year"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Compare period
          <select value={offset} onChange={(e) => back(+e.target.value)}>
            <option value="0">Current to date</option>
            <option value="-1">Last full period</option>
          </select>
        </label>
      </div>
      {[a, b].map((v, i) => (
        <div key={i}>
          <b>{v.range.join(" → ")}</b>
          <p>
            {v.count} of {v.days} days checked
          </p>
          {v.totals ? (
            <small>
              Sales {usd(v.totals.paid)} · Expenses {usd(v.totals.cost)} ·
              Profit {usd(v.totals.kept)}
            </small>
          ) : (
            <p>Missing data</p>
          )}
        </div>
      ))}
      {complete ? (
        <div className="memo">
          {["paid", "cost", "kept"].map((k) => (
            <p key={k}>
              {metrics[k]} · {delta(a.totals[k], b.totals[k])}
            </p>
          ))}
          <small>
            Expenses can grow with orders or a supply purchase. Compare the
            number of days as well.
          </small>
        </div>
      ) : (
        <p>
          Check both periods before comparing changes. Missing days might change
          the result.
        </p>
      )}
    </section>
  );
}
