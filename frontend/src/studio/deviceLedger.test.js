import { applyChange, receiptBook, cashCsv } from "./deviceLedger";

const today = "2026-12-26";
const start = () => applyChange(null, { op: "create", shop: "job" }, today);
let book;
const run = (a) =>
  applyChange(book, { rev: book.rev, created: book.created, ...a }, today);
const post = (kind, cents, extra = {}) =>
  run({ op: "entry", kind, cents, ...extra });
const totals = () => receiptBook(book, today).total;
beforeEach(() => {
  book = start();
});

test("separates collected cash, fees, startup costs, allocations and promises", () => {
  post("sale", 1234, { units: 2 });
  post("fee", 23);
  post("cost", 125);
  post("startup", 100);
  post("save", 30);
  post("funding", 500);
  post("tax", 10);
  post("owed", 210);
  expect(totals()).toMatchObject({
    paid: 1234,
    units: 2,
    fees: 23,
    cost: 248,
    kept: 986,
    saved: 30,
    owed: 210,
  });
});
test("a promise converts exactly once and a correction restores it", () => {
  post("owed", 450);
  const ref = book.rows[0].id;
  expect(() => post("sale", 400, { ref })).toThrow();
  post("sale", 450, { ref });
  expect(() => post("sale", 450, { ref })).toThrow();
  expect(totals()).toMatchObject({ paid: 450, owed: 0 });
  run({ op: "void", ref: book.rows[1].id });
  expect(totals()).toMatchObject({ paid: 0, owed: 450 });
});
test("caps refunds and prevents removing a linked sale first", () => {
  post("sale", 900);
  const ref = book.rows[0].id;
  post("refund", 400, { ref });
  post("refund", 500, { ref });
  expect(totals().kept).toBe(0);
  expect(() => post("refund", 1, { ref })).toThrow();
  expect(() => run({ op: "void", ref })).toThrow();
});
test("corrections reopen reviews and invalidate earlier predictions", () => {
  const day = "2026-11-01";
  post("sale", 1000, { day });
  run({ op: "day", day, choice: "zero" });
  run({ op: "plan", day, choice: "Track time", cents: 500 });
  run({ op: "month", day });
  post("sale", 500);
  run({ op: "day", choice: "zero", comparable: true, ref: day });
  run({
    op: "result",
    ref: book.trials[0].id,
    choice: "Change",
    comparable: true,
  });
  expect(book.trials[0].result.kept).toBe(500);
  expect(book.pair).toEqual([day, today]);
  post("cost", 200, { day });
  expect(book.trials[0].stale).toBe(true);
  expect(book.closed).toEqual([today]);
  expect(book.months).toEqual([]);
  expect(book.pair).toEqual([]);
});
test("handles no sales and losses, checks costs explicitly", () => {
  run({ op: "day", choice: "zero" });
  expect(receiptBook(book, today).daily[today].kept).toBe(0);
  post("cost", 150);
  expect(() => run({ op: "day", choice: "zero" })).toThrow();
  run({ op: "day", choice: "checked" });
  expect(totals().kept).toBe(-150);
});
test("blocks stale changes, malformed entries and future dates", () => {
  const rev = book.rev;
  post("cost", 25);
  expect(() => run({ rev, op: "entry", kind: "cost", cents: 25 })).toThrow(
    /another tab/,
  );
  for (const cents of [-1, 0, 1.5, 1e9])
    expect(() => post("cost", cents)).toThrow();
  for (const day of ["2026-02-30", "2026-12-27", "", "x"])
    expect(() => post("sale", 25, { day })).toThrow();
  expect(totals().kept).toBe(-25);
});
test("does not unlock paid tools or double count medals", () => {
  run({ op: "skill", choice: "profit" });
  run({ op: "skill", choice: "profit" });
  expect(book.skills).toEqual(["profit"]);
  expect(receiptBook(book, today).tier).toBe(0);
  expect(() => run({ op: "save_tool" })).toThrow();
});

test("changing type preserves entries and a stale tab cannot clear a new book", () => {
  post("sale", 250, { units: 2 });
  run({ op: "type", shop: "weekly" });
  expect(cashCsv(book)).toContain("2026-12-26,sale,2.50,2,confirmed,No");
  expect(() => run({ op: "clear", created: book.created - 1 })).toThrow();
  expect(run({ op: "clear" })).toBeNull();
});

test("whole-day edits keep linked sales, funding and savings out of replacement", () => {
  post("sale", 1500);
  post("refund", 100, { ref: book.rows[0].id });
  post("funding", 200);
  post("save", 40);
  const lines = [
    { kind: "sale", label: "Cup", price: 200, units: 5 },
    { kind: "cost", label: "Lemons", price: 600, units: 1 },
  ];
  const batch = { op: "record", revision: book.rev, lines, zero: false };
  run(batch);
  expect(totals()).toMatchObject({
    paid: 2500,
    cost: 600,
    refund: 100,
    kept: 1800,
    saved: 40,
  });
  expect(() => run(batch)).toThrow();
  run({ ...batch, revision: book.rev, lines: lines.slice(1) });
  expect(totals().kept).toBe(800);
  expect(book.history[1].replaced).toHaveLength(2);
  expect(book.closed).toEqual([today]);
});
test("day validation and practice tour never post failed sales", () => {
  run({ op: "tour", choice: "complete" });
  const line = { kind: "sale", label: "Cup", price: 200, units: 5 };
  const batch = {
    op: "record",
    revision: book.rev,
    lines: [line],
    zero: false,
  };
  expect(() => run(batch)).toThrow();
  expect(() =>
    run({ ...batch, zero: true, lines: [{ ...line, price: 1.5 }] }),
  ).toThrow();
  expect(book.rows).toHaveLength(0);
  run({ ...batch, zero: true });
  expect(totals().kept).toBe(1000);
  expect(book.tour).toBe("complete");
});
