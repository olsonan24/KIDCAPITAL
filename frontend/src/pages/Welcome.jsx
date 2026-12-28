import { useRef, useEffect } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Home,
  LogIn,
  Play,
  X,
  Wallet,
  Store,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { readShop } from "../studio/shopState";
import "../studio/stand.css";
import "../studio/welcome.css";

const hasAccounts =
  Boolean(process.env.REACT_APP_BACKEND_URL?.trim()) ||
  window.location.hostname === "kidcapital.vercel.app" ||
  !window.location.hostname.endsWith(".vercel.app");

function ParentGuide({ guide }) {
  return (
    <dialog aria-labelledby="parents-title" className="parentGuide" ref={guide}>
      <div className="guideBar">
        <h2 id="parents-title">For parents</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={() => guide.current.close()}
        >
          <X />
        </button>
      </div>
      <p>
        Your child runs a pretend lemonade stand. The goal is to explain why
        they only keep part of the money customers pay.
      </p>
      <ol>
        <li>
          <strong>Let them run the stand.</strong> Tap “Open my stand.” Let your
          child pick the supplies, then serve two customers.
        </li>
        <li>
          <strong>Ask before the answer appears.</strong> “We collected $10. Do
          we keep it all? What did we have to buy?” Give them time to explain.
        </li>
        <li>
          <strong>Compare two new days.</strong> In the weekend challenge, tap
          “Play together.” Your child picks first, then passes the screen to
          you. Compare the costs together.
        </li>
      </ol>
      <p className="guidePrivacy">
        No account needed. Practice stays in this tab. Your device cashbook
        stays in this browser, where anyone using it can see it. Use a private
        device and download a copy before clearing site data.
      </p>
      <Link className="welcomePlay" to="/game">
        <Play fill="currentColor" size={18} />
        Play the lemonade game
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
              For parents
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
              <LogIn size={19} /> Log in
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

function StandScene() {
  return (
    <div className="welcomeScene" aria-hidden="true">
      <div className="welcomeWindow">
        <img
          src="/stand.svg"
          alt=""
          fetchPriority="high"
          width="540"
          height="600"
        />
      </div>
      <svg
        className="welcomeCoin"
        viewBox="0 0 102 106"
        fill="none"
        stroke="#142c46"
        strokeWidth="4"
        strokeLinejoin="round"
      >
        <ellipse cx="51" cy="56" rx="43" ry="46" fill="#eda136" />
        <ellipse cx="51" cy="50" rx="43" ry="46" fill="#ffda43" />
        <ellipse
          cx="51"
          cy="50"
          rx="32"
          ry="35"
          strokeWidth="3"
          stroke="#df9222"
          fill="#ffca25"
        />
        <path
          d="M25 36Q30 22 45 19"
          stroke="#fff9b9"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M61 36q-6-5-14-3c-13 3-13 15 2 17 18 2 16 15 3 17q-9 1-15-4M50 27v46"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
      <svg
        className="welcomeStar"
        viewBox="0 0 105 94"
        fill="#ffda43"
        stroke="#142c46"
        strokeWidth="3.7"
        strokeLinejoin="round"
      >
        <path d="M40 12Q45 46 77 50Q44 55 40 87Q34 55 4 50Q34 46 40 12Z" />
        <path
          d="M83 2q2 17 19 20-17 2-19 19-3-17-19-19Q80 19 83 2Z"
          fill="#fff"
        />
      </svg>
    </div>
  );
}

export default function Welcome() {
  const { user } = useAuth();
  const { days, current, skills } = readShop();
  const started =
    days.length > 0 ||
    current.paid !== undefined ||
    current.spent !== undefined;
  const real = user ? "/dashboard/" + user.role : "/cashbook";
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="kc welcome">
      <SiteHeader />
      <main>
        <section className="welcomeHero wrap" aria-labelledby="hello">
          <div className="welcomeIntro">
            <div className="welcomeKicker">
              <UsersRound size={19} strokeWidth={2.5} />
              For kids and grown-ups
            </div>
            <h1 id="hello">
              Learn to run
              <br />
              <span>
                a business.
                <svg
                  viewBox="0 0 360 22"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 17Q130 -3 351 14Q207 8 54 18"
                    stroke="#ffc937"
                    strokeWidth="7"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </h1>
          </div>
          <StandScene />
          <div className="welcomeActions">
            <p>
              Run a lemonade stand with pretend money. See what you earn, what
              you spend, and what you get to keep.
            </p>
            <Link className="welcomePlay" to="/game">
              <Play fill="currentColor" size={20} />
              Play the lemonade game
            </Link>
            <small>Free to play. No sign-up needed.</small>
          </div>
        </section>
        <section
          className="welcomePaths wrap"
          aria-label="More ways to use KidCapital"
        >
          <Link className="pathShop" to="/practice">
            <span className="pathSymbol">
              <Store />
            </span>
            <span>
              <strong>
                {started ? "Continue practice" : "Try the practice shop"}
              </strong>
              <small>
                {started
                  ? "Pick up where you left off."
                  : "Make a sale with pretend money."}
              </small>
            </span>
            <ChevronRight />
          </Link>
          <Link className="pathLessons" to="/practice?tab=Learn">
            <span className="pathSymbol">
              <BookOpen />
            </span>
            <span>
              <strong>Learning Center</strong>
              <small>
                {skills.length
                  ? skills.length + " of 12 skills learned in this tab."
                  : "Try 12 short money challenges."}
              </small>
            </span>
            <ChevronRight />
          </Link>
          <Link className="pathReal" to={real}>
            <span className="pathSymbol">
              <Wallet />
            </span>
            <span>
              <strong>{user ? "Open my business" : "Track real money"}</strong>
              <small>
                {user
                  ? "Go to your dashboard."
                  : "Save sales and costs on this device."}
              </small>
            </span>
            <ChevronRight />
          </Link>
        </section>
      </main>
      <footer className="welcomeFoot wrap">
        {!user && hasAccounts ? (
          <>
            <Link to="/login/parent">Adult login</Link>
            <Link to="/login/kid">Kid login</Link>
            <Link to="/register/parent">
              Create a family account <ArrowRight size={16} />
            </Link>
          </>
        ) : (
          <span>Kids, use a grown-up’s help for real sales.</span>
        )}
      </footer>
    </div>
  );
}
