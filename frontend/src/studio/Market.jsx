import { useState } from "react";
import { usd } from "./numbers";
import { Listen } from "./Guide";
import { Related } from "./Academy";
import { start, weather, run, awards } from "./market";
import ideas from "./ideas.json";
import { Link } from "react-router-dom";
import { startPath } from "./Ideas";
import { useAuth } from "../lib/auth";
import "./extras.css";

function Scene({ sky }) {
  return (
    <svg
      className="scene"
      viewBox="0 0 360 160"
      aria-label={"Pip’s stand · " + sky}
      role="img"
    >
      <circle cx="310" cy="36" r="24" fill="#ffc739" />
      <path fill="#8ddabb" d="M0 106Q60 42 180 106Q270 34 360 99V160H0Z" />
      {sky !== "Sun" && (
        <path
          fill="white"
          d="M232 55Q219 26 247 28Q265 -5 293 26Q347 19 342 55Z"
        />
      )}
      {sky === "Rain" &&
        [245, 265, 285, 305, 325].map((x) => (
          <path
            key={x}
            d={"M" + x + " 60l-5 10"}
            stroke="#257db1"
            strokeWidth="3"
          />
        ))}
      <g stroke="#183448" strokeWidth="4" strokeLinejoin="round">
        <path fill="#fff6ca" d="M42 104V46h144v58z" />
        <path fill="#ff795d" d="M44 15H181L205 50H19Z" />
        <path
          fill="#fff"
          stroke="none"
          d="M67 17L53 48h23l9-31zm40 0l-2 31h20l-2-31zm40 0l8 31h22l-12-31z"
        />
        <path fill="#ffda56" d="M24 98h177v48H24z" />
        <g className="guest">
          <path fill="#f3a577" d="M227 141l3-66 26 17 25-16 8 66z" />
          <path
            d="M242 111v3m29-3v3m-20 8q6 7 12 0"
            strokeLinecap="round"
            fill="none"
          />
        </g>
        {[65, 114, 163].map((x) => (
          <path
            key={x}
            d={"M" + (x - 11) + " 71h22l-4 25h-14z"}
            fill="#ffce38"
          />
        ))}
      </g>
      <text
        x="112"
        y="129"
        textAnchor="middle"
        fontSize="20"
        fontWeight="bold"
        fill="#183448"
      >
        Pip’s Lemonade
      </text>
    </svg>
  );
}
function First() {
  const [i, set] = useState(0);
  const line = [
    "Buy lemons for $2. You have $6.",
    "Buy three cups for $1. You have $4.",
    "Squeeze the lemons. Mix three cups.",
    "Sell one cup to Pip for $2.",
    "Sell two more cups for $4.",
    "Count six dollars in sales. Take away three dollars for supplies.",
    "You kept $3 in profit! Your starting $6 is now $9.",
  ][i];
  return (
    <>
      <Scene sky="Sun" />
      <div className="summary3">
        <strong>Cash · {usd([600, 400, 300, 300, 500, 900, 900][i])}</strong>
        <p>
          {
            [
              "Start with $6",
              "🍋 Lemons ready",
              "🍋 + 🥤🥤🥤",
              "🥤🥤🥤 Three drinks",
              "🥤🥤 Two left",
              "Sold out!",
              "$6 sales − $3 costs = $3 profit",
            ][i]
          }
        </p>
      </div>
      <p>{line}</p>
      <Listen text={line} />
      <button className="act" onClick={() => set((i + 1) % 7)}>
        {
          [
            "🍋 Buy lemons",
            "🥤 Buy cups",
            "Mix drinks",
            "Serve Pip",
            "Serve friends",
            "$6 − $3 = ?",
            "Play again",
          ][i]
        }
      </button>
      {i === 6 && <Related id="profit" />}
    </>
  );
}
const initial = {
  make: 8,
  pack: 1,
  price: 200,
  quality: false,
  berry: 0,
  berryPrice: 250,
  gear: false,
  ads: 0,
  helper: false,
  save: 0,
};
function Season({ level, scope }) {
  const key = "kc-market-v1-" + scope + "-" + level;
  const [days, set] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  });
  const [p, plan] = useState(initial),
    [review, show] = useState(days.length > 0),
    [replay, redo] = useState(false),
    [temp, notify] = useState(false);
  const last = days.at(-1),
    prior = days.at(-2),
    s = replay ? last.before : last?.next || start(level),
    pro = level === 3;
  const r = run(s, p);
  function save(list) {
    set(list);
    try {
      sessionStorage.setItem(key, JSON.stringify(list));
    } catch {
      notify(true);
    }
  }
  function field(id, label, options) {
    return (
      <label>
        {label}
        <select
          value={p[id]}
          onChange={(e) => plan({ ...p, [id]: Number(e.target.value) })}
        >
          {options.map(([n, v]) => (
            <option key={n} value={n}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const money = (...amounts) => amounts.map((n) => [n, usd(n)]);
  const flag = (k, text) => (
    <button
      className="light"
      aria-pressed={!!p[k]}
      onClick={() => plan({ ...p, [k]: !p[k] })}
    >
      {p[k] ? "✓ " : "+ "}
      {text}
    </button>
  );
  const number = (id, label) => (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={52}
        value={p[id]}
        onChange={(e) => plan({ ...p, [id]: Number(e.target.value) })}
      />
    </label>
  );
  const message = review
    ? last.waste
      ? last.waste +
        " drinks went unsold. Try a smaller batch at the same price."
      : last.wanted > last.sold
        ? "You sold out. Try making a few more."
        : "You matched demand. Try a different price to see how demand changes."
    : "";
  return (
    <>
      <Scene sky={review ? last.sky : weather(s)} />
      <div className="summary3">
        <small>
          Day {review ? last.before.day : s.day} ·{" "}
          {review ? last.sky : weather(s)} · Practice
        </small>
        <h2>{usd(s.cash)} cash</h2>
        {s.stock} cups left · {usd(s.saved)} saved · {usd(s.total)} total profit
      </div>
      {review ? (
        <>
          <h3>
            {last.sold} customers · {last.sold} drinks sold
          </h3>
          <p>
            {last.regular} classic at {usd(last.plan.price)}{" "}
            {pro &&
              " · " + last.pink + " berry at " + usd(last.plan.berryPrice)}{" "}
            · {last.wanted} wanted · {last.waste} wasted
          </p>
          <p>
            Sales {usd(last.sales)} − products including waste{" "}
            {usd(last.product)} − overhead {usd(last.overhead)}
          </p>
          <strong>
            Profit {usd(last.profit)}{" "}
            {last.sales
              ? " · " +
                ((last.profit * 100) / last.sales).toFixed(1) +
                "% margin"
              : ""}
          </strong>
          <p>
            Opening {usd(last.before.cash)} + sales {usd(last.sales)} −
            purchases and overhead {usd(last.out)}{" "}
            {last.move < 0 ? "+ released" : "− saved"}{" "}
            {usd(Math.abs(last.move))} = {usd(last.next.cash)}
          </p>
          <p className="memo">
            {message} Unused cups carry over. Profit counts only the cups used.
          </p>
          {prior && (
            <p>
              Since yesterday · {last.sold - prior.sold} change in drinks ·{" "}
              {usd(last.profit - prior.profit)} change in profit
            </p>
          )}
          <Listen text={message} />
          <Related id={last.waste ? "demand" : "price"} />
          <button
            className="act"
            onClick={() => {
              show(false);
              plan({ ...last.plan, upgrade: false, save: 0, release: false });
            }}
          >
            Plan tomorrow
          </button>
          <button
            className="light"
            onClick={() => {
              plan(last.plan);
              redo(true);
              show(false);
            }}
          >
            Replay this day
          </button>
        </>
      ) : (
        <>
          {s.saved > 0 &&
            flag(
              "release",
              "Use " + usd(s.saved) + " savings for today’s plan",
            )}
          <h3>{replay ? "Try another plan" : "Plan your batch"}</h3>
          {field("pack", "Restock cups", [
            [0, "Use what I have"],
            [1, "10 for $3 · 30¢ each"],
            [2, "30 for $6 · 20¢ each"],
          ])}
          <small>
            Bulk saves 10¢ per cup but ties up $3 more today. Mix up to {r.cap}{" "}
            drinks. Unsold drinks spoil.
          </small>
          <div className="pair">
            {number("make", "Classic drinks")}
            {field(
              "price",
              "Price each",
              money(100, 150, 200, 250, 300, 350, 400),
            )}
          </div>
          {flag("quality", "Extra fruit · 65¢ instead of 40¢ per drink")}
          {pro && (
            <>
              <small>
                Daily rent $1 · {s.repeat} returning shoppers · Satisfaction{" "}
                {s.happy} (−2 to 3)
              </small>
              <div className="pair">
                {number("berry", "Berry drinks (+25¢)")}
                {field(
                  "berryPrice",
                  "Berry price",
                  money(150, 200, 250, 300, 350, 400),
                )}
              </div>
              {field("ads", "Advertising", money(0, 100, 200, 300))}
              {flag("helper", "Hire help today · 12 more slots for $4")}
              {!s.gear &&
                flag(
                  "upgrade",
                  "Buy mixer · $12 for 40 slots starting tomorrow",
                )}
            </>
          )}
          {field(
            "save",
            "Set aside after closing",
            money(0, 100, 200, 500, 1000),
          )}
          <small>We save up to the amount left. </small>
          <strong>Cash needed {usd(r.out)}</strong>
          {r.error ? (
            <p role="alert">{r.error}</p>
          ) : (
            <>
              {replay && (
                <p>
                  Same weather · {usd(last.profit)} before vs {usd(r.profit)}{" "}
                  now. Accepting replaces the last day.
                </p>
              )}
              <button
                className="act"
                onClick={() => {
                  save([...(replay ? days.slice(0, -1) : days), r].slice(-90));
                  show(true);
                  redo(false);
                }}
              >
                {replay ? "Keep new result" : "Open for business"}
              </button>
            </>
          )}
          {replay && (
            <button
              className="light"
              onClick={() => {
                redo(false);
                show(true);
              }}
            >
              Keep original day
            </button>
          )}
        </>
      )}
      <details>
        <summary>Challenges & history · last 90 days</summary>
        <p>Try earning $5, selling every drink and saving $50.</p>
        {awards(days).map((a) => (
          <p key={a}>✓ {a}</p>
        ))}
        {[...days].reverse().map((x) => (
          <p key={x.before.day}>
            Day {x.before.day} · {x.sky} · {x.sold} sold · {usd(x.profit)}{" "}
            profit · {usd(x.next.total)} cumulative
          </p>
        ))}
      </details>
      <small>
        {temp
          ? "Storage unavailable. Stay here to keep playing."
          : "Practice stays in this tab."}
      </small>
      <button
        className="sub"
        onClick={() => {
          if (window.confirm("Restart this practice season?")) {
            save([]);
            plan(initial);
            redo(false);
            show(false);
          }
        }}
      >
        Restart season
      </button>
    </>
  );
}
export default function Market({ scope }) {
  const [n, set] = useState(0);
  return (
    <div className="box pile extra">
      <span className="tag">Practice money only</span>
      <h2>Pip’s Lemonade</h2>
      {n === 0 ? (
        <>
          {["My first stand", "Grow my business", "Business owner"].map(
            (v, i) => (
              <button key={v} className="light" onClick={() => set(i + 1)}>
                {i + 1} · {v}
              </button>
            ),
          )}
        </>
      ) : (
        <>
          <button className="sub" onClick={() => set(0)}>
            Choose a level
          </button>
          {n === 1 ? <First /> : <Season scope={scope} level={n} />}
        </>
      )}
    </div>
  );
}
const paths = {
  Drawing: "design art cards shoes printing stickers letters",
  Building: "printing letters crafts",
  Helping: "helper tutor techhelp",
  Cooking: "cookies bakery lemonade",
  Technology: "techhelp videos printing",
  Animals: "dog petsit",
  Sports: "tutor photo videos",
  Photography: "photo videos cards",
  Creating: "jewelry slime crafts",
  "Solving problems": "techhelp trash design",
};
export function Careers() {
  const { user } = useAuth(),
    [h, set] = useState("Drawing");
  return (
    <div className="box pile extra">
      <h2>What do you enjoy doing?</h2>
      <select
        aria-label="Interest"
        value={h}
        onChange={(e) => set(e.target.value)}
      >
        {Object.keys(paths).map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      {ideas
        .filter((x) => paths[h].split(" ").includes(x.id))
        .map((x) => (
          <article className="memo" key={x.id}>
            <h3>
              {x.emoji} {x.career}
            </h3>
            <p>
              {x.what}. Skill to build · {x.challenge.toLowerCase()}.
            </p>
            <p>
              Try this · {x.test}. {x.safety}.
            </p>
            <Link
              className="light"
              to={
                user?.role === "kid"
                  ? "/#ideas"
                  : startPath(user) + "?idea=" + x.id
              }
            >
              {x.name} →
            </Link>
          </article>
        ))}
    </div>
  );
}
