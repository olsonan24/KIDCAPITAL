import { enabled } from "@/studio/features";
import Kiosk from "../studio/Kiosk";
import { useRef, useState, useEffect } from "react";
import {
  ArrowRight,
  BookOpen,
  Plus,
  Minus,
  PiggyBank,
  Home,
  LogIn,
  X,
  Wallet,
  Store,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Ideas, startPath } from "../studio/Ideas";

import "../studio/stand.css";
import "../studio/welcome.css";
import "../studio/phase.css";
import "../studio/simple.css";

const hasAccounts =
  Boolean(process.env.REACT_APP_BACKEND_URL?.trim()) ||
  window.location.hostname === "kidcapital.vercel.app" ||
  !window.location.hostname.endsWith(".vercel.app");

function ParentGuide({ guide }) {
  return (
    <dialog aria-labelledby="parents-title" className="parentGuide" ref={guide}>
      <div className="guideBar">
        <h2 id="parents-title">For Parents</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={() => guide.current.close()}
        >
          <X />
        </button>
      </div>
      <p>
        Pick a product or job together. You choose how to save your records.
      </p>
      <ol>
        <li>
          <strong>Family account.</strong> Each child has a private business.
          Sign in on another device to review their sales, expenses, savings and
          lessons.
        </li>
        <li>
          <strong>Track money on this phone.</strong> Use one browser without a
          login. Anyone using that browser can see the book. Export a copy
          before clearing site data.
        </li>
        <li>
          <strong>Learning Center.</strong> Practice the math together with
          pretend money. Ask “What did we spend to make those sales?”
        </li>
      </ol>
      <Link className="welcomePlay" to="/practice?tab=Learn">
        Visit Learning Center <BookOpen />
      </Link>
    </dialog>
  );
}

function FamilyLogin({ dialog }) {
  return (
    <dialog aria-labelledby="login-title" className="parentGuide" ref={dialog}>
      <div className="guideBar">
        <h2 id="login-title">Who’s logging in?</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={() => dialog.current.close()}
        >
          <X />
        </button>
      </div>
      <Link className="welcomePlay" to="/login/kid">
        Kid login <ArrowRight size={20} />
      </Link>
      <Link className="welcomePlay grownUp" to="/login/parent">
        Adult login <ArrowRight size={20} />
      </Link>
      <Link className="welcomePlay demoLogin" to="/login/demo">
        Quick login · Demo <ArrowRight size={20} />
      </Link>
      <p className="guidePrivacy">
        First time? A grown-up can start a private family account for free. Your
        records on this phone stay separate.
      </p>
      <Link className="familyLink" to="/register/parent">
        Create a family account
      </Link>
      <Link className="familyLink" to="/cashbook">
        Track money on this phone
      </Link>
    </dialog>
  );
}
export function SiteHeader({ game = false }) {
  const signIn = useRef(null);
  const guide = useRef(null);
  const { user } = useAuth();
  const destination = user ? "/dashboard/" + user.role : "/cashbook";
  return (
    <header className="kcHead">
      <div className="wrap bar">
        <Link className="brand" to="/" aria-label="KidCapital home">
          <img src="/logo.svg" width="37" height="37" alt="" />
          <span>
            Kid<span className="accent">Capital</span>
          </span>
        </Link>
        <nav aria-label="Main">
          {game ? (
            <Link to="/">
              <Home size={18} />
              Home
            </Link>
          ) : (
            <button type="button" onClick={() => guide.current.showModal()}>
              For Parents
            </button>
          )}
          <Link className="navLearn" to="/practice?tab=Learn">
            <BookOpen size={19} />
            Learning Center
          </Link>
          {!user && hasAccounts && !game ? (
            <button
              type="button"
              className="kcLedger"
              onClick={() => signIn.current.showModal()}
            >
              <LogIn size={19} /> Log In
            </button>
          ) : !user && !game ? (
            <Link className="kcLedger" to="/login/demo">
              <LogIn size={19} /> Quick login
            </Link>
          ) : (
            <Link className="kcLedger" to={destination}>
              <Wallet size={19} />
              {user ? "My business" : "My cashbook"}
            </Link>
          )}
        </nav>
      </div>
      {!game && <ParentGuide guide={guide} />}
      {!game && !user && hasAccounts && <FamilyLogin dialog={signIn} />}
    </header>
  );
}

