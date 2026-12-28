import { start, run, awards } from "./market";
const p = {
  make: 8,
  berry: 2,
  price: 200,
  berryPrice: 250,
  ads: 100,
  quality: false,
  pack: 1,
  save: 100,
};
test("replay, cash, inventory value and profit reconcile", () => {
  for (let seed = 1; seed < 50; seed++) {
    let s = start(3, seed);
    for (let i = 0; i < 30; i++) {
      const r = run(s, p);
      expect(r).toEqual(run(s, p));
      expect(r.sold + r.waste).toBe(r.made);
      expect(r.next.cash + r.next.stockCost + r.next.saved).toBe(
        4000 + r.next.total,
      );
      expect(r.next.cash).toBeGreaterThanOrEqual(0);
      s = r.next;
    }
  }
});
test("demand, capacity, purchase, stock and waste", () => {
  const s = start(3);
  expect(run(s, { ...p, pack: 0 }).error).toBeTruthy();
  expect(run(s, { ...p, make: 21, pack: 2 }).error).toBeTruthy();
  expect(run({ ...s, cash: 0 }, p).error).toBeTruthy();
  expect(run(s, { ...p, price: 400 }).wanted).toBeLessThan(run(s, p).wanted);
  const r = run(s, { ...p, pack: 2, upgrade: true });
  expect(r.next.stock).toBe(20);
  expect(awards([r])).toContain("Expand the stand");
  expect(run(r.next, p).cap).toBe(40);
});
test("saved cash can fund another batch without changing cumulative profit", () => {
  const s = { ...start(3), saved: 3900, cash: 100 };
  expect(run(s, p).error).toBeTruthy();
  const r = run(s, { ...p, release: true, save: 0 });
  expect(r.next.saved).toBe(0);
  expect(r.next.cash + r.next.stockCost).toBe(4000 + r.profit);
});
