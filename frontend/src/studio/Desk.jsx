import { enabled } from "@/studio/features";

import { StudyProvider } from "./Academy";
import { Overview, Tour } from "./Overview";
import { levels, assistance } from "./Guide";
import { FamilyAccess } from "./FamilyAccess";
import { Plans } from "./Plans";
import { Meeting, Learn } from "./Learn";

import { useState, useEffect, useRef } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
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
  const { state: dest } = useLocation();
  const [list, setList] = useState(null),
    [selected, choose] = useState(dest?.business),
    [error, fail] = useState(false);
  async function load() {
    try {
      const { data } = await http.get(
        adult ? "/businesses/mine" : "/businesses/kid",
      );
      if (adult && !Array.isArray(data))
        throw new Error("Invalid business list");
      setList(adult ? data : data ? [data] : []);
      fail(false);
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    load();
  }, []); // eslint-disable-line
  const b = list?.find((x) => x.id === selected) || list?.[0];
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
              window.location.replace("/");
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
                  value={list.indexOf(b)}
                  onChange={(e) => {
                    const business = list[+e.target.value].id;
                    choose(business);
                    nav("/dashboard/parent", {
                      replace: true,
                      state: { business },
                    });
                  }}
                >
                  {list.map((x, i) => (
                    <option key={x.id} value={i}>
                      {x.avatar} {x.name} · {x.kid_name || "Me"}
                    </option>
                  ))}
                </select>
                <Link className="sub" to="/dashboard/parent/setup">
                  + Add business or child
                </Link>
              </div>
            )}
            <Workspace key={b.id} {...{ b, adult, user, load }} />
          </>
        )}
        {enabled("personal") && (
          <Link className="light no-print" to="/dashboard/money">
            Personal Money · Jars & chores
          </Link>
        )}
        {adult && user.private_family && list && !b && <FamilyAccess />}
      </div>
    </div>
  );
}
function Workspace({ b, adult, user, load }) {
  const [book, set] = useState(null),
    [syncProblem, setSyncProblem] = useState(false),
    [tab, setTab] = useState("Today"),
    [open, initial] = useState(""),
    [route, job] = useState(null);
  const [tour, setTour] = useState(null);

  const saving = useRef(false),
    nonce = useRef({}),
    request = useRef(0);
  const api = "/books/" + b.id;
  async function refresh() {
    const version = ++request.current;
    const { data } = await http.get(api);
    if (!data?.today || !Array.isArray(data.rows))
      throw new Error("Invalid cashbook");
    if (version === request.current) {
      set(data);
      setSyncProblem(false);
    }
  }
  useEffect(() => {
    let done = false;
    refresh().catch(() => {
      if (!done) set(false);
    });
    const update = () => {
      if (!done && !document.hidden && !saving.current)
        refresh().catch(() => {
          if (!done) setSyncProblem(true);
        });
    };
    window.addEventListener("focus", update);
    const timer = window.setInterval(update, 30000);
    if (b.supervised && !adult)
      Promise.all([http.get("/work/active"), http.get("/routes/today")])
        .then(([a, r]) =>
          job({
            active: a.data.active,
            count: r.data.total_count - r.data.completed_count,
          }),
        )
        .catch(message);
    return () => {
      done = true;
      window.removeEventListener("focus", update);
      window.clearInterval(timer);
    };
  }, [b.zone, b.supervised]); // eslint-disable-line
  async function send(a) {
    if (saving.current) return false;
    saving.current = true;
    try {
      const sig = JSON.stringify(a);
      if (nonce.current.sig !== sig)
        nonce.current = { sig, id: crypto.randomUUID() };
      await http.post(api, { ...a, id: nonce.current.id });
      nonce.current = {};
      try {
        await refresh();
      } catch {
        set(false);
        toast.info("Saved. Reload to see the latest numbers.");
        return true;
      }
      if (a.op !== "lesson" || a.ref === "finish")
        toast.success(
          ["record", "entry"].includes(a.op) && !adult
            ? "Waiting for your grown-up"
            : "Saved",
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
  const props = {
    tour,
    setTour,
    b: adult ? b : { ...b, kid_name: user.name },
    book,
    adult,
    user,
    go,
    send,
    load,
    open,
    refresh,
  };
  const today = book.daily[book.today];
  return (
    <StudyProvider {...props}>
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
            <span
              className={"bizLogo " + (b.plan?.logo || "plain") + " " + b.color}
            >
              {b.mark}
            </span>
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
      <nav className={"navBar no-print " + (tour === 6 ? "tourNav" : "")}>
        {[
          ["Today", Home],
          ["Money", Wallet],
          ["Learn", BookOpen],
        ].map(([x, I]) => (
          <button
            key={x}
            className="navItem"
            aria-current={x === tab ? "page" : undefined}
            data-tour={x.toLowerCase()}
            onClick={() => {
              go(x);
              if (tour === 6 && x === "Money") setTour(7);
            }}
          >
            <I size={21} />
            {x}
          </button>
        ))}
      </nav>
      {syncProblem && (
        <div className="box pile" role="alert">
          These numbers may be out of date.
          <button className="light" onClick={() => refresh().catch(message)}>
            Refresh records
          </button>
        </div>
      )}
      {tab === "Today" && (
        <>
          <Overview {...props} />
          {(route?.active || route?.count > 0) && (
            <Link
              className="act"
              to={route.active ? "/kid/work" : "/kid/route"}
            >
              {route.active ? "Resume my shift" : "See my jobs"}
            </Link>
          )}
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
          {today && book.closed.includes(book.today) && (
            <div className="box pile">
              <span className="tag">Your receipt</span>
              <div className="head">
                <span>Sales {usd(today.paid)}</span>
                <span>
                  Expenses {usd(today.cost)}
                  {today.refund ? " · Refunded " + usd(today.refund) : ""}
                </span>
              </div>
              <button className="light" onClick={() => go("Money")}>
                See the numbers
              </button>
            </div>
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
          <button
            className="sub no-print tourStart"
            onClick={() => {
              go("Today");
              setTour(0);
            }}
          >
            Take a Tour
          </button>
        </>
      )}
      {tab === "Money" && <Money key={open} {...props} />}

      {tour !== null && (
        <Tour
          intent={b.plan?.intent}
          step={tour}
          set={setTour}
          go={go}
          send={send}
        />
      )}
      {tab === "Learn" && <Learn {...props} />}
      {adult && tab === "Settings" && <Manage {...props} />}
    </StudyProvider>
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
    if (!user.private_family) fetchJobs().catch(message);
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
      if (b.kid_id)
        await http.put("/businesses/" + b.id + "/learning", {
          kid_age_range: form.kid_age_range || "8-11",
          assistance: form.assistance,
          avatar: form.avatar,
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
        {b.kid_id && (
          <>
            <label>
              Learning level
              <select
                value={form.kid_age_range || "8-11"}
                onChange={(e) =>
                  update({ ...form, kid_age_range: e.target.value })
                }
              >
                {Object.entries(levels).map(([id, text]) => (
                  <option key={id} value={id}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Learning help
              <select
                value={form.assistance}
                onChange={(e) =>
                  update({ ...form, assistance: e.target.value })
                }
              >
                {Object.entries(assistance).map(([id, text]) => (
                  <option key={id} value={id}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <Mark value={form} update={update} extra />
        <small>Existing logos stay unchanged.</small>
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
        {!user.private_family &&
          b.kid_id &&
          tick(
            "supervised",
            "Allow supervised jobs and customer addresses. I will accompany my child.",
          )}
        {form.supervised &&
          tick(
            "maps",
            "Allow optional Google maps and address lookup for supervised jobs.",
          )}
        {!user.private_family && b.charging === "weekly" && (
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
      {user.private_family ? (
        <FamilyAccess business={b} />
      ) : (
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
      )}
      <Plans {...{ b, book, send }} />
    </>
  );
}
