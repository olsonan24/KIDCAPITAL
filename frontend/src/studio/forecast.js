export function estimate(s, k, now = Date.now()) {
  const j = s.jars[k],
    log = s.history.filter(
      (h) =>
        (h.parts?.[k] && ["receive", "pay"].includes(h.op)) ||
        (h.ref === k && ["reserve", "release", "spend", "give"].includes(h.op)),
    );
  if (!j.target || j.balance >= j.target || log.length < 3 || !j.balance)
    return "";
  const dates = [...new Set(log.map((h) => h.at.slice(0, 10)))];
  const start = Date.parse(dates[0]),
    end = Date.parse(dates.at(-1)),
    span = (end - start) / 86400000;
  const initial = log
    .filter((h) => h.at.startsWith(dates[0]))
    .reduce(
      (n, h) => n + (h.parts?.[k] ?? (h.op === "reserve" ? h.cents : -h.cents)),
      0,
    );
  if (
    dates.length < 3 ||
    span < 14 ||
    end < now - 30 * 86400000 ||
    j.balance <= initial
  )
    return "";
  const days = Math.ceil(
    ((j.target - j.balance) * span) / (j.balance - initial),
  );
  if (days > 3650 || end + days * 86400000 < now) return "";
  return (
    "At this pace, around " +
    new Date(end + days * 86400000).toISOString().slice(0, 10)
  );
}
