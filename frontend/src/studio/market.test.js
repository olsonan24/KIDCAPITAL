import { estimate } from "./forecast";
import { startMarket, simulate, conditions, awards, plan } from "./market";
test("three beginner sales and two purchases leave four dollars", () => {
  const t = simulate(startMarket(1), plan(1));
  expect(t).toMatchObject({
    sales: 600,
    cost: 200,
    profit: 400,
    count: 3,
    waste: 0,
    next: { cash: 900, total: 400, cups: 0 },
  });
});
test("supplier choice keeps leftover value separate from cash", () => {
  const s = startMarket(2, 45),
    a = { ...plan(2), pack: 30, make: 8, save: 50 };
  const r = simulate(s, a);
  expect(r.cost).toBe(480);
  expect(r.next.value).toBe(440);
  expect(r.next.cups).toBe(22);
  expect(r.next.cash + r.next.reserve + r.next.value).toBe(2000 + r.profit);
  expect(r.saved).toBe(Math.floor(Math.max(0, r.profit) / 2));
  expect(simulate(s, a)).toEqual(r);
  expect(simulate(s, { ...a, pack: 10 }).cost).toBe(560);
  expect(simulate(s, { ...a, make: 31 }).error).toBeTruthy();
  expect(simulate(s, { ...a, make: 1.2 }).error).toBeTruthy();
});
test("price, weather, interest, capacity and repeat visits influence demand", () => {
  const a = { ...plan(3), pack: 30, make: 12 },
    s = startMarket(3, 2),
    r = simulate(s, a);
  for (const extra of [{ ads: 300 }, { premium: 20 }, { price: 150 }])
    expect(simulate(s, { ...a, ...extra }).wants).toBeGreaterThan(r.wants);
  expect(simulate({ ...s, regulars: 2 }, a).wants).toBe(r.wants + 2);
  expect(simulate({ ...s, rating: 1 }, a).wants).toBeLessThan(r.wants);
  expect(simulate(s, { ...a, price: 600 }).wants).toBeLessThan(r.wants);
  expect(simulate(s, { ...a, make: 13 }).error).toBeTruthy();
  expect(simulate(s, { ...a, make: 13, helper: true }).wages).toBe(350);
  expect(simulate({ ...s, cash: 0 }, a).error).toBeTruthy();
  const seasons = new Set(
    Array.from({ length: 50 }, (_, i) => conditions(startMarket(3, i)).weather),
  );
  expect(seasons.size).toBe(4);
});
test("two products, one-time upgrades, waste and overhead reconcile", () => {
  const a = {
    ...plan(3),
    pack: 30,
    make: 8,
    berry: 6,
    upgrade: true,
    ads: 100,
    helper: true,
  };
  const r = simulate(startMarket(3, 33), a);
  expect(r.extra).toBe(1850);
  expect(r.ingredients).toBe(570);
  expect(r.cost).toBe(850);
  expect(r.count + r.waste).toBe(14);
  expect(r.sales).toBe(200 * r.sold + 300 * r.red);
  expect(r.profit).toBe(r.sales - 2700);
  expect(simulate({ ...r.next, cash: 4000 }, a).investment).toBe(0);
  expect(awards([r])).toHaveLength(10);
});
test("seeded multi-day runs conserve every cent and cannot sell missing drinks", () => {
  for (let seed = 1; seed <= 100; seed++) {
    let s = startMarket(3, seed);
    for (let i = 0; i < 30; i++) {
      const a = {
        ...plan(3),
        pack: s.cups < 8 ? 10 : 0,
        price: 100 + 50 * (seed % 8),
        save: 25,
      };
      const r = simulate(s, a);
      if (r.error) {
        expect(s.cash).toBeLessThan(820);
        break;
      }
      expect(r.count).toBeLessThanOrEqual(a.make);
      expect(r.next.cash + r.next.reserve + r.next.value).toBe(
        4000 + r.next.total,
      );
      expect(r.next.cash).toBeGreaterThanOrEqual(0);
      s = r.next;
    }
  }
});

test("forecast only uses sustained recent progress and excludes opening deposit", () => {
  const history = ["2026-01-01", "2026-01-08", "2026-01-15"].map((at) => ({
    at,
    op: "receive",
    parts: { bike: 1000 },
  }));
  const jars = { bike: { target: 5000, balance: 3000 } };
  const now = Date.parse("2026-01-15");
  expect(estimate({ jars, history }, "bike", now)).toContain("2026-01-29");
  expect(estimate({ jars, history: history.slice(0, 2) }, "bike", now)).toBe(
    "",
  );
  expect(estimate({ jars, history }, "bike", Date.parse("2026-06-01"))).toBe(
    "",
  );
});
