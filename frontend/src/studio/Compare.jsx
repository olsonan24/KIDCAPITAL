import { useState } from "react";
import { Field } from "./Money";
import { cents, usd, compareDay } from "./numbers";
export default function Compare({ day }) {
  const [v, set] = useState({});
  const fields = {
    goal: "Amount to beat ($)",
    original: "Order you paid for, with delivery ($)",
    quote: "New quote with delivery ($)",
    price: "Price per extra sale ($)",
    cost: "Cost per extra sale ($)",
    units: "Extra sales to try",
  };
  const result = compareDay(day, cents(v.goal), {
    ...Object.fromEntries(
      Object.keys(fields).map((key) => [key, cents(v[key])]),
    ),
    units: /^\d+$/.test(v.units) ? Number(v.units) : null,
    same: v.same,
  });
  return (
    <details>
      <summary>Compare a quote with more sales</summary>
      <div className="pile">
        <p>
          Start with {usd(day.kept)} kept on the last checked day. These guesses
          stay out of your records.
        </p>
        {day.kept >= 0 && day.paid > 0 && (
          <>
            {Object.entries(fields).map(([key, label]) => (
              <Field
                key={key}
                label={label}
                value={v[key] || ""}
                onChange={(x) => set({ ...v, [key]: x })}
              />
            ))}
            <label className="tick">
              <input
                type="checkbox"
                checked={!!v.same}
                onChange={(e) => set({ ...v, same: e.target.checked })}
              />
              Same quantity, quality and time period.
            </label>
          </>
        )}
        <div className="memo pile" role="status">
          {result.volume !== undefined && (
            <>
              <p>
                You need at least {usd(result.gap)} more to beat{" "}
                {usd(result.goal)}.
              </p>
              <p>New quote · keep {usd(result.supplier)}.</p>
              <p>
                Extra sales · keep {usd(result.volume)}. Each adds{" "}
                {usd(result.contribution)}.
              </p>
              {result.match && (
                <p>{result.match} extra sales would cover the savings.</p>
              )}
              <small>{result.assumptions}</small>
            </>
          )}
          <strong>{result.question}</strong>
          <small>{result.review}</small>
        </div>
      </div>
    </details>
  );
}
