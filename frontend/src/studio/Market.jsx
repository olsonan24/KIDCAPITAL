import { useState } from "react";
import { Listen } from "./Guide";
import { Related } from "./Academy";
import Kiosk from "./Kiosk";
import { startMarket, simulate, conditions, awards, plan } from "./market";
import { usd } from "./numbers";
import { Input } from "./Family";
import { useSearchParams } from "react-router-dom";

const names = [
  "",
  "My first lemonade stand",
  "Grow my business",
  "Business owner",
];
const tasks = [
  "Buy three lemons for $1",
  "Buy three cups for $1",
  "Mix three lemonades",
  "Serve three neighbors for $2 each",
  "How much is 3 × $2?",
  "You spent $2 on supplies. How much profit did you make?",
];
const degrees = { Rain: "🌧", Mild: "🌤", Sun: "☀", Hot: "🌡" };
function load(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || null;
  } catch {
    return null;
  }
}
export default function Market({ scope }) {
  const key = "kc-citrus-v1-" + scope;
  const [query] = useSearchParams();
  const [open, toggle] = useState(query.get("lab") === "citrus"),
    [game, set] = useState(() => load(key)),
    [lost, warn] = useState(false);
  const [hint, tell] = useState("");
  function write(g) {
    set(g);
    tell("");
    try {
      sessionStorage.setItem(key, JSON.stringify(g));
    } catch {
      warn(true);
    }
  }
  function start(l) {
    write({
      s: startMarket(l, Math.floor(Math.random() * 4294967296)),
      a: plan(l),
      stage: 0,
      history: [],
    });
  }
  const { s, a, stage, history, report, alternative } = game || {};
  const l = s?.level,
    young = l === 1,
    last = history?.at(-1);
  const weather = s && conditions(s).weather;
  function update(k, v) {
    write({ ...game, a: { ...a, [k]: v } });
  }
  const result = s && simulate(s, a);
  function finish() {
    if (!result.error)
      write({
        ...game,
        report: true,
        history: [...history, result].slice(-60),
      });
  }
  function next() {
    write({ s: last.next, a: plan(l), history, stage: 0 });
  }
  function replay(r, log) {
    write({ s: r.before, a: r.a, stage: 0, history: log, alternative: r });
  }
  const before = alternative || history?.at(-2);
  const challenges = history?.length ? awards(history) : [];
  function field(key, label, options) {
    return (
      <Input
        {...{ label, options }}
        value={a[key]}
        onChange={(e) => update(key, Number(e.target.value))}
      />
    );
  }
  function number(key, label) {
    return (
      <Input
        label={label}
        type="number"
        min={0}
        max={80}
        inputMode="numeric"
        value={a[key]}
        onChange={(e) =>
          update(key, e.target.value === "" ? "" : Number(e.target.value))
        }
      />
    );
  }
  const prices = Array.from({ length: 12 }, (_, i) => [
    (i + 1) * 50,
    usd((i + 1) * 50),
  ]);
  return (
    <section className="box pile extra citrus">
      <div className="head">
        <span className="tag">Learning Center · Play money</span>
        {open && (
          <button className="sub" onClick={() => toggle(false)}>
            Close simulator
          </button>
        )}
      </div>
      <h2>{open && s ? names[l] : "Citrus Cove"}</h2>
      <Kiosk
        weather={open && s ? weather : "Sun"}
        step={open && young ? stage : 4}
        expanded={s?.expanded}
      />
      {!open ? (
        <button className="act" onClick={() => toggle(true)}>
          {s ? "Resume" : "Play"} Citrus Cove
        </button>
      ) : (
        <>
          <small>
            Practice only · This tab keeps up to 60 reports. No sales go into a
            real book.
          </small>
          {lost && (
            <small role="alert">
              Storage unavailable. Refreshing will end this game.
            </small>
          )}
          {!s ? (
            names.slice(1).map((name, i) => (
              <button className="light" key={name} onClick={() => start(i + 1)}>
                {i + 1} · {name}
              </button>
            ))
          ) : (
            <>
              <div className="head">
                <b>
                  Day {s.day} · {degrees[weather]} {weather}
                </b>
                <b>
                  {usd(
                    report
                      ? last.next.cash
                      : young && stage >= 4
                        ? s.cash + result.profit
                        : s.cash - (young ? Math.min(stage, 2) * 100 : 0),
                  )}{" "}
                  cash
                </b>
              </div>
              {!report && young && (
                <>
                  <h3>{tasks[stage]}</h3>
                  {stage >= 4 && (
                    <div className="pair" aria-label="Three sales">
                      <b>🥤 $2</b>
                      <b>🥤 $2</b>
                      <b>🥤 $2</b>
                    </div>
                  )}
                  <Listen text={tasks[stage]} auto />
                  {stage < 4 ? (
                    <button
                      className="act"
                      onClick={() => write({ ...game, stage: stage + 1 })}
                    >
                      {
                        ["🍋 Buy lemons", "🥤 Buy cups", "🥄 Mix", "🤝 Serve"][
                          stage
                        ]
                      }
                    </button>
                  ) : (
                    <>
                      <div className="pair">
                        {[2, 4, 6].map((n) => (
                          <button
                            key={n}
                            className="light"
                            onClick={() =>
                              n === (stage === 4 ? 6 : 4)
                                ? stage === 4
                                  ? write({ ...game, stage: 5 })
                                  : finish()
                                : tell(
                                    stage === 4
                                      ? "Count 2, 4, 6."
                                      : "Start at 6 and take away 2.",
                                  )
                            }
                          >
                            {"$" + n}
                          </button>
                        ))}
                      </div>
                      <b aria-live="polite">{hint}</b>
                    </>
                  )}
                </>
              )}
              {!report && !young && (
                <>
                  <div className="metrics">
                    <div>
                      Empty cups<b>{s.cups}</b>
                    </div>
                    <div>
                      Saved<b>{usd(s.reserve)}</b>
                    </div>
                    <div>
                      Regulars<b>{s.regulars}</b>
                    </div>
                    <div>
                      Rating<b>{s.rating}/5</b>
                    </div>
                  </div>
                  <p>
                    {weather === "Rain"
                      ? "Fewer people are walking by."
                      : "Warm days bring more people."}{" "}
                    Higher prices may lower demand. Unsold drinks spoil at
                    closing. Empty cups keep.
                  </p>
                  {field("pack", "Restock cups", [
                    [0, "Use my stock"],
                    [10, "Corner shop · 10 for $3"],
                    [30, "Warehouse · 30 for $6"],
                  ])}
                  <small>
                    Pay 20¢ each in bulk or 30¢ each at the corner. Bulk ties up
                    $3 more in cash today.
                  </small>
                  <div className="pair">
                    {number("make", "Classic drinks")}
                    {field("price", "Classic price", prices)}
                  </div>
                  {field("premium", "Lemon quality", [
                    [0, "Standard · 40¢ before discounts"],
                    [20, "Extra fresh · 60¢ before discounts, more demand"],
                  ])}
                  {l === 3 && (
                    <>
                      <div className="tint pile">
                        <h3>Berry splash · second product</h3>
                        <p>
                          Berries cost 25¢ extra. A second flavor shares
                          customer demand.
                        </p>
                        <div className="pair">
                          {number("berry", "Berry drinks")}
                          {field("flavor", "Berry price", prices)}
                        </div>
                      </div>
                      <h3>Plan your stand</h3>
                      <small>Rent $2 daily · 12 drinks base capacity</small>
                      {field(
                        "ads",
                        "Advertise today",
                        [0, 100, 300, 500].map((n) => [n, usd(n)]),
                      )}
                      {[
                        [
                          "helper",
                          "Hire a helper · $3.50 today, 12 more drinks",
                        ],
                        [
                          "upgrade",
                          "Buy a press · $12 once, 10 more drinks and save 10¢ per drink",
                        ],
                        [
                          "expand",
                          "Add a cart · $18 once, 14 more drinks, more traffic and $1 extra daily rent",
                        ],
                      ].map(([k, v]) =>
                        (k === "upgrade" && s.equipment) ||
                        (k === "expand" && s.expanded) ? (
                          <b key={k}>
                            {k === "upgrade" ? "Press ready" : "Cart open"}
                          </b>
                        ) : (
                          <label key={k}>
                            <input
                              type="checkbox"
                              checked={a[k]}
                              onChange={(e) => update(k, e.target.checked)}
                            />{" "}
                            {v}
                          </label>
                        ),
                      )}
                    </>
                  )}
                  {field("save", "Set aside from profit", [
                    [0, "Keep it in the stand"],
                    [25, "Save 25%"],
                    [50, "Save half"],
                  ])}
                  {s.reserve > 0 && (
                    <button
                      className="light"
                      onClick={() =>
                        write({
                          ...game,
                          s: { ...s, cash: s.cash + s.reserve, reserve: 0 },
                        })
                      }
                    >
                      Return {usd(s.reserve)} to working cash
                    </button>
                  )}
                  {result.error ? (
                    <div className="notice">{result.error}</div>
                  ) : (
                    <p className="tint">
                      Capacity {result.capacity} · Pay {usd(result.out)} now.
                      Cash before serving {usd(s.cash - result.out)}.
                    </p>
                  )}
                  <button
                    disabled={!!result.error}
                    className="act"
                    onClick={finish}
                  >
                    Open for business
                  </button>
                  {history.length > 0 && (
                    <button
                      className="sub"
                      onClick={() => replay(last, history.slice(0, -1))}
                    >
                      Redo yesterday instead
                    </button>
                  )}
                </>
              )}
              {report && (
                <>
                  <div className="tint pile" aria-live="polite">
                    <h2>
                      Day {s.day} · {last.profit < 0 ? "Loss" : "Profit"}{" "}
                      {usd(Math.abs(last.profit))}
                    </h2>
                    <p>
                      {last.count} customers · {last.sold} classics at{" "}
                      {usd(a.price)}{" "}
                      {a.berry > 0 &&
                        " · " + last.red + " berry at " + usd(a.flavor)}
                    </p>
                    <div className="metrics">
                      {Object.entries({
                        Sales: last.sales,
                        Products: last.cost,
                        Extras: last.extra,
                        "Total profit": last.next.total,
                      }).map(([k, n]) => (
                        <div key={k}>
                          {k}
                          <b>{usd(n)}</b>
                        </div>
                      ))}
                    </div>
                    <p>
                      {usd(last.sales)} in sales minus{" "}
                      {usd(last.cost + last.extra)} in costs leaves{" "}
                      {usd(last.profit)}.
                    </p>
                    {!young && (
                      <>
                        <p>
                          {last.wants + last.other} wanted drinks · {last.waste}{" "}
                          wasted · {last.next.cups} empty cups left.
                        </p>
                        <p>
                          Margin{" "}
                          {last.margin === null
                            ? "unavailable"
                            : last.margin.toFixed(1) + "%"}{" "}
                          · {last.next.regulars} likely to return.
                        </p>
                        <p>
                          Product costs include {usd(last.ingredients)}{" "}
                          ingredients and {usd(last.consumed)} of cups used.
                          Extras include {usd(last.rent)} rent,{" "}
                          {usd(last.wages)} help, {usd(a.ads)} ads and{" "}
                          {usd(last.investment)} upgrades.
                        </p>
                      </>
                    )}
                    <p>
                      {usd(s.cash)} opening cash − {usd(last.out)} purchases and
                      extras + {usd(last.sales)} sales − {usd(last.saved)} saved
                      = {usd(last.next.cash)} closing cash.
                    </p>
                  </div>
                  <p>
                    {last.profit > 0
                      ? "Your sales covered today’s costs. "
                      : "Compare your price with the cost of a drink. "}
                    {last.waste
                      ? "Mix fewer drinks next time to reduce waste."
                      : last.wants + last.other > last.count
                        ? "You sold out. Try a few more drinks."
                        : "You matched demand without waste."}
                  </p>
                  {before && (
                    <div className="tint">
                      <b>
                        {alternative
                          ? "Replay · same weather"
                          : "Compared with yesterday"}
                      </b>
                      <p>
                        Classic price {usd(before.a.price)} → {usd(a.price)} ·
                        Sold {before.count} → {last.count} · Profit{" "}
                        {usd(before.profit)} → {usd(last.profit)}
                      </p>
                      <small>
                        Change just one choice on replay to see its effect.
                      </small>
                    </div>
                  )}
                  <Related
                    id={
                      young
                        ? "profit"
                        : last.waste
                          ? "inventory"
                          : last.profit <= 0
                            ? "break"
                            : "margin"
                    }
                  />
                  {young && (
                    <Listen
                      text="You collected six dollars. You spent two. Four dollars are profit!"
                      auto
                    />
                  )}
                  <div className="pair">
                    <button className="act" onClick={next}>
                      Next business day
                    </button>
                    <button
                      className="light"
                      onClick={() => replay(last, history.slice(0, -1))}
                    >
                      Replay this day
                    </button>
                  </div>
                </>
              )}
              {!!history.length && (
                <details className="fold">
                  <summary>Challenges & day reports</summary>
                  {challenges.map(([name, won]) => (
                    <p key={name}>
                      {won ? "⭐" : "○"} {name}
                    </p>
                  ))}
                  <small>
                    Some challenges need level 2 or 3. Each run has its own
                    results.
                  </small>
                  {history
                    .slice()
                    .reverse()
                    .map((r) => (
                      <div className="tint" key={r.before.day}>
                        Day {r.before.day} · {r.weather} · {r.count} sold ·
                        sales {usd(r.sales)} · costs {usd(r.cost + r.extra)} ·
                        profit {usd(r.profit)} · cash {usd(r.next.cash)} · saved{" "}
                        {usd(r.next.reserve)}
                      </div>
                    ))}
                </details>
              )}
              <button
                className="sub"
                onClick={() => {
                  if (
                    window.confirm(
                      "Start a new practice run? This replaces only this tab’s Citrus Cove reports.",
                    )
                  )
                    write(null);
                }}
              >
                Change level or start over
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
