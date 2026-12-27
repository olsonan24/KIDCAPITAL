import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Plus,
  ShoppingBasket,
  CupSoda,
  Coins,
  UsersRound,
  RotateCcw,
  Store,
} from "lucide-react";
import { usd } from "./numbers";
import "./firstStand.css";

const supplies = [
  { name: "Lemons", price: 300, icon: "🍋" },
  { name: "Cups", price: 200, icon: "🥤" },
  { name: "Sugar", price: 100, icon: "🥄" },
];
const orders = [2, 3];
const price = 200;
const cost = supplies.reduce((sum, item) => sum + item.price, 0);
const stages = [
  "Your first day",
  "Buy supplies",
  "Sell lemonade",
  "Count your money",
  "Teach it back",
];

function Customer({ bear }) {
  return (
    <svg
      className="customer"
      viewBox="0 0 104 108"
      aria-hidden="true"
      fill={bear ? "#e49a55" : "#fffdf3"}
      stroke="#142c46"
      strokeWidth="3.5"
      strokeLinejoin="round"
    >
      {bear ? (
        <>
          <circle cx="20" cy="40" r="16" />
          <circle cx="84" cy="40" r="16" />
          <g fill="#ffbe9f" stroke="none">
            <circle cx="20" cy="40" r="9" />
            <circle cx="84" cy="40" r="9" />
          </g>
        </>
      ) : (
        <>
          <rect
            x="21"
            y="4"
            width="24"
            height="55"
            rx="12"
            transform="rotate(-12 33 48)"
          />
          <rect
            x="59"
            y="4"
            width="24"
            height="55"
            rx="12"
            transform="rotate(12 71 48)"
          />
          <path
            d="M29 17l5 24M75 17l-5 24"
            stroke="#ffad9c"
            strokeLinecap="round"
            strokeWidth="9"
          />
        </>
      )}
      <path d="M9 69C9 44 28 30 52 30S95 44 95 69C95 90 78 100 52 100S9 90 9 69Z" />
      <g stroke="none">
        <ellipse
          cx="52"
          cy="76"
          rx="19"
          ry="14"
          fill={bear ? "#ffdaa1" : "#fffdf3"}
        />
        {[34, 70].map((x) => (
          <ellipse key={x} cx={x} cy="60" rx="4.5" ry="7" fill="#142c46" />
        ))}
        {[23, 81].map((x) => (
          <ellipse key={x} cx={x} cy="73" rx="8" ry="4.5" fill="#ff9584" />
        ))}
        <path d="M46 68Q52 65 58 68Q57 74 52 74Q47 74 46 68" fill="#142c46" />
      </g>
      <path
        d="M43 77Q48 83 52 76Q56 83 61 77"
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx="23" cy="96" rx="13" ry="9" />
      <ellipse cx="81" cy="96" rx="13" ry="9" />
    </svg>
  );
}

function CoinRow({ cents }) {
  return (
    <span className="standCoins" aria-hidden="true">
      {Array.from({ length: cents / 100 }, (_, i) => (
        <i key={i} style={{ animationDelay: i * 55 + "ms" }}>
          $
        </i>
      ))}
    </span>
  );
}

