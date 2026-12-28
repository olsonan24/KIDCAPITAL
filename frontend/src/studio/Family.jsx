import { estimate } from "./forecast";
import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { http } from "../lib/api";
import { useAuth } from "../lib/auth";
import { usd, cents } from "./numbers";
import { toast } from "sonner";

import "./desk.css";
import "./new.css";

export const fields = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
export function error(e) {
  const d = e?.response?.data?.detail;
  toast.error(
    typeof d === "string"
      ? d
      : "Check the entries and connection. Retry the same save if you lost connection.",
  );
}
export function Input({
  name,
  label,
  optional = false,
  money = false,
  options,
  ...props
}) {
  return (
    <label>
      {label}
      {options ? (
        <select aria-label={label} name={name} required={!optional} {...props}>
          {options.map((x) =>
            Array.isArray(x) ? (
              <option key={x[0]} value={x[0]}>
                {x[1]}
              </option>
            ) : (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
      ) : (
        <input
          name={name}
          required={!optional}
          maxLength={60}
          {...(money
            ? {
                inputMode: "decimal",
                pattern: "[0-9]+([.][0-9]{1,2})?",
                placeholder: "0.00",
              }
            : {})}
          {...props}
        />
      )}
    </label>
  );
}
export function Action({ children, run, text, reset = true }) {
  const [busy, set] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        const form = e.currentTarget;
        const data = fields(e);
        if (busy) return;
        set(true);
        try {
          if ((await run(data, form)) && reset) form.reset();
        } catch (err) {
          error(err);
        } finally {
          set(false);
        }
      }}
    >
      {children}
      <button disabled={busy} className="act">
        {busy ? "Saving…" : text}
      </button>
    </form>
  );
}
export function useJournal(url) {
  const [data, update] = useState(null),
    [bad, fail] = useState(false),
    [busy, lock] = useState(false),
    attempt = useRef({}),
    saving = useRef(false);
  useEffect(() => {
    let alive = true;
    http
      .get(url)
      .then((r) => {
        if (alive) update(r.data);
      })
      .catch(() => {
        if (alive) fail(true);
      });
    return () => {
      alive = false;
    };
  }, [url]);
  async function send(event) {
    if (saving.current) return false;
    saving.current = true;
    lock(true);
    try {
      const entry = { ...event, rev: data.rev },
        sig = JSON.stringify(entry);
      if (attempt.current.sig !== sig)
        attempt.current = { sig, id: crypto.randomUUID() };
      const result = await http.post(url, { ...entry, id: attempt.current.id });
      update(result.data);
      attempt.current = {};
      toast.success("Saved");
      return true;
    } catch (err) {
      error(err);
      if (err.response?.status === 409) fail(true);
      return false;
    } finally {
      saving.current = false;
      lock(false);
    }
  }
  return {
    data,
    send,
    busy,
    loading: bad ? (
      <button className="light" onClick={() => window.location.reload()}>
        Refresh to check your records
      </button>
    ) : !data ? (
      <p>Opening…</p>
    ) : null,
  };
}
export function PersonalSignup() {
  const { user, login } = useAuth(),
    nav = useNavigate();
  if (user)
    return (
      <Link className="sub" to="/dashboard/money">
        Open Personal Money
      </Link>
    );
  return (
    <div className="desk lime">
      <div className="sheet">
        <Link to="/">← KidCapital</Link>
        <div className="box pile">
          <span className="tag">Personal Money · No business needed</span>
          <h1>Start a family wallet</h1>
          <p>
            Track real-life choices together. No banking or money transfers.
          </p>
          <Action
            text="Create family wallet"
            run={async (form) => {
              const { data } = await http.post("/auth/parent/register", {
                ...form,
                adult: true,
                intent: "learn",
              });
              login(data.token, data.user);
              nav("/dashboard/money");
              return true;
            }}
          >
            <Input label="Adult name" name="name" maxLength={30} />
            <Input label="Adult email" name="email" type="email" />
            <Input
              label="Password · 6+ characters"
              name="password"
              type="password"
              minLength={6}
              autoComplete="new-password"
            />
            <label>
              <input required type="checkbox" /> I’m an adult and agree to store
              private family profiles and money records online until I delete my
              account.
            </label>
          </Action>
          <Link to="/login/parent" className="light">
            Already registered? Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
export default function Family() {
  const { user } = useAuth(),
    adult = user.role === "parent";
  const [kids, set] = useState(null),
    [key, choose] = useState(""),
    [bad, fail] = useState(false);
  async function load() {
    try {
      set((await http.get("/pockets")).data);
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const child = kids?.find((x) => x.id === key) || kids?.[0];
  return (
    <main className="desk lime">
      <div className="sheet extra">
        <div className="head">
          <Link to={"/dashboard/" + user.role} className="sub">
            ← Dashboard
          </Link>
          <Link to="/practice?tab=Learn">Learning Center</Link>
        </div>
        <h1>Personal Money</h1>
        <p>
          Track pocket money separately from sales. Never log a move from your
          business as new income.
        </p>
        {bad ? (
          <button onClick={() => window.location.reload()}>Retry</button>
        ) : (
          kids && (
            <>
              {adult && (
                <>
                  <details className="box" open={!kids.length || undefined}>
                    <summary>Add a child without a business</summary>
                    <Action
                      text="Add profile"
                      run={async (d) => {
                        const r = await http.post("/pockets", {
                          ...d,
                          consent: true,
                        });
                        choose(r.data.id);
                        await load();
                        return true;
                      }}
                    >
                      <Input name="name" label="Nickname" maxLength={30} />
                      <Input
                        name="username"
                        label="Kid login"
                        autoComplete="off"
                        pattern="[A-Za-z0-9_\-]{3,45}"
                        maxLength={45}
                      />
                      <Input
                        name="pin"
                        label="Six-digit PIN"
                        autoComplete="new-password"
                        pattern="[0-9]{6}"
                        inputMode="numeric"
                        type="password"
                      />
                      <label>
                        <input type="checkbox" required /> I give permission to
                        save this profile and its records.
                      </label>
                    </Action>
                  </details>
                  {child && (
                    <Input
                      label="Whose wallet?"
                      value={child.id}
                      onChange={(e) => choose(e.target.value)}
                      options={kids.map((x) => [
                        x.id,
                        x.name + " · " + x.username,
                      ])}
                    />
                  )}
                </>
              )}
              {child && <Pocket key={child.id} {...{ child, adult }} />}
            </>
          )
        )}
      </div>
    </main>
  );
}
function split(c, rules) {
  return Object.fromEntries(
    Object.entries(rules)
      .map(([k, n]) => [k, Math.floor((c * n) / 100)])
      .filter(([, v]) => v > 0),
  );
}
function Preview({ amount, s }) {
  if (!amount) return null;
  const parts = split(amount, s.rules);
  return (
    <div className="tint">
      <b>Before you confirm</b>
      {Object.entries(parts).map(([k, v]) => (
        <div key={k}>
          {s.jars[k].name} · {usd(v)}
        </div>
      ))}
      <div>
        Available ·{" "}
        {usd(amount - Object.values(parts).reduce((a, b) => a + b, 0))}
      </div>
    </div>
  );
}
function Pocket({ child, adult }) {
  const { data: s, loading, send, busy } = useJournal("/pockets/" + child.id);
  const [page, show] = useState("Money"),
    [cash, change] = useState(""),
    [move, action] = useState("spend");
  if (loading) return loading;
  const jars = Object.entries(s.jars),
    tasks = Object.entries(s.chores).reverse();
  const saving = jars.reduce((a, [, j]) => a + j.balance, 0);
  const opts = jars.map(([k, j]) => [k, j.name + " · " + usd(j.balance)]);
  return (
    <>
      <section className="box pocket pile">
        <span>{child.name} · Available</span>
        <strong>{usd(s.free)}</strong>
        <div className="metrics">
          {Object.entries({
            Received: s.received,
            Spent: s.spent,
            "In jars": saving,
            Given: s.given,
          }).map(([k, n]) => (
            <div key={k}>
              {k}
              <b>{usd(n)}</b>
            </div>
          ))}
        </div>
      </section>
      <div className="tabs">
        {["Money", "Jars & goals", "Chores", "Giving", "History"].map((k) => (
          <button key={k} aria-pressed={page === k} onClick={() => show(k)}>
            {k}
          </button>
        ))}
      </div>
      {page === "Money" && (
        <>
          <section className="box pile">
            <h2>Money received</h2>
            <p>Only record what you got. Record paid chores in Chores.</p>
            <Action
              text="Confirm money received"
              run={async (d) => {
                const n = cents(cash);
                if (!n) {
                  toast.error("Enter an amount above zero.");
                  return false;
                }
                const ok = await send({
                  op: "receive",
                  ...d,
                  cents: n,
                  parts: split(n, s.rules),
                });
                if (ok) change("");
                return ok;
              }}
            >
              <div className="pair">
                <Input
                  label="From"
                  name="kind"
                  options={["Allowance", "Birthday", "Gift", "Reward", "Other"]}
                />
                <Input
                  label="Received ($)"
                  money
                  value={cash}
                  onChange={(e) => change(e.target.value)}
                />
              </div>
              <Input label="Note (optional)" optional name="note" />
              <Preview amount={cents(cash)} s={s} />
            </Action>
          </section>
          <section className="box pile">
            <h2>Use my money</h2>
            <Action
              text="Confirm choice"
              run={(d) => send({ ...d, op: move, cents: cents(d.cents) })}
            >
              <Input
                label="What happened?"
                value={move}
                onChange={(e) => action(e.target.value)}
                options={[
                  ["spend", "I bought something"],
                  ["reserve", "Put money in a jar"],
                  ["release", "Move money back to available"],
                  ["give", "I gave money"],
                ]}
              />
              {["reserve", "release"].includes(move) && !jars.length ? (
                <button
                  type="button"
                  className="light"
                  onClick={() => show("Jars & goals")}
                >
                  Make a jar first
                </button>
              ) : (
                <Input
                  key={move}
                  name="ref"
                  label={move === "reserve" ? "To jar" : "From"}
                  optional={["spend", "give"].includes(move)}
                  options={[
                    ...(["reserve", "release"].includes(move)
                      ? []
                      : [["", "Available"]]),
                    ...opts,
                  ]}
                />
              )}
              <Input money name="cents" label="Amount ($)" />
              <Input name="note" label="What for?" optional />
            </Action>
          </section>
        </>
      )}
      {page === "Jars & goals" && (
        <>
          <section className="box pile">
            <h2>Make a plan</h2>
            <p>
              A budget gives money a job. Save a little now so a bigger choice
              can wait until you have enough.
            </p>
            <Action
              text="Create jar"
              run={(d) =>
                send({ op: "jar", ...d, cents: cents(d.cents || "0") })
              }
            >
              <Input name="name" label="Jar name" />
              <div className="pair">
                <Input
                  label="Category"
                  name="kind"
                  options={[
                    "Save",
                    "Spend",
                    "Give",
                    "Reinvest",
                    "Tax reserve",
                    "Emergency",
                  ]}
                />
                <Input
                  optional
                  name="cents"
                  money
                  label="Goal ($) · optional"
                />
              </div>
            </Action>
          </section>
          {adult && jars.length > 0 && (
            <section className="box pile">
              <h2>Split each new payment</h2>
              <p>
                Use whole percentages up to 100%. Unassigned money and extra
                cents stay available.
              </p>
              <Action
                text="Save split rules"
                reset={false}
                run={(d) =>
                  send({
                    op: "rules",
                    parts: Object.fromEntries(
                      Object.entries(d).map(([k, v]) => [k, +v]),
                    ),
                  })
                }
              >
                {jars.map(([k, j]) => (
                  <Input
                    key={k}
                    name={k}
                    label={j.name + " (%)"}
                    inputMode="numeric"
                    type="number"
                    min="0"
                    max="100"
                    defaultValue={s.rules[k] || 0}
                  />
                ))}
              </Action>
            </section>
          )}
        </>
      )}
      {["Jars & goals", "Giving"].includes(page) &&
        jars
          .filter(([, j]) => page !== "Giving" || j.kind === "Give")
          .map(([k, j]) => {
            const total = j.balance + (j.kind === "Give" ? j.given : 0),
              pct = j.target ? Math.min(100, (100 * total) / j.target) : 0;
            return (
              <section key={k} className="box pile">
                <span className="tag">
                  {j.kind} · {s.rules[k] || 0}% of new money
                </span>
                <h2>{j.name}</h2>
                <b>
                  {usd(j.balance)} set aside{" "}
                  {j.kind === "Give" && " · " + usd(j.given) + " given"}
                </b>
                {j.target > 0 && (
                  <>
                    <progress max={100} value={pct} />
                    <p>
                      {Math.floor(pct)}% of {usd(j.target)} ·{" "}
                      {pct === 100
                        ? "Goal reached!"
                        : usd(j.target - total) + " left"}
                    </p>
                    <small>{j.kind !== "Give" && estimate(s, k)}</small>
                  </>
                )}
              </section>
            );
          })}
      {page === "Giving" && (
        <section className="box pile">
          <h2>Help someone</h2>
          <p>
            Set money aside in a Give jar. It stays yours until you record “I
            gave money” in Money. A kind act can be free.
          </p>
          <button className="light" onClick={() => show("Jars & goals")}>
            Set a giving goal
          </button>
          <Action
            text="Save private reflection"
            run={(d) => send({ op: "service", ...d })}
          >
            <Input name="name" label="Service completed" />
            <Input name="note" label="What did you learn?" maxLength={200} />
            <Input
              label="Giving goal"
              name="ref"
              optional
              options={[
                ["", "No jar"],
                ...opts.filter(([k]) => s.jars[k].kind === "Give"),
              ]}
            />
          </Action>
          {s.history
            .filter((h) => h.op === "service")
            .map((h) => (
              <p key={h.id}>
                {h.name} · {h.note}
              </p>
            ))}
        </section>
      )}
      {page === "Chores" && (
        <>
          {adult && (
            <section className="box pile">
              <h2>Chore for {child.name}</h2>
              <Action
                text="Assign chore"
                run={(d) => send({ ...d, op: "chore", cents: cents(d.cents) })}
              >
                <Input name="name" label="Chore name" />
                <Input label="Instructions" name="note" optional />
                <Input name="cents" money label="Pay ($)" />
                <div className="pair">
                  <Input name="day" label="Due date" type="date" optional />
                  <Input
                    label="Repeat after payment"
                    name="kind"
                    options={["Once", "Daily", "Weekly", "Monthly"]}
                  />
                </div>
              </Action>
            </section>
          )}
          {!tasks.length && <p>No chores yet.</p>}
          {tasks.map(([ref, t]) => (
            <section className="box pile" key={ref}>
              <span className="tag">
                {t.status} · {t.repeat} {t.due}
              </span>
              <h2>
                {t.name} · {usd(t.cents)}
              </h2>
              <p>{t.description}</p>
              {t.status === "Open" && (
                <button
                  disabled={busy}
                  className="act"
                  onClick={() => send({ op: "done", ref })}
                >
                  Mark complete
                </button>
              )}
              {adult && t.status === "For review" && (
                <div className="pair">
                  <button
                    className="act"
                    onClick={() => send({ op: "approve", ref })}
                  >
                    Approve completion
                  </button>
                  <button
                    className="light"
                    onClick={() => send({ op: "reopen", ref })}
                  >
                    Try again
                  </button>
                </div>
              )}
              {t.status === "Approved" && (
                <>
                  <b>Approved · unpaid</b>
                  <Preview amount={t.cents} s={s} />
                  {adult && (
                    <button
                      disabled={busy}
                      className="act"
                      onClick={() =>
                        send({ op: "pay", ref, parts: split(t.cents, s.rules) })
                      }
                    >
                      {t.cents
                        ? "Record payment already made"
                        : "Finish unpaid chore"}
                    </button>
                  )}
                </>
              )}
              {adult &&
                t.repeat !== "Once" &&
                !["Paid", "Finished"].includes(t.status) && (
                  <button
                    className="sub"
                    onClick={() => send({ op: "stop", ref })}
                  >
                    Stop repeating
                  </button>
                )}
            </section>
          ))}
        </>
      )}
      {page === "History" && (
        <section className="box pile">
          <h2>Private history</h2>
          {s.history
            .slice()
            .reverse()
            .map((h) => (
              <div key={h.id} className="tint">
                {h.at.slice(0, 10)} · {h.op} · {h.kind}{" "}
                {h.name || s.jars[h.ref]?.name || s.chores[h.ref]?.name}{" "}
                {h.cents != null && usd(h.cents)}
                <p>{h.note}</p>
                {h.parts &&
                  Object.entries(h.parts).map(([k, n]) => (
                    <small key={k}>
                      {s.jars[k]?.name}{" "}
                      {h.op === "rules" ? n + "%" : usd(n)}{" "}
                    </small>
                  ))}
              </div>
            ))}
        </section>
      )}
    </>
  );
}
