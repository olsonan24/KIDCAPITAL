import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, House, Wallet, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Money } from "./Money";
import { Learn, Meeting } from "./Learn";
import { usd } from "./numbers";
import { cashCsv, dayHere, receiptBook, shops, transact } from "./deviceLedger";
import "./desk.css";
import "./practice.css";

export default function DeviceBook({ demoStore }) {
  const update = demoStore || transact;
  const [state, show] = useState();
  const [error, report] = useState("");
  const [query, route] = useSearchParams();
  const pending = useRef(false);
  const [removing, confirmRemoval] = useState(false);
  const read = useCallback(() => {
    if (pending.current) return;
    update()
      .then((value) => {
        if (!pending.current) show(value);
        report("");
      })
      .catch(() =>
        report(
          "We can’t open storage here. Allow site data or try the practice shop.",
        ),
      );
  }, [update]);
  useEffect(() => {
    read();
    window.addEventListener("focus", read);
    return () => window.removeEventListener("focus", read);
  }, [read]);
  const book = state && receiptBook(state, dayHere());
  const tab = query.get("tab") || "Today";
  function go(name, open) {
    confirmRemoval(false);
    route({
      ...(name === "Today" ? {} : { tab: name }),
      ...(open ? { open } : {}),
    });
    window.scrollTo(0, 0);
  }
  async function send(a) {
    if (pending.current) return false;
    pending.current = true;
    try {
      const next = await update({
        ...a,
        rev: state?.rev,
        created: state?.created,
      });
      show(next);
      report("");
      const feedback = {
        create: "Your cashbook is ready",
        type: "Updated the type of work",
        clear: "Cashbook removed from this browser",
        entry: demoStore ? "Added to the demo" : "Saved on this device",
        day: "Day checked",
        month: "Month checked",
        goal: "Goal saved",
        skill: "New skill learned!",
        void: "Entry removed",
        plan: "Prediction saved",
        result: "Result saved",
      };
      toast.success(feedback[a.op]);
      if (a.op === "create" || a.op === "clear") go("Today");
      if (a.op === "entry" || a.op === "day") window.scrollTo(0, 0);
      return true;
    } catch (e) {
      report(e.message);
      window.scrollTo(0, 0);
      return false;
    } finally {
      pending.current = false;
    }
  }
  const today = book?.daily[book.today];
  const closed = book?.closed.includes(book.today);
  const [icon, title, tip] = shops[state?.shop] || [];
  const shared = { book, go, send };
  const total = book?.total;
  return (
    <main className="desk lime device">
      <div className="sheet">
        <header className="head">
          <Link className="line" to="/">
            <img src="/logo.svg" alt="" width="32" />
            <strong>KidCapital</strong>
          </Link>
          {demoStore ? (
            <Link className="sub" to="/" replace>
              Log out
            </Link>
          ) : (
            <span className="shop-label">
              <Smartphone size={16} />
              This browser only
            </span>
          )}
        </header>
        {error && (
          <section className="box pile" role="alert">
            <p>{error}</p>
            <button className="light" onClick={read}>
              Reload book
            </button>
            <Link className="sub" to="/practice">
              Try the practice shop
            </Link>
          </section>
        )}
        {state === undefined && !error && (
          <p role="status">Opening your cashbook…</p>
        )}
        {state === null && (
          <section className="box pile hero">
            <span className="tag">Free cashbook · Real money</span>
            <h1>What do you sell?</h1>
            <p>Pick one to start. Kids, do this with a grown-up.</p>
            {Object.entries(shops).map(([key, [symbol, name]]) => (
              <button
                key={key}
                className="light"
                onClick={() => send({ op: "create", shop: key })}
              >
                <span className="pic" aria-hidden="true">
                  {symbol}
                </span>
                {name}
                <ArrowRight size={18} />
              </button>
            ))}
            <small>
              One book on this browser. Anyone who uses it can see or change
              these numbers. Use a private device. Clearing site data erases the
              book.
            </small>
            {window.location.hostname === "kidcapital.vercel.app" && (
              <Link to="/register/parent" className="sub">
                Save across devices with a separate family account
              </Link>
            )}
            <Link className="sub" to="/practice">
              Use pretend money instead
            </Link>
          </section>
        )}
        {book && (
          <>
            <h1>
              {icon} {title}
            </h1>
            {demoStore && (
              <p className="memo">Demo · test · Pretend money only</p>
            )}
            <nav className="navBar" aria-label="My cashbook">
              {[
                ["Today", House],
                ["Money", Wallet],
                ["Learn", BookOpen],
              ].map(([name, Icon]) => (
                <button
                  className="navItem"
                  key={name}
                  aria-current={tab === name ? "page" : undefined}
                  onClick={() => go(name)}
                >
                  <Icon size={20} />
                  {name}
                </button>
              ))}
            </nav>
            {tab === "Learn" ? (
              <Learn {...shared} adult={false} />
            ) : tab === "Money" ? (
              <Money
                {...shared}
                adult
                b={{}}
                device
                open={query.get("open")}
                key={query.get("open") || "money"}
              />
            ) : (
              <>
                <section className="box hero pile">
                  <span className="tag">
                    {demoStore ? "Demo" : "Real money"} · Today
                  </span>
                  <h2>
                    {closed
                      ? "Day checked"
                      : today
                        ? "Did you count every cost?"
                        : "What happened today?"}
                  </h2>
                  {today ? (
                    <div className="shop-stats">
                      {[
                        ["Got paid", today.paid],
                        ["Spent", today.cost + today.refund],
                        [
                          closed
                            ? today.kept < 0
                              ? "Lost"
                              : "Kept"
                            : "So far",
                          closed ? Math.abs(today.kept) : today.kept,
                        ],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <small>{label}</small>
                          <strong>{usd(value)}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>{tip}</p>
                  )}
                  {today?.refund > 0 && (
                    <small>
                      Spent includes {usd(today.refund)} returned to customers.
                    </small>
                  )}
                  {today && !closed && (
                    <p>
                      Check for supplies, fees and refunds before you finish.
                    </p>
                  )}
                  {closed ? (
                    <button className="act" onClick={() => go("Learn")}>
                      Try a lesson <ArrowRight size={18} />
                    </button>
                  ) : (
                    <button
                      className="act"
                      onClick={() => go("Money", today ? null : "sale")}
                    >
                      {today ? "Check my day" : "I got paid"}{" "}
                      <ArrowRight size={18} />
                    </button>
                  )}
                  <div className="pair">
                    {today && (
                      <button
                        className="light"
                        onClick={() => go("Money", "sale")}
                      >
                        I got paid
                      </button>
                    )}
                    <button
                      className="light"
                      onClick={() => go("Money", "cost")}
                    >
                      I spent money
                    </button>
                  </div>
                  {!today && (
                    <button className="sub" onClick={() => go("Money", "owed")}>
                      I’m still owed money
                    </button>
                  )}
                </section>
                {book.rows.length > 0 && (
                  <section className="box pile">
                    <div className="head">
                      <h2>All days so far</h2>
                      <strong>{usd(total.kept)}</strong>
                    </div>
                    <p>
                      {usd(total.paid)} in − {usd(total.cost + total.refund)}{" "}
                      out
                    </p>
                    {!!total.owed && <p>Still owed · {usd(total.owed)}</p>}
                    <button className="light" onClick={() => go("Money")}>
                      See my records
                    </button>
                  </section>
                )}
                <button className="box shop-learn" onClick={() => go("Learn")}>
                  <span className="shop-icon">
                    <BookOpen />
                  </span>
                  <span>
                    <strong>Learning Center</strong>
                    <small>{book.skills.length} of 12 skills</small>
                  </span>
                  <ArrowRight size={18} />
                </button>
                {book.closed.length > 0 && <Meeting {...shared} adult />}
              </>
            )}
            <footer className="box" hidden={Boolean(demoStore)}>
              <details>
                <summary>Where is my book saved?</summary>
                <div className="pile">
                  <p>
                    Only in this browser at this web address. Anyone using this
                    browser can open it. There is no account or online backup.
                    Clearing site data removes the book.
                  </p>
                  <a
                    className="light"
                    download="kidcapital-cashbook.json"
                    href={
                      "data:application/json;charset=utf-8," +
                      encodeURIComponent(JSON.stringify(book, null, 2))
                    }
                  >
                    Download full records (JSON)
                  </a>
                  {book.rows.length > 0 && (
                    <a
                      className="light"
                      download="kidcapital-entries.csv"
                      href={
                        "data:text/csv;charset=utf-8," +
                        encodeURIComponent(cashCsv(book))
                      }
                    >
                      Download spreadsheet (CSV)
                    </a>
                  )}
                  <label>
                    Type of work
                    <select
                      value={book.shop}
                      onChange={(e) =>
                        send({ op: "type", shop: e.target.value })
                      }
                    >
                      {Object.entries(shops).map(([key, [, name]]) => (
                        <option key={key} value={key}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <small>Changing the type keeps all your entries.</small>
                  <Link to="/practice" className="sub">
                    Open the separate practice shop
                  </Link>
                  {removing ? (
                    <div className="memo loss pile">
                      <strong>
                        Erase all cashbook entries and skills on this browser?
                      </strong>
                      <p>
                        This cannot be undone. Download a copy first. Practice
                        and family accounts stay separate.
                      </p>
                      <button
                        className="light"
                        onClick={() => confirmRemoval(false)}
                      >
                        Keep my book
                      </button>
                      <button
                        className="sub"
                        onClick={() => send({ op: "clear" })}
                      >
                        Yes, erase my cashbook
                      </button>
                    </div>
                  ) : (
                    <button
                      className="sub"
                      onClick={() => confirmRemoval(true)}
                    >
                      Remove this book
                    </button>
                  )}
                </div>
              </details>
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
