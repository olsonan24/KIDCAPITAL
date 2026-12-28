// Pure practice math. All amounts are cents. Nothing imports the real journal.
export function start(level, seed = 17) {
  return {
    level,
    seed,
    day: 1,
    cash: level === 2 ? 2000 : 4000,
    stock: 0,
    stockCost: 0,
    gear: false,
    saved: 0,
    repeat: 0,
    happy: 0,
    total: 0,
  };
}
export function weather(s) {
  const roll = (s.seed + Math.imul(s.day, 2654435761)) >>> 0;
  return ["Rain", "Breeze", "Sun"][Math.floor((roll / 4294967296) * 3)];
}
export function run(s, p) {
  const pro = s.level === 3;
  const [cups, buy] = [
    [0, 0],
    [10, 300],
    [30, 600],
  ][p.pack];
  const stock = s.stock + cups,
    cap = (s.gear ? 40 : 16) + (pro && p.helper ? 12 : 0);
  const berry = pro ? p.berry : 0,
    made = p.make + berry;
  const gear = pro && p.upgrade && !s.gear;
  const overhead = pro
    ? 100 + p.ads + (p.helper ? 400 : 0) + (gear ? 1200 : 0)
    : 0;
  const ingredients = made * (p.quality ? 65 : 40) + berry * 25;
  const out = ingredients + buy + overhead;
  if (
    !Number.isInteger(p.make) ||
    !Number.isInteger(berry) ||
    p.make < 0 ||
    berry < 0 ||
    made < 1 ||
    made > cap ||
    made > stock
  )
    return {
      error:
        "Mix 1 to " + Math.min(cap, stock) + " drinks. Buy cups if needed.",
      cap,
      out,
    };
  const release = p.release ? s.saved : 0;
  if (out > s.cash + release)
    return {
      error:
        "This plan costs more than your cash. Try a smaller batch or move savings back.",
      cap,
      out,
    };
  const sky = weather(s);
  const visits = Math.max(
    1,
    { Rain: 7, Breeze: 12, Sun: 18 }[sky] +
      (p.quality ? 3 : 0) +
      s.happy +
      s.repeat +
      (pro ? p.ads / 50 : 0) +
      ((Math.imul(s.day + 11, s.seed + 101) >>> 0) % 5) -
      2,
  );
  const berryFans = berry ? Math.floor(visits * 0.35) : 0;
  const want = (n, price) =>
    n ? Math.max(0, n - Math.round((n * (price - 200)) / 350)) : 0;
  const classic = want(visits - berryFans, p.price),
    special = want(berryFans, p.berryPrice - 50);
  const regular = Math.min(classic, p.make),
    pink = Math.min(special, berry),
    sold = regular + pink;
  const sales = regular * p.price + pink * p.berryPrice;
  const cupCost = Math.round(((s.stockCost + buy) * made) / stock);
  const product = ingredients + cupCost,
    profit = sales - product - overhead;
  const happy = Math.max(
    -2,
    Math.min(
      3,
      s.happy + (p.quality ? 1 : 0) - (sold < classic + special ? 1 : 0),
    ),
  );
  const move = Math.min(s.cash + release - out + sales, p.save) - release;
  const next = {
    ...s,
    cash: s.cash - out + sales - move,
    saved: s.saved + move,
    stock: stock - made,
    stockCost: s.stockCost + buy - cupCost,
    day: s.day + 1,
    gear: s.gear || gear,
    total: s.total + profit,
    happy,
    repeat: Math.floor(sold / 5),
  };
  return {
    before: s,
    plan: p,
    next,
    sky,
    sold,
    regular,
    pink,
    made,
    visits,
    wanted: classic + special,
    waste: made - sold,
    sales,
    product,
    overhead,
    buy,
    ingredients,
    profit,
    cap,
    out,
    move,
  };
}
export function awards(days) {
  const earned = new Set();
  days.forEach((r, i) => {
    const prev = days[i - 1];
    if (r.profit >= 500) earned.add("Earn $5 in one day");
    if (r.sold && !r.waste) earned.add("Sell every drink");
    if (r.next.saved >= 5000) earned.add("Save $50");
    if (r.next.cash + r.next.saved >= (r.before.level === 2 ? 2000 : 4000))
      earned.add("Recover opening money");
    if (prev && r.product / r.made < prev.product / prev.made)
      earned.add("Lower unit cost");
    if (
      prev &&
      r.profit > prev.profit &&
      r.plan.price <= prev.plan.price &&
      r.plan.berryPrice <= prev.plan.berryPrice
    )
      earned.add("Improve profit without a price rise");
    if (prev?.profit < 0 && r.profit > 0) earned.add("Recover from a loss");
    if (
      i >= 6 &&
      days.slice(i - 6, i + 1).some((x) => x.sky === "Rain") &&
      r.next.cash > 0
    )
      earned.add("Weather a rainy week");
    if (r.next.gear) earned.add("Expand the stand");
    if (r.pink && r.regular) earned.add("Sell two flavors");
  });
  return [...earned];
}
