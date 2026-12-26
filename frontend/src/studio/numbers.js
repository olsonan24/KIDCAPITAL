export const usd = (c) =>
  (c < 0 ? "−" : "") + "$" + (Math.abs(c) / 100).toFixed(c % 100 ? 2 : 0);
export function cents(x) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(x)) return null;
  const [d, f = ""] = String(x).split(".");
  const value = +d * 100 + +f.padEnd(2, "0");
  return value <= 100000000 ? value : null;
}
export function payoff(fee, saving, orders) {
  return {
    after: saving * orders - fee,
    count: saving > 0 ? Math.ceil(fee / saving) : null,
  };
}

// D.O.C.T.O.R.S. Use the checked day as the baseline for each alternative.
// The adults supply comparable delivered quotes and the cost of an extra sale.
export function compareDay(day, goal, info = {}) {
  const { original, quote, price, cost, units, same } = info;
  const base = {
    day,
    goal,
    evidence: info,
    review: "Check the next day with similar work and hours.",
  };
  const ask = (question) => ({ ...base, question });
  const valid = (n) => Number.isSafeInteger(n) && n >= 0;
  if (
    !day ||
    ![day.paid, day.cost, day.refund].every(valid) ||
    day.kept !== day.paid - day.cost - day.refund
  )
    return ask("Check the amounts and close the day first.");
  if (day.kept < 0)
    return ask(
      "You spent " +
        usd(-day.kept) +
        " more than you got. Which cost should we check?",
    );
  if (!day.paid) return ask("Was a job finished but still unpaid?");
  if (!valid(goal)) return ask("How much would you like to beat?");
  if (day.kept > goal)
    return ask("You beat that amount. What would help you do it again?");
  if (!valid(original) || original > day.cost)
    return ask("How much of that day’s cost was for this order?");
  if (!valid(quote))
    return ask("Can you get another quote including delivery?");
  if (!same)
    return ask(
      "Do the offers cover the same quantity and quality for the same time?",
    );
  if (
    !valid(price) ||
    !valid(cost) ||
    !valid(units) ||
    units < 1 ||
    units > 100000
  )
    return ask("What would each extra sale bring in and cost?");
  const saved = original - quote,
    contribution = price - cost;
  const supplier = day.kept + saved,
    volume = day.kept + units * contribution;
  return {
    ...base,
    gap: goal - day.kept + 1,
    saved,
    contribution,
    supplier,
    volume,
    match:
      contribution > 0 && saved > 0 ? Math.ceil(saved / contribution) : null,
    question:
      contribution <= 0
        ? "Extra sales at this price leave no extra money. Check the cost per sale."
        : Math.max(volume, supplier) <= goal
          ? "Neither guess beats the goal. What else could you check?"
          : supplier === volume
            ? "The results tie. Which takes less time?"
            : supplier > volume
              ? "Could you test that quote on one order?"
              : "How could you check whether extra buyers want it?",
    assumptions:
      "Each option starts from the same day. The quote assumes unchanged sales. Extra buyers are a guess. Other costs stay the same.",
  };
}
