import { enabled } from "../studio/features";
import { ConfirmChange } from "./FamilyAccess";
import { useState, useEffect, useRef } from "react";
import { http } from "../lib/api";
import { usd, cents } from "./numbers";
import Receipts from "./Receipts";
import "./extras.css";

function error(e) {
  const msg = e.response?.data?.detail;
  return typeof msg === "string"
    ? msg
    : e.response
      ? "Check the highlighted amounts and required fields."
      : "Connection lost. Your answers are here. Retry the same action or reload to verify it.";
}
export default function FamilyTools({ user, b, book, adult }) {
  const [tab, set] = useState(b || !enabled("wallet") ? "" : "Personal money");
  return (
    <section className="box pile extra">
      <div className="head">
        <strong>Family tools</strong>
        <small>Optional · Private</small>
      </div>
      <div className="line">
        {[
          ...(enabled("wallet") ? ["Personal money"] : []),
          ...(adult && b && enabled("stock") ? ["Inventory"] : []),
          ...(adult && b && enabled("receipts") ? ["Receipts"] : []),
        ].map((t) => (
          <button
            className={tab === t ? "act" : "light"}
            key={t}
            aria-expanded={tab === t}
            onClick={() => set(tab === t ? "" : t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Personal money" && (
        <Profiles
          hosted={user.private_family}
          adult={adult}
          init={b?.kid_id || user.id}
        />
      )}
      {tab === "Inventory" && (
        <Journal path={"/extras/stock/" + b.id} book={book} adult />
      )}
      {tab === "Receipts" && <Receipts b={b} book={book} />}
      {adult && (
        <details>
          <summary>Add to Home Screen</summary>
          <p>
            On iPhone, open KidCapital in Safari, tap Share, then Add to Home
            Screen and Add. On Android, open the browser menu and choose Install
            app or Add to Home screen. Use the same address each time.
            Device-only books may stay in the original browser.
          </p>
        </details>
      )}
    </section>
  );
}

function Profiles({ adult, init, hosted }) {
  const [kids, list] = useState([]),
    [key, pick] = useState(init),
    [err, warn] = useState(""),
    [busy, set] = useState(false);
  async function load() {
    try {
      list((await http.get("/pockets")).data);
      warn("");
    } catch (e) {
      warn(error(e));
    }
  }
  useEffect(() => {
    load();
  }, []);
  return (
    <>
      {err && <p role="alert">{err}</p>}
      {adult && (
        <>
          <label>
            Whose money?
            <select value={key} onChange={(e) => pick(e.target.value)}>
              {kids.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <details>
            <summary>Add child without a business</summary>
            <form
              className="pile"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                set(true);
                try {
                  const { data } = await http.post("/pockets", {
                    ...Object.fromEntries(new FormData(form)),
                    consent: true,
                  });
                  form.reset();
                  form.parentElement.open = false;
                  await load();
                  pick(data.id);
                } catch (e) {
                  warn(error(e));
                } finally {
                  set(false);
                }
              }}
            >
              <label>
                Nickname
                <input name="name" maxLength={30} required />
              </label>
              <label>
                Kid login
                <input
                  name="username"
                  pattern="[A-Za-z0-9_\-]{3,45}"
                  required
                />
              </label>
              <label>
                Six-digit PIN
                <input
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  autoComplete="new-password"
                  required
                />
              </label>
              <label>
                <input type="checkbox" required /> I agree to save this child's
                records privately.
              </label>
              <button className="act" disabled={busy}>
                Create child login
              </button>
            </form>
          </details>
        </>
      )}
      {adult &&
        hosted &&
        kids
          .filter((x) => x.id === key && x.pocket_only)
          .map((x) => (
            <details key={x.id}>
              <summary>Kid login and PIN</summary>
              <ConfirmChange business={{ id: key, kid_username: x.username }} />
            </details>
          ))}
      {kids.some((x) => x.id === key) && (
        <Journal key={key} path={"/extras/wallet/" + key} adult={adult} />
      )}
    </>
  );
}
function Journal({ path, book, adult }) {
  const [d, show] = useState(null),
    [err, warn] = useState(""),
    [working, set] = useState(false),
    attempt = useRef({});
  useEffect(() => {
    http
      .get(path)
      .then((r) => show(r.data))
      .catch((e) => warn(error(e)));
  }, [path]);
  async function post(a) {
    if (working) return;
    set(true);
    warn("");
    try {
      const sig = JSON.stringify(a);
      if (attempt.current.sig !== sig)
        attempt.current = { sig, id: crypto.randomUUID() };
      const { data } = await http.post(path, {
        ...a,
        id: attempt.current.id,
        rev: d.rev,
      });
      show(data);
      attempt.current = {};
    } catch (e) {
      warn(error(e));
    } finally {
      set(false);
    }
  }
  return (
    <>
      {err && <p role="alert">{err}</p>}
      {d && (
        <fieldset disabled={working} className="pile">
          {book ? (
            <Stock {...{ book, d, post }} />
          ) : (
            <Wallet {...{ adult, d, post }} />
          )}
          <details>
            <summary>Activity · last 100</summary>
            {[...d.events].reverse().map((e) => (
              <p key={e.id}>
                {e.at} · {e.op} · {e.name} {e.qty ? e.qty + " " : ""}
                {e.cents ? usd(e.cents) : ""} {e.note}
              </p>
            ))}
          </details>
        </fieldset>
      )}
    </>
  );
}
function Entry({ title, fields = [], action, preview }) {
  const [v, edit] = useState({});
  return (
    <details>
      <summary>{title}</summary>
      <form
        className="pile"
        onSubmit={(e) => {
          e.preventDefault();
          action(v);
        }}
      >
        {fields.map(
          ([key, label, type = "text", initial = "", optional = false]) => {
            const props = {
              required: !optional,
              value: v[key] ?? initial,
              onChange: (e) => edit({ ...v, [key]: e.target.value }),
            };
            return (
              <label key={key}>
                {label}
                {Array.isArray(type) ? (
                  <select {...props}>
                    <option value="">Choose…</option>
                    {type.map((x) => {
                      const [id, name] = Array.isArray(x) ? x : [x, x];
                      return (
                        <option value={id} key={id}>
                          {name}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <input
                    {...props}
                    maxLength={key === "note" ? 260 : 70}
                    type={type === "cash" ? "number" : type}
                    inputMode={
                      type === "cash"
                        ? "decimal"
                        : type === "number"
                          ? "numeric"
                          : undefined
                    }
                    min={["number", "cash"].includes(type) ? 0 : undefined}
                    step={type === "cash" ? ".01" : undefined}
                  />
                )}
              </label>
            );
          },
        )}
        {preview?.(v)}
        <button className="act">Confirm {title.toLowerCase()}</button>
      </form>
    </details>
  );
}
const amount = ["amount", "Amount ($)", "cash"],
  note = ["note", "Notes", "text", "", true];
function split(d, n) {
  return Object.fromEntries(
    d.goals
      .filter((g) => g.rate)
      .map((g) => [g.id, Math.floor((n * g.rate) / 100)]),
  );
}
function Preview({ d, n }) {
  const s = split(d, n);
  return (
    <p className="memo">
      {d.goals
        .filter((g) => g.rate)
        .map((g) => (
          <span key={g.id}>
            {g.name} {usd(s[g.id])} ·{" "}
          </span>
        ))}
      Available {usd(n - Object.values(s).reduce((a, b) => a + b, 0))}
    </p>
  );
}
function estimate(d, g) {
  const dates = d.events
    .filter(
      (e) =>
        (e.op === "reserve" && e.ref === g.id) ||
        (["pay", "income"].includes(e.op) && e.parts?.[g.id]),
    )
    .map((e) => e.at);
  const span = (Date.parse(dates.at(-1)) - Date.parse(dates[0])) / 86400000;
  if (g.balance >= g.target) return "Goal reached!";
  if (
    dates.length < 3 ||
    span < 14 ||
    !g.balance ||
    d.rev > 100 ||
    d.events.some((e) => ["give", "release"].includes(e.op) && e.ref === g.id)
  )
    return "Keep saving to see a forecast.";
  const end =
    Date.parse(dates.at(-1)) +
    Math.ceil(((g.target - g.balance) * span) / g.balance) * 86400000;
  return end > Date.now() && end < Date.now() + 10 * 365 * 86400000
    ? "At this pace, around " + new Date(end).toISOString().slice(0, 10)
    : "No current forecast.";
}
function Wallet({ d, adult, post }) {
  const held = d.goals.reduce((s, g) => s + g.balance, 0);
  return (
    <>
      <div className="summary3">
        <small>Available now</small>
        <h2>{usd(d.received - d.spent - held)}</h2>
        Received {usd(d.received)} · Spent {usd(d.spent)} (given {usd(d.given)})
        · Set aside {usd(held)}
      </div>
      <small>
        Keep business sales and transfers out of this personal record. Only
        enter money once. Paid chores appear automatically.
      </small>
      <Entry
        key={"income" + d.rev}
        title="Money received"
        fields={[
          [
            "name",
            "Source",
            ["Allowance", "Birthday", "Gift", "Reward", "Other"],
          ],
          amount,
          note,
        ]}
        preview={(v) => <Preview d={d} n={cents(v.amount) || 0} />}
        action={(v) =>
          post({
            op: "income",
            name: v.name,
            note: v.note,
            cents: cents(v.amount),
            parts: split(d, cents(v.amount)),
          })
        }
      />
      <Entry
        key={"spend" + d.rev}
        title="Personal purchase"
        fields={[["name", "What did you buy?"], amount]}
        action={(v) =>
          post({ op: "purchase", name: v.name, cents: cents(v.amount) })
        }
      />
      <h3>Chores</h3>
      {adult && (
        <Entry
          key={"job" + d.rev}
          title="New chore"
          fields={[
            ["name", "Chore"],
            note,
            amount,
            ["date", "Due", "date"],
            [
              "repeat",
              "Repeat",
              [
                [0, "Once"],
                [1, "Daily"],
                [7, "Weekly"],
                [14, "Every two weeks"],
                [30, "Every 30 days"],
              ],
            ],
          ]}
          action={(v) =>
            post({
              op: "chore",
              name: v.name,
              note: v.note,
              cents: cents(v.amount),
              qty: +v.repeat,
              date: v.date,
            })
          }
        />
      )}
      {d.chores
        .filter((j) => j.status !== "paid")
        .map((j) => (
          <div className="memo" key={j.id}>
            <strong>
              {j.name} · {usd(j.cents)}
            </strong>
            <p>
              {j.note} · Due {j.due} · {j.status} · unpaid
            </p>
            {adult && j.status === "approved" && <Preview d={d} n={j.cents} />}
            {(adult || j.status === "open") && (
              <button
                className="light"
                onClick={() =>
                  post({
                    ref: j.id,
                    op: { open: "done", done: "approve", approved: "pay" }[
                      j.status
                    ],
                    parts: j.status === "approved" ? split(d, j.cents) : {},
                  })
                }
              >
                {
                  {
                    open: "Mark complete",
                    done: "Approve work",
                    approved: "Confirm money paid",
                  }[j.status]
                }
              </button>
            )}
          </div>
        ))}
      <h3>My goals</h3>
      <small>
        Saving today lets you choose something bigger later. Money set aside for
        giving stays yours until you give it.
      </small>
      <Entry
        key={"goal" + d.rev}
        title="New goal"
        fields={[
          ["name", "Goal name"],
          [
            "unit",
            "Category",
            [
              "Save",
              "Spend",
              "Give",
              "Reinvest",
              "Taxes",
              "Emergency",
              "Other",
            ],
          ],
          ["amount", "Target ($)", "cash"],
        ]}
        action={(v) =>
          post({
            op: "goal",
            name: v.name,
            unit: v.unit,
            cents: cents(v.amount),
          })
        }
      />
      {adult && !!d.goals.length && (
        <Entry
          key={"rules" + d.rev}
          title="Automatic split"
          fields={d.goals.map((g) => [g.id, g.name + " (%)", "number", g.rate])}
          preview={(v) => (
            <p>Allocate up to 100%. Leftover cents stay available.</p>
          )}
          action={(v) =>
            post({
              op: "rules",
              parts: Object.fromEntries(
                d.goals.map((g) => [g.id, +(v[g.id] ?? g.rate)]),
              ),
            })
          }
        />
      )}
      {d.goals.map((g) => (
        <article className="memo" key={g.id}>
          <strong>
            {g.name} · {g.unit} · {g.rate}% split
          </strong>
          <progress max={g.target} value={g.balance} />
          <p>
            {usd(g.balance)} of {usd(g.target)} (
            {Math.floor((100 * g.balance) / g.target)}%) ·{" "}
            {usd(Math.max(0, g.target - g.balance))} left
          </p>
          <small>{estimate(d, g)}</small>
          {g.unit === "Give" && <p>Actually given {usd(g.given)}</p>}
          <Entry
            key={d.rev}
            title="Move money"
            fields={[
              [
                "op",
                "Action",
                [
                  ["reserve", "Set aside"],
                  ["release", "Return to available"],
                  ...(g.unit === "Give"
                    ? [["give", "I donated this amount"]]
                    : []),
                ],
              ],
              amount,
            ]}
            action={(v) =>
              post({ op: v.op, ref: g.id, cents: cents(v.amount) })
            }
          />
        </article>
      ))}
      <Entry
        key={"svc" + d.rev}
        title="Service journal"
        fields={[
          ["name", "Who did you help? Use a nickname."],
          ["note", "What did you do and learn?"],
        ]}
        action={(v) => post({ op: "service", ...v })}
      />
    </>
  );
}
const count = ["qty", "Quantity", "number"],
  low = ["low", "Remind me at", "number", 0];
function Stock({ book, d, post }) {
  const purchase = [
    count,
    amount,
    ["note", "Supplier"],
    ["date", "Purchase date", "date", book.today],
  ];
  const buy = (v, i) =>
    post({
      op: "buy",
      ref: i?.id,
      name: v.name,
      unit: v.unit,
      qty: +v.qty,
      cents: cents(v.amount),
      low: +(v.low || 0),
      date: v.date || book.today,
      note: v.note,
    });
  const sales = book.rows.filter(
    (x) => x.kind === "sale" && x.status === "confirmed",
  );
  return (
    <>
      <small>
        Use whole measures like grams or cups. Record purchases in Money once.
        These estimates never add expenses. Apply a recipe after confirming a
        sale.
      </small>
      <Entry
        key={"item" + d.rev}
        title="New supply"
        fields={[
          ["name", "Supply"],
          ["unit", "Measure (cup, gram, piece)"],
          ...purchase,
          low,
        ]}
        action={(v) => buy(v)}
      />
      {d.items.map((i) => (
        <article className="memo" key={i.id}>
          <strong>
            {i.name} · {+(i.left / 1e6).toFixed(4)} {i.unit} left
          </strong>
          <p>
            {usd(Math.round(i.cost * 100) / 100)} each ·{" "}
            {usd(Math.round((i.left * i.cost) / 1e6))} on hand
          </p>
          <small>
            Used {i.used / 1e6} · Wasted {i.waste / 1e6}
          </small>
          {i.left <= i.low * 1e6 && <p>Low stock · Time to restock</p>}
          <Entry
            key={"restock" + d.rev}
            title="Restock"
            fields={purchase}
            action={(v) => buy(v, i)}
          />
          <Entry
            key={d.rev}
            title="Adjust supply"
            fields={[
              [
                "op",
                "Reason",
                [
                  ["used", "Used"],
                  ["waste", "Waste or damage"],
                  ["count", "Correct count and reminder"],
                ],
              ],
              count,
              ["low", "Reminder for corrected count", "number", i.low],
              note,
            ]}
            action={(v) =>
              post({
                op: v.op,
                ref: i.id,
                qty: +v.qty,
                low: +(v.low ?? i.low),
                note: v.note,
              })
            }
          />
        </article>
      ))}
      {!!d.items.length && (
        <Entry
          key={"recipe" + d.rev}
          title="New recipe"
          fields={[
            ["name", "Product name"],
            ["qty", "Batch yield", "number"],
            ["amount", "Price per product ($)", "cash"],
            ...d.items.map((i) => [
              i.id,
              i.name + " per batch (" + i.unit + ")",
              "number",
              0,
            ]),
          ]}
          action={(v) =>
            post({
              op: "recipe",
              name: v.name,
              qty: +v.qty,
              cents: cents(v.amount),
              parts: Object.fromEntries(
                d.items.filter((i) => +v[i.id]).map((i) => [i.id, +v[i.id]]),
              ),
            })
          }
        />
      )}
      {d.recipes.map((r) => {
        const ingredients = d.items.filter((i) => r.parts[i.id]),
          cost = ingredients.reduce((s, i) => s + i.cost * r.parts[i.id], 0),
          unit = cost / r.qty;
        return (
          <article className="memo" key={r.id}>
            <h3>{r.name}</h3>
            <p>
              {ingredients.map((i) => r.parts[i.id] + " " + i.name).join(" + ")}{" "}
              makes {r.qty}
            </p>
            <strong>
              Enough for{" "}
              {Math.min(
                ...ingredients.map((i) =>
                  Math.floor((i.left * r.qty) / (r.parts[i.id] * 1e6)),
                ),
              )}{" "}
              products
            </strong>
            <p>
              Batch {usd(Math.round(cost))} · Each {usd(Math.round(unit))} ·
              Contribution {usd(Math.round(r.price - unit))} at {usd(r.price)}
            </p>
            <Entry
              key={d.rev}
              title="Use recipe"
              fields={[
                [
                  "sale",
                  "Apply to a sale or leave blank for manual use",
                  sales
                    .filter((x) => !d.links[x.id])
                    .map((x) => [
                      x.id,
                      x.day +
                        " · " +
                        (x.label || "Sale") +
                        " × " +
                        x.units +
                        " · " +
                        usd(x.cents),
                    ]),
                  "",
                  true,
                ],
                ["qty", "Manual quantity only", "number", "", true],
              ]}
              action={(v) =>
                post({
                  op: "produce",
                  ref: r.id,
                  sale: v.sale,
                  qty: +v.qty || 0,
                })
              }
            />
          </article>
        );
      })}
      {Object.entries(d.links).map(([sale, id]) => (
        <button
          key={sale}
          className="light"
          onClick={() => post({ op: "undo", sale })}
        >
          {sales.some((x) => x.id === sale)
            ? "Undo use"
            : "Sale changed · restore supplies"}{" "}
          · {d.events.find((e) => e.id === id)?.name} {sale.slice(-6)}
        </button>
      ))}
    </>
  );
}
