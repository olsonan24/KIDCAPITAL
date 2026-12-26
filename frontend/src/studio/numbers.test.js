import { cents, usd, compareDay, payoff } from "./numbers";
import { cases, compute } from "./lessons";

const saturday = { paid: 3000, cost: 2200, refund: 0, kept: 800 };
const facts = {
  original: 2200,
  quote: 1700,
  price: 200,
  cost: 100,
  units: 2,
  same: true,
};
test("the alternatives each start from Saturday", () => {
  expect(usd(2000 - 800)).toBe("$12");
  expect(usd(saturday.kept)).toBe("$8");
  expect(compareDay(saturday, 1200, facts)).toMatchObject({
    gap: 401,
    saved: 500,
    match: 5,
    volume: 1000,
    supplier: 1300,
  });
});
test("no advice on missing or mismatched evidence", () => {
  for (const info of [
    null,
    { ...saturday, kept: 0 },
    { ...saturday, paid: 0, kept: -2200 },
  ])
    expect(compareDay(info, 1200, facts).supplier).toBeUndefined();
  expect(compareDay(saturday, 1200, { original: 2200 }).question).toMatch(
    /quote/,
  );
  expect(
    compareDay(saturday, 1200, { ...facts, same: false }).volume,
  ).toBeUndefined();
  expect(compareDay(saturday, 1200, { ...facts, cost: 200 }).match).toBeNull();
  expect(compareDay(saturday, 1200, { ...facts, units: 5 }).question).toMatch(
    /tie/,
  );
});
test("fees compare only added dollars", () => {
  expect(payoff(900, 500, 1)).toEqual({ after: -400, count: 2 });
  expect(payoff(900, 500, 2).after).toBe(100);
  expect(payoff(3900 - 900, 500, 6)).toEqual({ after: 0, count: 6 });
  expect(payoff(900, 0, 3).count).toBeNull();
  expect(cents("0.01")).toBe(1);
  expect(cents("12.001")).toBeNull();
  expect(cents("")).toBeNull();
});
test("whole jobs and contribution", () => {
  expect(compute("setup", [13, 5, 2])).toMatch(/^5 sales/);
  expect(compute("setup", [13, 5, 5])).toMatch(/No break-even/);
  expect(compute("capacity", [74, 25])).toMatch(/^2 complete/);
  expect(compute("supplier", [8, 4, 10, 1])).toContain("Difference $1.");
});
test("twelve cases with independent transfer checks", () => {
  expect(new Set(cases.map((x) => x.id)).size).toBe(12);
  expect(cases.map((x) => x.question(x.example)[1])).toEqual([
    12, 6, 3, 8, 11, 5, 15, 5, 2, 3, 14, 8,
  ]);
  expect(cases.map((x) => x.question(x.transfer)[1])).toEqual([
    8, 5, 7, 15, 13, 5, 12, 3, 3, 4, 9, 5,
  ]);
  for (const x of cases)
    expect(x.question(x.transfer)[0]).not.toBe(x.question(x.example)[0]);
});
