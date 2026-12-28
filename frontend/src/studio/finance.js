import { usd } from "./numbers";
export const buckets = [
  "Savings",
  "Spending",
  "Reinvestment",
  "Giving",
  "Tax reserve",
];
export const confirmed = (book) =>
  book.rows.filter((r) => r.status === "confirmed");
export function amounts(r) {
  const paid = r.kind === "sale" ? r.cents : 0;
  const refund = r.kind === "refund" ? r.cents : 0;
  const cost = ["cost", "startup", "fee"].includes(r.kind)
    ? r.cents
    : paid
      ? r.fee || 0
      : 0;
  return {
    paid,
    cost,
    refund,
    kept: paid - cost - refund,
    units: paid ? r.units : 0,
    saved: r.kind === "save" ? r.cents : r.parts?.[0] || 0,
    startup: r.kind === "startup" ? r.cents : 0,
  };
}
export function sum(rows) {
  const result = amounts({});
  for (const r of rows) {
    const delta = amounts(r);
    for (const k of Object.keys(result)) result[k] += delta[k];
  }
  const net = result.paid - result.refund;
  return { ...result, margin: net > 0 ? (100 * result.kept) / net : null };
}
export function balance(rows, funding = false) {
  const settled = rows.filter((r) => r.status === "confirmed");
  return (
    sum(settled).kept +
    settled.reduce(
      (s, r) => s + (funding && r.kind === "funding" ? r.cents : 0),
      0,
    ) -
    rows.reduce(
      (s, r) =>
        s +
        (["draft", "confirmed"].includes(r.status) &&
        ["save", "allocation"].includes(r.kind)
          ? r.cents
          : 0),
      0,
    )
  );
}
export function split(raw, total, percent) {
  if (raw.length !== 5 || !raw.every((n) => Number.isSafeInteger(n) && n >= 0))
    return null;
  const value = raw.reduce((s, x) => s + x, 0);
  if (total <= 0 || value > (percent ? 10000 : total)) return null;
  if (!percent) return raw;
  // Carry fractions across buckets so 100% always assigns the last cent.
  let running = 0,
    used = 0;
  return raw.map((n) => {
    running += n;
    const due = Number((BigInt(total) * BigInt(running)) / 10000n);
    const x = due - used;
    used = due;
    return x;
  });
}
export function projection(price, quantity, variable, fixed, startup, target) {
  if (
    ![price, quantity, variable, fixed, startup, target].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 100000000,
    ) ||
    quantity > 100000
  )
    return null;
  const contribution = price - variable,
    base = fixed + startup,
    paid = price * quantity,
    cost = variable * quantity + base,
    kept = paid - cost;
  const required = (n) =>
    n === 0 ? 0 : contribution > 0 ? Math.ceil(n / contribution) : null;
  return {
    contribution,
    paid,
    cost,
    kept,
    margin: paid ? (100 * kept) / paid : null,
    even: required(base),
    goal: required(base + target),
  };
}
const iso = (d) => d.toISOString().slice(0, 10);
export function shift(day, n) {
  return iso(new Date(Date.parse(day) + n * 86400000));
}
export function period(day, unit, offset = 0) {
  const d = new Date(day),
    y = d.getUTCFullYear(),
    m = d.getUTCMonth();
  if (unit === "Day") {
    const x = shift(day, offset);
    return [x, x];
  }
  if (unit === "Week") {
    const x = shift(day, offset * 7 - ((d.getUTCDay() + 6) % 7));
    return [x, shift(x, 6)];
  }
  const month = unit === "Month";
  return [
    iso(new Date(Date.UTC(month ? y : y + offset, month ? m + offset : 0, 1))),
    iso(
      new Date(
        Date.UTC(month ? y : y + offset, month ? m + offset + 1 : 12, 0),
      ),
    ),
  ];
}
export function comparable(day, unit, offset = 0) {
  const [start, end] = period(day, unit, offset),
    [prev, last] = period(day, unit, offset - 1);
  if (end <= day)
    return [
      [start, end],
      [prev, last],
    ];
  const n =
    Math.min(
      Date.parse(day) - Date.parse(start),
      Date.parse(last) - Date.parse(prev),
    ) / 86400000;
  return [
    [start, shift(start, n)],
    [prev, shift(prev, n)],
  ];
}
export function delta(v, prev) {
  const d = v - prev;
  return prev > 0
    ? (d > 0 ? "+" : "") + Number(((100 * d) / prev).toFixed(1)) + "%"
    : (d > 0 ? "+" : "") + usd(d);
}
export const within = (d, [a, b]) => d >= a && d <= b;
export function series(book) {
  const groups = new Map(book.closed.map((day) => [day, []]));
  for (const r of confirmed(book)) {
    if (!groups.has(r.day)) groups.set(r.day, []);
    groups.get(r.day).push(r);
  }
  let cumulative = 0,
    savings = 0,
    invested = 0;
  return Array.from(groups.keys())
    .sort()
    .map((day) => {
      const rows = groups.get(day),
        totals = sum(rows);
      cumulative += totals.kept;
      savings += totals.saved;
      invested += totals.startup;
      return {
        ...totals,
        day,
        rows,
        cumulative,
        savings,
        recovery: invested
          ? Math.min(invested, Math.max(0, cumulative + invested))
          : null,
        invested,
      };
    });
}
export function compare(book, unit, offset = 0) {
  return comparable(book.today, unit, offset).map((range) => {
    const rows = confirmed(book).filter((r) => within(r.day, range));
    const count = book.closed.filter((d) => within(d, range)).length;
    return {
      range,
      count,
      days: 1 + (Date.parse(range[1]) - Date.parse(range[0])) / 86400000,
      totals: rows.length || count ? sum(rows) : null,
    };
  });
}
export function lastProduct(book) {
  return confirmed(book)
    .filter((r) => r.kind === "sale" && r.price)
    .sort((a, b) => a.day.localeCompare(b.day))
    .at(-1);
}
export function coach(book, young = false) {
  const rows = confirmed(book),
    t = sum(rows),
    days = series(book).filter((d) => book.closed.includes(d.day));
  const [now, prev] = compare(book, "Week");
  const x = now.totals,
    y = prev.totals;
  const tip = (id, evidence, question, activity) => ({
    id,
    evidence,
    question,
    activity,
  });
  const costs = rows
    .filter((r) => r.kind === "cost")
    .sort((a, b) => b.cents - a.cents);
  const loss = days.slice(-2).filter((d) => d.kept < 0);
  const product = lastProduct(book);
  if (young && days.length) {
    const day = days.at(-1);
    return tip(
      day.kept < 0 ? "expenses" : "profit",
      day.day +
        " · You sold " +
        usd(day.paid) +
        ", gave back " +
        usd(day.refund) +
        " and spent " +
        usd(day.cost) +
        ".",
      day.kept < 0 ? "Do you have supplies left?" : "How much is left?",
      day.kept < 0
        ? "Choose one thing you bought. Show a grown-up how you used it."
        : "Use play coins to show " + usd(day.kept) + ".",
    );
  }
  if (
    product?.unit_cost != null &&
    t.startup > 0 &&
    t.kept < 0 &&
    product.price > product.unit_cost
  ) {
    const unit = product.price - product.unit_cost;
    return tip(
      "break",
      "A " +
        product.label +
        " at " +
        usd(product.price) +
        " adds " +
        usd(unit) +
        " after " +
        usd(product.unit_cost) +
        " in extra costs. The remaining gap is " +
        usd(-t.kept) +
        ".",
      "What could cover that gap?",
      "At this price and cost, " +
        Math.ceil(-t.kept / unit) +
        " more sales would cover it if nothing else changed. Check whether there is demand.",
    );
  }
  if (loss.length === 2 || x?.kept < 0) {
    const biggest = costs[0];
    return tip(
      "expenses",
      loss.length === 2
        ? "The last two checked days had losses of " +
            loss.map((d) => usd(-d.kept)).join(" and ") +
            "."
        : "This week so far, expenses and refunds exceeded sales by " +
            usd(-x.kept) +
            ".",
      "Do you have supplies left for another day?",
      biggest
        ? "Check your largest recorded purchase, " +
            (biggest.label || "supplies") +
            " at " +
            usd(biggest.cents) +
            ". Compare the same amount elsewhere."
        : "Check one receipt together. Was it a one-time cost?",
    );
  }
  if (t.startup && t.kept < 0)
    return tip(
      "startup",
      usd(t.startup) +
        " went into starting up. You are " +
        usd(-t.kept) +
        " short of covering all recorded costs.",
      "What does one extra sale cost?",
      "Try the calculator with a known price and supply cost.",
    );
  if (x && y && now.count === now.days && prev.count === prev.days) {
    const fast =
      y.paid > 0 &&
      y.cost > 0 &&
      x.cost > y.cost &&
      BigInt(x.cost) * BigInt(y.paid) > BigInt(y.cost) * BigInt(x.paid);
    return tip(
      fast ? "supplier" : "growth",
      "This week to date vs the same days last week. Sales " +
        delta(x.paid, y.paid) +
        ", expenses " +
        delta(x.cost, y.cost) +
        ", profit " +
        delta(x.kept, y.kept) +
        ". You sold " +
        x.units +
        " units vs " +
        y.units +
        ".",
      fast
        ? "Costs grew faster than sales. Did you buy ahead?"
        : "Which change might explain the difference?",
      fast
        ? "Compare two equal packs including delivery."
        : "Choose one small test for a similar day.",
    );
  }
  if (product?.unit_cost != null) {
    const unit = product.price - product.unit_cost;
    return tip(
      "price",
      product.label +
        " · " +
        usd(product.price) +
        " minus " +
        usd(product.unit_cost) +
        " variable cost leaves " +
        usd(unit) +
        " before fixed costs per sale.",
      unit > 0
        ? "Could a price change affect demand?"
        : "Could you spend less on each unit?",
      "Compare the same item at two prices and different quantities in What if.",
    );
  }
  if (book.goal && t.saved > 0 && t.saved < book.goal)
    return tip(
      "goals",
      "You saved " + usd(t.saved) + " of " + usd(book.goal) + ".",
      "How could you close the " + usd(book.goal - t.saved) + " gap?",
      "Pick a small share of available profit to set aside.",
    );
  if (costs.length) {
    const r = costs[0];
    return tip(
      "supplier",
      "You paid " +
        usd(r.cents) +
        " for " +
        (r.label || "supplies") +
        " on " +
        r.day +
        ".",
      "Can you find the same amount for less?",
      "Compare two quotes with delivery and quality included.",
    );
  }
  const sale = product;
  if (sale)
    return tip(
      "price",
      sale.units +
        " × " +
        usd(sale.price) +
        " = " +
        usd(sale.cents) +
        " in sales.",
      "Do you know the extra cost for one more?",
      "Try a different price and quantity in What if. Demand can change.",
    );
  return tip(
    "report",
    "You have " +
      days.length +
      " checked days. A blank day may be missing records.",
    "What came in and what went out?",
    "Check a day together before comparing weeks.",
  );
}
export function milestones(book) {
  const days = series(book),
    closed = new Set(book.closed);
  return [
    ["Business created", true],
    ["First sale", days.some((d) => d.paid)],
    ["First profitable day", days.some((d) => d.kept > 0 && closed.has(d.day))],
    ["Report reviewed", book.badges?.report],
    ["Savings goal reached", book.goal > 0 && book.total.saved >= book.goal],
    ["Break-even calculated", book.badges?.calculator],
    ["Experiment reviewed", book.trials.some((t) => t.result && !t.stale)],
    [
      "Seven checked days in a row",
      book.closed.some((d) =>
        Array.from({ length: 7 }, (_, i) => closed.has(shift(d, -i))).every(
          Boolean,
        ),
      ),
    ],
  ]
    .filter((x) => x[1])
    .map((x) => x[0]);
}
export function csv(days) {
  const keys = ["paid", "cost", "refund", "kept", "units", "saved", "startup"];
  const money = (t) =>
    keys.map((k) => (k === "units" ? t[k] : (t[k] / 100).toFixed(2)));
  const label = (s) =>
    '"' +
    String(s || "")
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  return [
    [
      "Date",
      "Kind",
      "Detail",
      "Sales USD",
      "Expenses USD",
      "Refunds USD",
      "Profit USD",
      "Units",
      "Savings USD",
      "Startup included USD",
      "Face amount USD",
      ...buckets.map((x) => "Allocation " + x + " USD"),
    ],
    ...days.flatMap((d) =>
      d.rows.length
        ? d.rows.map((r) => [
            d.day,
            r.kind,
            label(r.label),
            ...money(amounts(r)),
            (r.cents / 100).toFixed(2),
            ...buckets.map((_, i) => ((r.parts?.[i] || 0) / 100).toFixed(2)),
          ])
        : [[d.day, "checked zero", "", ...money(d)]],
    ),
    ["Total", "", "", ...money(sum(days.flatMap((d) => d.rows)))],
  ]
    .map((row) => row.join(","))
    .join("\r\n");
}