export default function Welcome() {
  const { user } = useAuth();
  const [qty, setQty] = useState(5);
  const profit = qty * 2 - 6;
  useEffect(() => {
    const section = window.location.hash.slice(1);
    if (["ideas", "founders"].includes(section))
      document.getElementById(section)?.scrollIntoView();
  }, []);
  return (
    <div className="kc welcome front">
      <SiteHeader />
      <main>
        <section className="launch wrap">
          <div className="launchCopy">
            <div className="welcomeKicker">
              <UsersRound size={20} /> For kids and grown-ups
            </div>
            <h1>
              Start your first <span>business.</span>
            </h1>
            <p>
              Sell something you love, track your money and discover how much
              you really earned.{" "}
              <strong>KidCapital does the math for you.</strong>
            </p>
            <div className="launchActions">
              {user && (
                <Link className="welcomePlay" to={"/dashboard/" + user.role}>
                  Open My Business <ArrowRight />
                </Link>
              )}
              {user?.role !== "kid" && (
                <Link
                  className={user ? "otherPath" : "welcomePlay"}
                  to={startPath(user)}
                >
                  <span aria-hidden="true">🚀</span> Start a Business{" "}
                  <ArrowRight size={22} />
                </Link>
              )}
              <a className="otherPath" href="#ideas">
                <span aria-hidden="true">💡</span> Help Me Find an Idea
              </a>
              <Link className="otherPath" to="/practice?tab=Learn">
                <span aria-hidden="true">🎓</span> Teach Me About Money
              </Link>
            </div>
            {enabled("personal") && (
              <Link
                className="devicePath"
                to={user ? "/dashboard/money" : "/register/personal"}
              >
                <PiggyBank size={20} /> Personal Money · No business needed
              </Link>
            )}
            <Link className="devicePath" to="/cashbook">
              <Wallet size={18} /> Track money on this phone · No login
            </Link>
          </div>
          <div className="exampleShop">
            <img
              src="/stand-wide.svg"
              alt="A smiling lemon at a lemonade stand"
            />
            <div className="shopSlip">
              <p className="demoPrompt">
                Try it now · Tap + to sell a lemonade
              </p>
              <div className="shopAdjust">
                <button
                  aria-label="Sell one fewer"
                  disabled={!qty}
                  onClick={() => setQty(qty - 1)}
                >
                  <Minus />
                </button>
                <div>
                  <strong>
                    {qty} lemonade{qty === 1 ? "" : "s"} sold
                  </strong>
                  <small>at $2 each</small>
                </div>
                <button
                  aria-label="Sell one more"
                  disabled={qty === 99}
                  onClick={() => setQty(qty + 1)}
                >
                  <Plus />
                </button>
              </div>
              <div className="mathStrip" aria-live="polite">
                {[
                  ["Sales", qty * 2],
                  ["Expenses", 6],
                  [profit < 0 ? "Loss" : "Profit", profit],
                ].map(([name, value]) => (
                  <div key={name}>
                    <small>{name}</small>
                    <strong>
                      {value < 0 ? "−" : ""}${Math.abs(value)}
                    </strong>
                  </div>
                ))}
              </div>
              <small className="costLine">
                Lemons $3 + cups $2 + sugar $1 = $6 in expenses
              </small>
            </div>
          </div>
        </section>
        <section className="wrap newlaunch">
          {enabled("simulator") && (
            <Link to="/practice?tab=Learn&lab=citrus">
              <Kiosk />
              <strong>Run Citrus Cove</strong>
              <span>
                Three levels of lemonade, from squeezing lemons to running two
                carts.
              </span>
              <b>Play in the Learning Center →</b>
            </Link>
          )}
          {enabled("personal") && (
            <Link to={user ? "/dashboard/money" : "/register/personal"}>
              <svg viewBox="0 0 360 139" className="kiosk" aria-hidden="true">
                <rect width="360" height="139" fill="#ffd563" />
                {["#65c4a3", "#fc907a", "#8faff3"].map((color, i) => (
                  <g
                    key={i}
                    transform={"translate(" + (37 + 101 * i) + ",12)"}
                    stroke="#193d56"
                    strokeWidth="3"
                  >
                    <rect
                      x="4"
                      y="23"
                      width="77"
                      height="86"
                      rx="20"
                      fill="#fff8dc"
                    />
                    <rect
                      x="11"
                      y="12"
                      width="63"
                      height="18"
                      rx="6"
                      fill={color}
                    />
                    <path
                      d="M8 72h69v19q0 14-14 14H23Q8 105 8 91Z"
                      fill={color}
                      stroke="none"
                    />
                    <circle cx="42" cy="65" r="20" fill="#ffd854" />
                    <text
                      x="42"
                      y="73"
                      textAnchor="middle"
                      fontSize="24"
                      fontWeight="700"
                      fill="#163653"
                      stroke="none"
                    >
                      $
                    </text>
                  </g>
                ))}
              </svg>
              <strong>Make every dollar count</strong>
              <span>
                Keep track of chores, gifts and savings together. No business
                needed.
              </span>
              <b>Open Personal Money →</b>
            </Link>
          )}
        </section>
        <section className="stepsBand">
          <div className="wrap">
            {[
              [
                Store,
                "Make it your own",
                "Choose what to sell, name your business and set prices.",
              ],
              [
                PiggyBank,
                "See what you earn",
                "Record real sales and expenses. See profit automatically and set a savings goal.",
              ],
              [
                UsersRound,
                "Learn together",
                "Practice money skills. Parents can review each child’s numbers and learning progress.",
              ],
            ].map(([Icon, name, copy]) => (
              <div key={name}>
                <Icon size={30} />
                <div>
                  <h2>{name}</h2>
                  <p>{copy}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <Ideas user={user} />
        <details
          className="wrap"
          style={{ padding: "24px 16px", fontSize: 18 }}
        >
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>
            Add KidCapital to your home screen
          </summary>
          <p>
            On iPhone or iPad, open this page in Safari. Tap Share, Add to Home
            Screen, then Add. On Android, open Chrome’s menu and tap Install app
            or Add to Home screen. On desktop, look for Install in the address
            bar or browser menu.
          </p>
          <p>
            Open Learn once online. Practice lessons and Citrus Cove can then
            work offline in supported browsers. Sign out on shared devices.
            Family records and receipts require a connection. A shortcut can use
            separate storage. Back up records on this phone before switching
            browsers.
          </p>
        </details>
      </main>
      <footer className="welcomeFoot wrap">
        <Link to="/practice?tab=Learn">Learning Center</Link>
        <Link to="/practice">Try the practice shop</Link>
        <Link to="/login/demo">Quick login · Demo</Link>
        <Link to="/cashbook">Track money on this phone</Link>
      </footer>
    </div>
  );
}
