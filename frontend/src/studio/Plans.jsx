import { useState, useEffect } from "react";
import { useAuth } from "../lib/auth";
import { http } from "../lib/api";
import { usd } from "../pages/Landing";
import { Field, cents } from "./Money";
import { payoff } from "./numbers";
import { toast } from "sonner";

export function Plans({ b, book }) {
  const { user } = useAuth();
  const [status, set] = useState({}),
    [saving, save] = useState("5"),
    [orders, count] = useState("1"),
    [target, choose] = useState(book.tier === 1 ? 2 : 1);
  const prices = book.prices,
    levels = ["Start", "Grow", "Scale"],
    fee = prices[target] - prices[book.tier],
    value = cents(saving),
    valid = value !== null && /^\d{1,4}$/.test(orders);
  const impact = payoff(fee, value, Number(orders));
  async function refresh() {
    try {
      set((await http.get("/plans")).data);
    } catch {
      set({});
    }
  }
  useEffect(() => {
    if (!user.private_family) refresh();
  }, [user.private_family]);
  async function act(n) {
    if (
      !window.confirm(
        n > 0
          ? "Open test checkout for " + usd(prices[n]) + " per month?"
          : n === 0
            ? "Stop renewal after this paid period?"
            : "Resume renewal?",
      )
    )
      return;
    try {
      const { data } = await http.post("/plans/" + b.id + "/" + n);
      if (data.url) window.location.assign(data.url);
      else refresh();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Plan change unavailable");
    }
  }
  return (
    <div className="box pile">
      <h2>Family plan · {levels[book.tier]}</h2>
      <small>
        One plan covers all profiles. Only an adult can choose to upgrade.
        Records, practice and exports stay free.
      </small>
      <p>
        Eligible for {levels[book.eligible]} ·{" "}
        {status.enabled ? "Test mode" : "Purchasing is off"}
      </p>
      <details>
        <summary>When do tools open?</summary>
        <p>
          Grow · {usd(prices[1])}/month. Compare suppliers, repeat buyers and
          prices after one reviewed month with {usd(book.thresholds[0])} kept on
          at least three paid days.
        </p>
        <p>
          Scale · {usd(prices[2])}/month total. Plan time, help and four weeks
          of cash after Grow eligibility, two consecutive reviewed{" "}
          {usd(book.thresholds[1])} months and one comparable experiment. One
          business must qualify on its own.
        </p>
      </details>
      {book.tier < 2 && (
        <>
          <h3>Would it pay for itself?</h3>
          <select
            aria-label="Plan to compare"
            value={target}
            onChange={(e) => choose(Number(e.target.value))}
          >
            {[1, 2]
              .filter((t) => t > book.tier)
              .map((t) => (
                <option value={t} key={t}>
                  {levels[t]} · {usd(prices[t] - prices[book.tier])} extra per
                  month
                </option>
              ))}
          </select>
          <small>
            Only count extra savings made possible by the tool. You can compare
            prices yourself for free.
          </small>
          <div className="pair">
            <Field
              label="Savings per order ($)"
              value={saving}
              onChange={save}
            />
            <Field
              label="Orders per month"
              type="number"
              value={orders}
              onChange={count}
            />
          </div>
          <div className="memo" role="status">
            {valid ? (
              <>
                {value * Number(orders) < fee
                  ? book.tier
                    ? "Keep Grow."
                    : "Stay free for now."
                  : value * Number(orders) === fee
                    ? "It breaks even."
                    : "It could cover the cost."}{" "}
                Estimated change after the fee · {usd(impact.after)}.{" "}
                {value > 0
                  ? impact.count + " orders to cover it."
                  : "No savings to cover it."}
              </>
            ) : (
              "Check the amounts first."
            )}
          </div>
          {!book.tier &&
            status.enabled &&
            target <= book.eligible &&
            valid &&
            value * Number(orders) > fee && (
              <button className="act" onClick={() => act(target)}>
                Test {levels[target]} checkout
              </button>
            )}
        </>
      )}
      {!!book.tier && !!status.until && (
        <p>
          Access through {new Date(status.until * 1000).toLocaleDateString()}.
          To change tiers, end renewal and choose a new plan after this period.
          No overlapping fees.
        </p>
      )}
      {!!book.tier && status.enabled && (
        <button className="light" onClick={() => act(status.ending ? -1 : 0)}>
          {status.ending ? "Resume renewal" : "Cancel at period end"}
        </button>
      )}
    </div>
  );
}
