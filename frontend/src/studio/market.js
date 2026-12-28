// All currency is integer play cents. No imports from the real ledger or API.
export const startMarket = (level, seed = 1) => ({
  level,
  seed,
  day: 1,
  cash: [0, 500, 2000, 4000][level],
  cups: 0,
  value: 0,
  reserve: 0,
  total: 0,
  equipment: false,
  expanded: false,
  rating: 3,
  regulars: 0,
});
export function conditions(s) {
  const r = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
  const t = (Math.imul(1664525, r) + 1013904223) >>> 0;
  const i = s.level === 1 ? 1 : (r >>> 8) % 4;
  return {
    weather: ["Rain", "Mild", "Sun", "Hot"][i],
    walk: [6, 11, 16, 20][i],
    noise: ((t >>> 16) % 5) - 2,
    next: t,
  };
}
export function plan(level) {
  return {
    pack: level === 1 ? 3 : 10,
    make: level === 1 ? 3 : 8,
    berry: 0,
    price: 200,
    premium: 0,
    flavor: 300,
    ads: 0,
    helper: false,
    upgrade: false,
    expand: false,
    save: 0,
  };
}
export function simulate(s, input) {
  const l = s.level;
  const a =
    l === 1
      ? plan(1)
      : l === 2
        ? {
            ...plan(2),
            pack: input.pack,
            make: input.make,
            price: input.price,
            premium: input.premium,
            save: input.save,
          }
        : input;
  const {
    pack,
    make,
    berry,
    price,
    premium,
    flavor,
    ads,
    helper,
    upgrade,
    expand,
    save,
  } = a;
  const fail = (error) => ({ error });
  if (
    ![make, berry, pack, price, premium, flavor, ads, save].every(
      Number.isSafeInteger,
    ) ||
    make < 0 ||
    berry < 0 ||
    make + berry > 80 ||
    price < 50 ||
    price > 800 ||
    flavor < 50 ||
    flavor > 800 ||
    ![0, 20].includes(premium) ||
    ![0, 100, 300, 500].includes(ads) ||
    ![0, 25, 50].includes(save) ||
    !(l === 1 || [0, 10, 30].includes(pack))
  )
    return fail("Check your plan.");
  const weather = conditions(s);
  const equipment = s.equipment || upgrade,
    expanded = s.expanded || expand;
  const capacity =
    l < 3
      ? 40
      : 12 + (equipment ? 10 : 0) + (helper ? 12 : 0) + (expanded ? 14 : 0);
  const made = make + berry;
  const stock = s.cups + pack;
  if (!made) return fail("Make at least one drink.");
  if (made > stock) return fail("Buy cups or make fewer drinks.");
  if (made > capacity) return fail("Make fewer drinks or increase capacity.");
  const supplies = l === 1 ? 100 : pack === 30 ? 600 : pack === 10 ? 300 : 0;
  const ingredients =
    l === 1 ? 100 : made * (40 + premium - (equipment ? 10 : 0)) + berry * 25;
  const investment =
    (!s.equipment && upgrade ? 1200 : 0) + (!s.expanded && expand ? 1800 : 0);
  const rent = l === 3 ? 200 + (expanded ? 100 : 0) : 0;
  const wages = helper ? 350 : 0;
  const extra = ads + wages + rent + investment;
  const out = supplies + ingredients + extra;
  if (out > s.cash)
    return fail("You need more cash. Reduce spending or use saved money.");
  const cupsValue = s.value + supplies;
  const consumed = Math.round((cupsValue * made) / stock);
  const base = Math.max(
    0,
    weather.walk +
      weather.noise +
      s.regulars +
      2 * (s.rating - 3) +
      premium / 5 +
      Math.floor(Math.sqrt(ads / 10)) +
      (expanded ? 7 : 0),
  );
  const demand = (p, share) =>
    Math.max(0, Math.round((base - (p - 200) / 25) * share));
  const wants = l === 1 ? 3 : demand(price, berry ? (make ? 0.65 : 0) : 1);
  const other = berry ? demand(flavor - 50, make ? 0.45 : 1) : 0;
  const sold = Math.min(wants, make),
    red = Math.min(other, berry),
    count = sold + red;
  const waste = made - count;
  const sales = sold * price + red * flavor,
    cost = ingredients + consumed,
    profit = sales - cost - extra;
  const saved = Math.floor(
    (Math.max(0, Math.min(profit, s.cash + sales - out)) * save) / 100,
  );
  const rating = Math.min(
    5,
    Math.max(
      1,
      s.rating +
        (premium ? 1 : 0) +
        (count && count === wants + other ? 1 : 0) -
        (wants + other > count + 3 ? 1 : 0) -
        (price > 350 ? 1 : 0),
    ),
  );
  const regulars = Math.min(8, Math.floor((count * rating) / 20));
  const next = {
    ...s,
    day: s.day + 1,
    seed: weather.next,
    cups: stock - made,
    value: cupsValue - consumed,
    cash: s.cash + sales - out - saved,
    reserve: s.reserve + saved,
    total: s.total + profit,
    rating,
    regulars,
    equipment,
    expanded,
  };
  return {
    before: s,
    next,
    a,
    weather: weather.weather,
    sold,
    red,
    count,
    wants,
    other,
    waste,
    sales,
    cost,
    consumed,
    extra,
    rent,
    investment,
    wages,
    supplies,
    ingredients,
    out,
    saved,
    profit,
    margin: sales ? (100 * profit) / sales : null,
    capacity,
  };
}
export function awards(history) {
  const t = history.at(-1);
  if (!t) return [];
  const previous = history.slice(0, -1);
  return [
    ["First $5 profit", t.next.total >= 500],
    [
      "Recover an upgrade",
      history.some(
        (r, i) =>
          r.investment &&
          history.slice(i).reduce((a, b) => a + b.profit, 0) >= 0,
      ),
    ],
    ["Save $50", t.next.reserve >= 5000],
    [
      "Cut unit costs",
      history.some(
        (r, i) =>
          i &&
          r.cost / (r.a.make + r.a.berry) <
            history[i - 1].cost /
              (history[i - 1].a.make + history[i - 1].a.berry),
      ),
    ],
    ["Waste nothing", history.some((r) => !r.waste)],
    [
      "Grow profit at the same prices",
      history.some(
        (r, i) =>
          i &&
          r.a.price === history[i - 1].a.price &&
          r.a.flavor === history[i - 1].a.flavor &&
          r.profit > history[i - 1].profit,
      ),
    ],
    [
      "Finish a week with rain",
      history.length >= 7 &&
        history.slice(-7).some((r) => r.weather === "Rain") &&
        t.next.cash > 0,
    ],
    [
      "Bounce back after a loss",
      previous.some((r) => r.profit < 0) && t.profit > 0,
    ],
    ["Save for the $12 press", t.next.reserve >= 1200],
    ["Sell both flavors", history.some((r) => r.red && r.sold)],
  ];
}
