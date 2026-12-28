import {
  balance,
  coach,
  compare,
  delta,
  milestones,
  projection,
  series,
  shift,
  split,
  sum,
  csv,
  period,
  comparable,
} from "./finance";
import { applyChange, receiptBook } from "./deviceLedger";
import library from "./library.json";
import ideas from "./ideas.json";
import { study } from "./education";
const today = "2024-03-01";
const line = (kind, cents, extra = {}) => ({
  kind,
  cents,
  day: today,
  status: "confirmed",
  units: 1,
  ...extra,
});
const book = {
  today,
  goal: 10000,
  total: { saved: 0 },
  badges: {},
  trials: [],
  closed: ["2024-02-28", today],
  rows: [
    line("sale", 1000, { fee: 25, units: 5 }),
    line("refund", 100),
    line("startup", 200),
    line("cost", 250),
    line("fee", 25),
    line("funding", 500),
    line("owed", 400),
    line("allocation", 200, { parts: [100, 100, 0, 0, 0] }),
    line("sale", 2000, { status: "draft" }),
    line("cost", 5000, { status: "void" }),
  ],
};
test("cash report includes fees exactly once with no fictitious dates", () => {
  const days = series(book);
  expect(days.map((d) => d.day)).toEqual(["2024-02-28", today]);
  expect(days[0].kept).toBe(0);
  expect(days[1]).toMatchObject({
    paid: 1000,
    cost: 500,
    refund: 100,
    units: 5,
    kept: 400,
    saved: 100,
    cumulative: 400,
    savings: 100,
    recovery: 200,
  });
  expect(days[1].margin).toBeCloseTo(44.44444);
  expect(balance(book.rows)).toBe(200);
  expect(csv(days)).toContain("Total,,,10.00,5.00,1.00,4.00,5,1.00,2.00");
  expect(sum([line("sale", 100), line("refund", 100)]).margin).toBeNull();
  expect(
    csv([{ ...days[1], rows: [line("cost", 500, { label: "=bad" })] }]),
  ).toContain("'=bad");
});
test("dates include leap days and week and year boundaries", () => {
  expect(shift(today, -1)).toBe("2024-02-29");
  expect(period(today, "Month", -1)).toEqual(["2024-02-01", "2024-02-29"]);
  expect(period("2025-01-03", "Week")).toEqual(["2024-12-30", "2025-01-05"]);
  expect(period("2025-01-03", "Year", -1)).toEqual([
    "2024-01-01",
    "2024-12-31",
  ]);
  expect(comparable("2024-03-30", "Month")).toEqual([
    ["2024-03-01", "2024-03-29"],
    ["2024-02-01", "2024-02-29"],
  ]);
  expect(compare(book, "Day")[1].totals).toBeNull();
  expect(delta(120, 100)).toBe("+20%");
  expect(delta(120, 0)).toBe("+$1.20");
  expect(delta(-100, -50)).toBe("−$0.50");
});
test("whole unit break-even and goals handle zero or negative contributions", () => {
  expect(projection(300, 50, 100, 0, 10000, 2000)).toEqual({
    contribution: 200,
    paid: 15000,
    cost: 15000,
    kept: 0,
    margin: 0,
    even: 50,
    goal: 60,
  });
  expect(projection(400, 3, 100, 1000, 0, 0).even).toBe(4);
  expect(projection(100, 0, 100, 500, 0, 100).even).toBeNull();
  expect(projection(100, 1, 200, 50, 0, 20).goal).toBeNull();
  expect(projection(-1, 1, 2, 0, 0, 2)).toBeNull();
});
test("allocation cents are conserved including odd amounts and prior savings", () => {
  expect(split([4000, 2000, 3000, 500, 500], 10000, true)).toEqual([
    4000, 2000, 3000, 500, 500,
  ]);
  expect(split([5000, 5000, 0, 0, 0], 101, true)).toEqual([50, 51, 0, 0, 0]);
  expect(split([5001, 5000, 0, 0, 0], 101, true)).toBeNull();
  const state = applyChange(null, { op: "create", shop: "job" }, today);
  const post = (a) =>
    applyChange(
      state,
      { created: state.created, rev: state.rev, revision: state.rev, ...a },
      today,
    );
  post({ op: "entry", kind: "sale", cents: 500 });
  post({ op: "allocate", values: [200, 0, 100, 100, 100] });
  expect(receiptBook(state, today).total).toMatchObject({
    kept: 500,
    saved: 200,
  });
  expect(() => post({ op: "allocate", values: [1, 0, 0, 0, 0] })).toThrow();
  expect(() => post({ op: "entry", kind: "save", cents: 1 })).toThrow();
});
test("coach uses comparable confirmed periods and identifies repeated losses", () => {
  const closed = Array.from({ length: 14 }, (_, i) => shift("2024-03-10", -i));
  const b = {
    ...book,
    today: closed[0],
    closed,
    rows: [
      line("sale", 1200, { day: closed[0] }),
      line("sale", 1000, { day: closed[7] }),
    ],
  };
  expect(coach(b).evidence).toContain("+20%");
  expect(milestones(b)).toContain("Seven checked days in a row");
  b.rows.push(
    line("cost", 1400, { day: closed[0] }),
    line("cost", 100, { day: closed[1] }),
  );
  expect(coach(b).evidence).toContain("last two");
});
test("every lesson has a valid transfer question and each idea has a safety plan", () => {
  expect(new Set(library.map((l) => l.id)).size).toBe(56);
  expect(new Set(library.map((l) => l.topic)).size).toBe(6);
  for (const l of library) {
    for (const key of ["definition", "example", "reflect", "deep"])
      expect(l[key].length).toBeGreaterThan(10);
    for (const track of ["base", "young", "advanced"]) {
      const t = l[track] || l;
      expect(t.practice[0]).not.toEqual(t.prove[0]);
      for (const x of [t.practice, t.prove]) expect(new Set(x).size).toBe(3);
      const action = {
        choice: l.id,
        track,
        answers: [t.practice[1], t.prove[1]],
        ref: "prove",
      };
      const progress = study({}, action, today);
      expect(
        study(progress, { ...action, ref: "finish" }, today)[l.id].completed,
      ).toBe(today);
    }
  }
  for (const idea of ideas)
    for (const key of [
      "safety",
      "test",
      "what",
      "interest",
      "range",
      "minutes",
      "price",
      "career",
      "supplies",
      "challenge",
    ])
      expect(idea[key]).toBeTruthy();
});

test("actual price and explicit variable cost estimate startup gap without writing entries", () => {
  const b = {
    ...book,
    closed: [],
    rows: [
      line("sale", 300, { price: 300, label: "Cup", unit_cost: 100 }),
      line("cost", 100),
      line("startup", 5200),
    ],
  };
  expect(coach(b).activity).toContain("25 more sales");
  expect(sum(b.rows).kept).toBe(-5000);
  delete b.rows[0].unit_cost;
  expect(coach(b).activity).not.toContain("25 more sales");
});
