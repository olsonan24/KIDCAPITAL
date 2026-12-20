import { Plans } from "./Plans";
import { Meeting, Learn } from "./Learn";

import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Home, BookOpen, Wallet, Settings, LogOut } from "lucide-react";
import { toast } from "sonner";
import { http } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Certificate, Mark } from "../pages/BusinessSetup";
import InvestorLedger from "../components/InvestorLedger";
import { Money } from "./Money";
import { usd } from "../pages/Landing";
import "./desk.css";
function message(err) {
  const detail = err.response?.data?.detail;
  toast.error(
    typeof detail === "string"
      ? detail
      : "Could not save. Check the details and connection.",
  );
}
export default function Desk() {
  const { user, logout } = useAuth(),
    adult = user.role === "parent",
    nav = useNavigate();
  const [list, setList] = useState(null),
    [selected, choose] = useState(0),
    [error, fail] = useState(false);
  async function load() {
    try {
      const { data } = await http.get(
        adult ? "/businesses/mine" : "/businesses/kid",
      );
      setList(adult ? data : data ? [data] : []);
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    load();
  }, []); // eslint-disable-line
  const b = list?.[selected];
  return (
    <div className={`desk ${b?.color || ""} ${adult ? "solo" : ""}`}>
      <div
        className={`sheet ${!adult && b?.kid_age_range === "4-7" ? "little" : ""}`}
      >
        <div className="head no-print">
          <Link className="line" to="/">
            <img width="36" src="/logo.svg" alt="" />
            <strong>KidCapital</strong>
          </Link>
          <button
            className="sub"
            onClick={() => {
              logout();
              nav("/");
            }}
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
        {error ? (
          <p>
            Couldn’t open businesses.{" "}
            <button onClick={() => window.location.reload()}>Reload</button>
          </p>
        ) : !list ? (
          <p>Opening…</p>
        ) : !b ? (
          <div className="box pile">
            <h2>Find a problem at home</h2>
            <p>
              Pick a job together. Who does it help? What will done look like?
            </p>
            <p>
              Guess a pretend price and one cost. Try the job together. Ask what
              could be better. No money needed.
            </p>
            {adult ? (
              <Link className="act" to="/dashboard/parent/setup">
                Create a business
              </Link>
            ) : (
              <p>Ask a grown-up to finish setup.</p>
            )}
          </div>
        ) : (
          <>
            {adult && (
              <div className="pair no-print">
                <select
                  aria-label="Business"
                  value={selected}
                  onChange={(e) => choose(+e.target.value)}
                >
                  {list.map((x, i) => (
                    <option key={x.id} value={i}>
                      {x.name} · {x.kid_name || "Me"}
                    </option>
                  ))}
                </select>
                <Link className="sub" to="/dashboard/parent/setup">
                  + Add business
                </Link>
              </div>
            )}
            <Workspace key={b.id} {...{ b, adult, user, load }} />
          </>
        )}
      </div>
    </div>
  );
}
function Workspace({ b, adult, user, load }) {
  const [book, set] = useState(null),
    [tab, setTab] = useState("Today"),
    [open, initial] = useState(""),
    [route, job] = useState(null);
  const saving = useRef(false),
    nonce = useRef({});
  const api = "/books/" + b.id;
  async function refresh() {
    set((await http.get(api)).data);
  }
  useEffect(() => {
    refresh().catch(() => set(false));
    if (b.supervised && !adult)
      Promise.all([http.get("/work/active"), http.get("/routes/today")])
        .then(([a, r]) =>
          job({
            active: a.data.active,
            count: r.data.total_count - r.data.completed_count,
          }),
        )
        .catch(message);
  }, []); // eslint-disable-line
  async function send(a) {
    if (saving.current) return false;
    saving.current = true;
    const sig = JSON.stringify(a);
    if (nonce.current.sig !== sig)
      nonce.current = { sig, id: crypto.randomUUID() };
    try {
      await http.post(api, { ...a, id: nonce.current.id });
      await refresh();
      nonce.current = {};
      toast.success(
        a.op === "entry" && !adult ? "Waiting for a grown-up" : "Saved",
      );
      return true;
    } catch (err) {
      message(err);
      return false;
    } finally {
      saving.current = false;
    }
  }
  const go = (page, kind = "") => {
    initial(kind);
    setTab(page);
    window.scrollTo(0, 0);
  };
  if (!book)
    return book === false ? (
      <p>
        Could not load records.{" "}
        <button onClick={() => window.location.reload()}>Reload</button>
      </p>
    ) : (
      <p>Opening your book…</p>
    );
  const props = { b, book, adult, user, go, send, load, open };
  const today = book.daily[book.today],
    review = book.rows.filter((r) =>
      ["draft", "check"].includes(r.status),
    ).length;
  const action = route?.active
    ? "Resume my shift"
    : route?.count
      ? "See my jobs"
      : adult && review
        ? "Review entries"
        : !today
          ? "I got paid"
          : !book.closed.includes(book.today)
            ? adult
              ? "Check costs and close up"
              : "Check my money"
            : "Try a challenge";
  return (
    <>
      <div className="head no-print">
        <h1 className="line">
          {book.mark ? (
            <span>{book.mark}</span>
          ) : b.logo_base64 ? (
            <img
              width="45"
              alt=""
              src={"data:image/png;base64," + b.logo_base64}
            />
          ) : (
            <span>{b.mark}</span>
          )}
          {b.name}
        </h1>
        {adult && (
          <button className="sub" onClick={() => go("Settings")}>
            <Settings size={19} />
            Manage
          </button>
        )}
      </div>
      <nav className="navBar no-print">
        {[
          ["Today", Home],
          ["Money", Wallet],
          ["Learn", BookOpen],
        ].map(([x, I]) => (
          <button
            key={x}
            className="navItem"
            aria-current={x === tab ? "page" : undefined}
            onClick={() => go(x)}
          >
            <I size={21} />
            {x}
          </button>
        ))}
      </nav>
      {tab === "Today" && (
        <>
          <div className={"pile box " + (adult ? "" : "hero")}>
            {!adult && b.charging === "product" && (
              <img src="/stand-wide.svg" alt="" />
            )}
            <span className="tag">
              Today · {book.closed.includes(book.today) ? "Kept" : "Got paid"}
            </span>
            <strong className="cash">
              {usd(
                (book.closed.includes(book.today)
                  ? today?.kept
                  : today?.paid) || 0,
              )}
            </strong>
            <p>
              {route?.active
                ? "Your shift is still open."
                : route?.count
                  ? route.count + " jobs left"
                  : review
                    ? adult
                      ? "Check what came in."
                      : "Waiting for a grown-up."
                    : !today
                      ? "Count money when it arrives."
                      : book.advice.question}
            </p>
            {route?.active || route?.count ? (
              <Link
                className="act"
                to={route.active ? "/kid/work" : "/kid/route"}
              >
                {action}
              </Link>
            ) : (
              <button
                className="act"
                onClick={() =>
                  go(
                    action === "Try a challenge" ? "Learn" : "Money",
                    action === "I got paid" ? "sale" : "",
                  )
                }
              >
                {action}
              </button>
            )}
          </div>
          {!adult && b.supervised && (
            <div className="box pile">
              <h2>With a grown-up</h2>
              <Link className="light" to="/kid/route">
                My route
              </Link>
              <Link className="light" to="/kid/canvass">
                Add an agreed job
              </Link>
              <Link className="light" to="/kid/work">
                Open work shift
              </Link>
            </div>
          )}
          {!adult && book.skills.length > 0 && (
            <details className="box">
              <summary>Decorate my business</summary>
              <p>Pick a picture for your own screen.</p>
              <div className="line">
                {["🍋", "🌱", "🍪", "🧼", "🌻", "🎨"].map((mark) => (
                  <button
                    key={mark}
                    className="light pic"
                    onClick={() => send({ op: "mark", choice: mark })}
                  >
                    {mark}
                  </button>
                ))}
              </div>
            </details>
          )}
          <details className="box">
            <summary>Find a problem at home</summary>
            <p>
              Pick a small job with a grown-up. Who will it help? Agree on what
              “done” looks like. Pick a pretend price and name one cost. Do the
              job together. Ask what you could improve.
            </p>
            <small>
              No purchase needed. Leave pretend money out of your records.
            </small>
          </details>
          <Meeting {...props} />
        </>
      )}
      {tab === "Money" && <Money {...props} />}
      {tab === "Learn" && <Learn {...props} />}
      {adult && tab === "Settings" && <Manage {...props} />}
    </>
  );
}
function Manage({ b, user, load, book, send }) {
  const [form, update] = useState(b),
    [subs, customers] = useState([]),
    [approved, accept] = useState(false);
  async function fetchJobs() {
    customers((await http.get("/subscriptions/business/" + b.id)).data);
  }
  useEffect(() => {
    fetchJobs().catch(message);
  }, []); // eslint-disable-line
  async function save() {
    const { supervised, maps, published, zone, mark, color, charging } = form;
    try {
      await http.put("/businesses/" + b.id + "/settings", {
        supervised,
        maps: supervised && maps,
        published,
        zone,
        mark,
        color,
        charging,
      });
      await load();
      toast.success("Settings saved");
    } catch (e) {
      message(e);
    }
  }
  const tick = (key, title) => (
    <label className="tick">
      <input
        type="checkbox"
        checked={form[key]}
        onChange={(e) => update({ ...form, [key]: e.target.checked })}
      />
      {title}
    </label>
  );
  return (
    <>
      <section className="box pile">
        <h2>Business settings</h2>
        <Mark value={form} update={update} extra={book.hasSkill} />
        <small>
          Learn a skill for two more pictures. Existing logos stay unchanged.
        </small>
        <label>
          Time zone
          <select
            disabled={!!book.rows.length}
            value={form.zone}
            onChange={(e) => update({ ...form, zone: e.target.value })}
          >
            {[
              ...new Set([
                form.zone,
                "UTC",
                ...(Intl.supportedValuesOf?.("timeZone") || []),
              ]),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {b.kid_id &&
          tick(
            "supervised",
            "Allow supervised jobs and customer addresses. I will accompany my child.",
          )}
        {form.supervised &&
          tick(
            "maps",
            "Allow optional Google maps and address lookup for supervised jobs.",
          )}
        {b.charging === "weekly" && (
          <>
            <h3>Private preview of customer page</h3>
            <p>
              {b.name} · {b.description} · {b.service_type} ·{" "}
              {usd(Math.round(b.weekly_price * 100))} per week
            </p>
            {b.logo_base64 && (
              <img
                width="70"
                src={"data:image/png;base64," + b.logo_base64}
                alt="Business logo"
              />
            )}
            {tick(
              "published",
              "I checked the name, picture, link and description for personal details. Enable public signup.",
            )}
            <small>/signup/{b.slug}</small>
            {b.published && (
              <Link className="light" to={"/signup/" + b.slug}>
                Customer signup
              </Link>
            )}
          </>
        )}
        <button className="act" onClick={save}>
          Save settings
        </button>
      </section>
      {subs.length > 0 && (
        <details className="box">
          <summary>Customer jobs</summary>
          {subs.map((x) => (
            <div className="item" key={x.id}>
              {x.neighbor_name} · {x.address} · {x.status}
              <div className="line">
                {["active", "paused", "cancelled"]
                  .filter((k) => k !== x.status)
                  .map((k) => (
                    <button
                      key={k}
                      className="sub"
                      onClick={() =>
                        http
                          .put("/subscriptions/" + x.id + "/status", null, {
                            params: { new_status: k },
                          })
                          .then(fetchJobs)
                          .catch(message)
                      }
                    >
                      {k}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </details>
      )}
      <details className="box">
        <summary>Founder certificate</summary>
        <div className="printable">
          <Certificate
            biz={{ ...b, kid_name: b.kid_name || user.name }}
            pretty={new Date(
              b.certificate_issued_at || b.created_at,
            ).toLocaleDateString()}
          />
        </div>
        <button className="light no-print" onClick={() => window.print()}>
          Print certificate
        </button>
      </details>
      <details className="box">
        <summary>Funding and business setup</summary>
        <p>
          Contributions are separate from sales.{" "}
          <a
            className="underline"
            href="https://www.sba.gov/business-guide/launch-your-business"
            target="_blank"
            rel="noreferrer"
          >
            Business setup resources
          </a>
        </p>
        <label className="tick">
          <input
            type="checkbox"
            checked={approved}
            onChange={() => accept(!approved)}
          />
          Show private funding records
        </label>
        {approved && <InvestorLedger business={b} />}
      </details>
      <Plans {...{ b, book, send }} />
    </>
  );
}