export default function FirstStand({ challenge }) {
  const [stage, setStage] = useState(0);
  const [basket, setBasket] = useState([]);
  const [served, setServed] = useState(0);
  const heading = useRef(null);
  const subtotal = basket.reduce((sum, i) => sum + supplies[i].price, 0);
  const complete = basket.length === supplies.length;
  const paid = orders.slice(0, served).reduce((sum, n) => sum + n * price, 0);
  const profit = paid - cost;
  const cups = orders[served];
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (heading.current?.getBoundingClientRect().top < 0)
      heading.current.scrollIntoView({ block: "start" });
  }, [stage]);
  function restart() {
    setBasket([]);
    setServed(0);
    setStage(0);
  }
  return (
    <section className="content firstStand" aria-labelledby="stand-title">
      <div className="meta">
        {stage > 0 && (
          <span className="steps" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <i className={n <= stage ? "on" : ""} key={n} />
            ))}
          </span>
        )}
        {stage
          ? stages[stage] + " · " + stage + " of 4"
          : "Your first day · Pretend money"}
      </div>
      <h1 ref={heading} tabIndex={-1} id="stand-title">
        {
          [
            "You’re the boss of a lemonade stand!",
            "Let’s go shopping!",
            "Your stand is open!",
            "You kept " + usd(profit) + "!",
            "Now you’re the teacher!",
          ][stage]
        }
      </h1>
      {stage === 0 && (
        <>
          <p className="intro">
            Can you sell five cups and have money left over? Let’s try it
            together.
          </p>
          <ol className="standPlan">
            {[
              [ShoppingBasket, "Buy supplies"],
              [CupSoda, "Serve drinks"],
              [Coins, "See what’s left"],
            ].map(([Icon, text]) => (
              <li key={text}>
                <Icon size={26} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ol>
          <button className="primary" onClick={() => setStage(1)}>
            <Store size={22} />
            Open my stand
          </button>
          <p className="standHint">
            <UsersRound size={21} aria-hidden="true" />
            <span>
              <strong>Grown-ups</strong> · Let your child tap. After the last
              sale, ask “Do we get to keep all that money?”
            </span>
          </p>
          <button className="link" onClick={challenge}>
            Skip to the weekend challenge <ArrowRight size={16} />
          </button>
        </>
      )}
      {stage === 1 && (
        <>
          <p className="intro">
            Tap each thing you need to make five cups of lemonade.
          </p>
          <div className="supplyList">
            {supplies.map(({ name, icon, price: amount }, i) => {
              const added = basket.includes(i);
              return (
                <button
                  key={name}
                  className="option"
                  aria-pressed={added}
                  onClick={() =>
                    setBasket((items) =>
                      items.includes(i)
                        ? items.filter((id) => id !== i)
                        : [...items, i],
                    )
                  }
                >
                  <span aria-hidden="true" className="ingredient">
                    {icon}
                  </span>
                  {name}
                  <b>{usd(amount)}</b>
                  {added ? <Check /> : <Plus />}
                </button>
              );
            })}
          </div>
          <div className="standTill" role="status">
            <ShoppingBasket size={23} />
            <span>Basket · {basket.length} of 3</span>
            <span className="packed" aria-hidden="true">
              {basket.map((i) => (
                <i key={i}>{supplies[i].icon}</i>
              ))}
            </span>
            <b>{usd(subtotal)}</b>
          </div>
          <button
            className="primary"
            disabled={!complete}
            onClick={() => setStage(2)}
          >
            {complete
              ? "Buy supplies for " + usd(cost)
              : "Add all 3 items first"}
            {complete && <ArrowRight />}
          </button>
        </>
      )}
      {stage === 2 && (
        <>
          <p className="intro">
            You spent {usd(cost)} on supplies. Each cup sells for {usd(price)}.
          </p>
          <div
            className="standOrder"
            key={"customer-" + served}
            aria-live="polite"
          >
            {cups ? (
              <>
                <Customer bear={served === 1} />
                <div>
                  <small>Customer {served + 1} of 2</small>
                  <strong>“Can I have {cups} cups, please?”</strong>
                  <span>
                    {cups} cups × {usd(price)} = {usd(cups * price)}
                  </span>
                </div>
              </>
            ) : (
              <div>
                <strong>Sold out! All five cups are gone.</strong>
                <span>
                  {usd(orders[0] * price)} + {usd(orders[1] * price)} ={" "}
                  {usd(paid)} in sales
                </span>
              </div>
            )}
          </div>
          <div className="standTill" role="status">
            <span>Money in</span>
            <CoinRow cents={paid} />
            <b>{usd(paid)}</b>
          </div>
          {cups ? (
            <button className="primary" onClick={() => setServed(served + 1)}>
              <CupSoda size={22} />
              Serve {cups} cups for {usd(cups * price)}
            </button>
          ) : (
            <button className="primary" onClick={() => setStage(3)}>
              How much do I keep? <ArrowRight />
            </button>
          )}
        </>
      )}
      {stage === 3 && (
        <>
          <p className="intro">
            The money left after you pay all your costs is called{" "}
            <strong>profit</strong>.
          </p>
          <div className="standTotals">
            <div>
              <span>Customers paid</span>
              <b>{usd(paid)}</b>
            </div>
            <div>
              <span>Supplies cost</span>
              <CoinRow cents={cost} />
              <b>−{usd(cost)}</b>
            </div>
            <div>
              <span>Your profit</span>
              <CoinRow cents={profit} />
              <b>{usd(profit)}</b>
            </div>
          </div>
          <p className="standEquation heavy">
            {usd(paid)} − {usd(cost)} = {usd(profit)}
          </p>
          <button className="primary" onClick={() => setStage(4)}>
            Teach someone <ArrowRight />
          </button>
        </>
      )}
      {stage === 4 && (
        <>
          <p className="intro">
            Ask a grown-up to read this to you, or try it out loud on your own.
          </p>
          <p className="quote">
            “Your customers paid {usd(paid)}. Why did you only keep{" "}
            {usd(profit)}?”
          </p>
          <details>
            <summary>Show me how to explain it</summary>
            <p>
              I spent {usd(cost)} on lemons, cups and sugar. That left me with{" "}
              {usd(profit)} in profit!
            </p>
          </details>
          <p>
            Ready for two new days? See if you can spot which day earned more
            profit.
          </p>
          <button className="primary" onClick={challenge}>
            Play the weekend challenge <ArrowRight />
          </button>
        </>
      )}
      {stage > 0 && (
        <button onClick={restart} className="link">
          <RotateCcw size={17} />
          Start over
        </button>
      )}
    </section>
  );
}
