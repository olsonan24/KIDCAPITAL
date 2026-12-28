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
          <strong>Device cashbook.</strong> Use one browser without a login.
          Anyone using that browser can see the book. Export a copy before
          clearing site data.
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
        device cashbook stays separate.
      </p>
      <Link className="familyLink" to="/register/parent">
        Create a family account
      </Link>
      <Link className="familyLink" to="/cashbook">
        Open my device cashbook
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
    if (window.location.hash === "#ideas")
      document.getElementById("ideas").scrollIntoView();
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
              Start a business <span>with your child.</span>
            </h1>
            <p>
              Turn an idea into a real business. Track sales, expenses and
              profits while learning how money works.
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
                  Start a Business <ArrowRight size={22} />
                </Link>
              )}
              <a className="otherPath" href="#ideas">
                Explore Business Ideas
              </a>
            </div>
            <Link className="devicePath" to="/cashbook">
              <Wallet size={18} /> Open device cashbook · This browser only
            </Link>
          </div>
          <div className="exampleShop">
            <img
              src="/stand-wide.svg"
              alt="A smiling lemon at a lemonade stand"
            />
            <div className="shopSlip">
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
            </div>
          </div>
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
      </main>
      <footer className="welcomeFoot wrap">
        <Link to="/practice?tab=Learn">Learning Center</Link>
        <Link to="/practice">Try the practice shop</Link>
        <Link to="/login/demo">Quick login · Demo</Link>
        <Link to="/cashbook">Device cashbook</Link>
      </footer>
    </div>
  );
}
