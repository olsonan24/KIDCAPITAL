import { enabled } from "@/studio/features";
import { useState, useEffect } from "react";
import { http } from "../lib/api";
import { Action, Input, useJournal, error } from "./Family";
import { usd, cents } from "./numbers";
import { csv, series } from "./finance";
import { toast } from "sonner";
const options = (obj) => Object.entries(obj).map(([k, v]) => [k, v.name]);
const quantity = (n) =>
  Number.isFinite(+n) && +n >= 0 ? Math.round(Number(n) * 1000) : null;
const rate = (i) =>
  i.left ? i.value / i.left : (i.last.cents * 1000) / i.last.qty;
const dollars = (n) => "$" + (n / 100).toFixed(Number.isInteger(n) ? 2 : 4);
function Qty(props) {
  return (
    <Input
      inputMode="decimal"
      pattern="[0-9]+([.][0-9]{1,3})?"
      placeholder="0"
      {...props}
    />
  );
}
export function recipeCost(recipe, items) {
  let cost = 0,
    limit = Infinity;
  for (const [key, n] of Object.entries(recipe.parts)) {
    const i = items[key];
    cost += (rate(i) * n) / 1000;
    limit = Math.min(limit, Math.floor((i.left * recipe.yieldCount) / n));
  }
  return { cost, unit: cost / recipe.yieldCount, limit };
}
function Stock({ b, book }) {
  const { data: s, send, loading } = useJournal("/stock/" + b.id);
  const [key, choose] = useState(""),
    [kind, act] = useState("use"),
    [recipe, pick] = useState(""),
    [sale, select] = useState("");
  if (loading) return loading;
  const items = options(s.items),
    recipes = options(s.recipes),
    sales = book.rows
      .filter(
        (r) =>
          r.kind === "sale" &&
          r.status === "confirmed" &&
          !s.history.some((h) => h.sale === r.id),
      )
      .reverse();
  const product = s.recipes[recipe],
    row = sales.find((x) => x.id === sale);
  return (
    <div className="pile">
      <p>
        Track supplies here. Record cash paid once in your cashbook. Using
        ingredients adds no new expense.
      </p>
      {items.map(([id, name]) => {
        const i = s.items[id];
        return (
          <article className="tint pile" key={id}>
            <div className="head">
              <h3>{name}</h3>
              <b>
                {i.left / 1000} {i.unit} left
              </b>
            </div>
            {i.left <= i.low && (
              <b className="notice">
                Time to reorder · threshold {i.low / 1000}
              </b>
            )}
            <div className="metrics">
              {[
                ["Bought", i.bought / 1000],
                ["Used", i.used / 1000],
                ["Waste", i.waste / 1000],
                ["Value", usd(Math.round(i.value / 1000))],
              ].map(([l, v]) => (
                <div key={l}>
                  {l}
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <small>
              {dollars(rate(i))} per unit · weighted estimate
              <br />
              Last purchase {i.last.day} · {i.last.supplier} ·{" "}
              {usd(i.last.cents)} for {i.last.qty / 1000}
            </small>
          </article>
        );
      })}
      <details className="fold" open={!items.length || undefined}>
        <summary>Buy or restock supplies</summary>
        <Action
          text="Save stock purchase"
          run={async (d) => {
            const ok = await send({
              ...d,
              op: "buy",
              ref: key,
              cents: cents(d.cents),
              qty: quantity(d.qty),
              low: quantity(d.low || 0),
            });
            if (ok) choose("");
            return ok;
          }}
        >
          <Input
            label="Supply"
            value={key}
            onChange={(e) => choose(e.target.value)}
            options={[["", "New supply"], ...items]}
            optional
          />
          {!key && (
            <>
              <Input name="name" label="Supply name" />
              <Input
                name="unit"
                label="Unit of measure"
                placeholder="cup, ounce, bag"
                maxLength={20}
              />
              <Qty label="Reorder at" name="low" optional />
            </>
          )}
          <div className="pair">
            <Qty name="qty" label="Quantity bought" />
            <Input money name="cents" label="Purchase total ($)" />
          </div>
          <Input
            name="day"
            label="Purchase date"
            type="date"
            max={book.today}
            defaultValue={book.today}
          />
          <Input name="note" label="Supplier" optional />
        </Action>
      </details>
      {!!items.length && (
        <>
          <details className="fold">
            <summary>Use, waste or correct stock</summary>
            <Action
              text="Update stock"
              run={(d) =>
                send({
                  ...d,
                  op: kind,
                  qty: quantity(d.qty),
                  low: quantity(d.low || 0),
                })
              }
            >
              <Input label="Item" name="ref" options={items} />
              <Input
                label="Reason"
                value={kind}
                onChange={(e) => act(e.target.value)}
                options={[
                  ["use", "Used"],
                  ["waste", "Wasted"],
                  ["damage", "Damaged"],
                  ["count", "Correct a count"],
                ]}
              />
              <Qty
                name="qty"
                label={
                  kind === "count" ? "Actual quantity left" : "Quantity removed"
                }
              />
              {kind === "count" && (
                <Qty name="low" label="New reorder threshold" />
              )}
              <Input
                name="note"
                label="Explanation"
                optional={kind !== "count"}
              />
            </Action>
          </details>
          <details className="fold">
            <summary>Make a recipe</summary>
            <Action
              text="Save recipe"
              run={(d) =>
                send({
                  op: "recipe",
                  name: d.name,
                  qty: Number(d.qty),
                  cents: cents(d.price),
                  parts: Object.fromEntries(
                    items
                      .filter(([k]) => quantity(d[k]))
                      .map(([k]) => [k, quantity(d[k])]),
                  ),
                })
              }
            >
              <Input name="name" label="Product name" />
              <div className="pair">
                <Input name="price" label="Selling price ($)" money />
                <Input
                  name="qty"
                  label="Products per batch"
                  pattern="[0-9]+"
                  inputMode="numeric"
                />
              </div>
              <p>How much goes into one batch? Leave unused supplies blank.</p>
              {items.map(([k, n]) => (
                <Qty
                  name={k}
                  key={k}
                  optional
                  label={n + " · " + s.items[k].unit}
                />
              ))}
            </Action>
          </details>
        </>
      )}
      {recipes.map(([k, name]) => {
        const r = s.recipes[k],
          v = recipeCost(r, s.items);
        return (
          <article key={k} className="tint pile">
            <h3>
              {name} · enough for {v.limit} more
            </h3>
            <p>
              {Object.entries(r.parts)
                .map(
                  ([id, n]) =>
                    n / 1000 +
                    " " +
                    s.items[id].unit +
                    " of " +
                    s.items[id].name,
                )
                .join(" · ")}
            </p>
            <div className="metrics">
              <div>
                Batch of {r.yieldCount}
                <b>{dollars(v.cost)}</b>
              </div>
              <div>
                Each<b>{dollars(v.unit)}</b>
              </div>
              <div>
                Price<b>{usd(r.price)}</b>
              </div>
              <div>
                Left per sale<b>{dollars(r.price - v.unit)}</b>
              </div>
            </div>
            <small>
              Estimate before overhead, assuming proportional batches.
            </small>
          </article>
        );
      })}
      {!!recipes.length && (
        <details className="fold">
          <summary>Use a recipe for a saved sale</summary>
          {sales.length ? (
            <Action
              text="Deduct ingredients once"
              run={async () => {
                const ok = await send({ op: "sale", ref: recipe, note: sale });
                if (ok) select("");
                return ok;
              }}
            >
              <Input
                label="Confirmed sale"
                value={sale}
                onChange={(e) => select(e.target.value)}
                options={[
                  ["", "Choose a sale"],
                  ...sales.map((r) => [
                    r.id,
                    r.day +
                      " · " +
                      (r.label || "Sale") +
                      " × " +
                      r.units +
                      " · " +
                      usd(r.cents),
                  ]),
                ]}
              />
              <Input
                label="Recipe to use"
                value={recipe}
                onChange={(e) => pick(e.target.value)}
                options={[["", "Choose a recipe"], ...recipes]}
              />
              {product &&
                row &&
                Object.entries(product.parts).map(([k, n]) => (
                  <div key={k}>
                    {s.items[k].name} ·{" "}
                    {(s.items[k].left -
                      Math.ceil((row.units * n) / product.yieldCount)) /
                      1000}{" "}
                    remaining
                  </div>
                ))}
            </Action>
          ) : (
            <p>No unused confirmed sales. Save or approve a sale first.</p>
          )}
          <small>
            After correcting a sale, check the physical count before applying
            another deduction.
          </small>
        </details>
      )}
      <details className="fold">
        <summary>Stock history</summary>
        {s.history
          .slice()
          .reverse()
          .map((h) => (
            <p key={h.id}>
              {h.day} · {h.op} · {s.items[h.ref]?.name || h.name} ·{" "}
              {["recipe", "sale"].includes(h.op) ? h.qty : h.qty / 1000}{" "}
              {h.cents != null && usd(h.cents)} {h.op !== "sale" && h.note}{" "}
              {h.sale &&
                !book.rows.some(
                  (r) => r.id === h.sale && r.status === "confirmed",
                ) &&
                "Sale changed · check stock"}
            </p>
          ))}
      </details>
    </div>
  );
}
function download(blob, name) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function Copy({ blob }) {
  const [src, set] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return blob.type === "application/pdf" ? (
    <iframe width="100%" height="440" title="Receipt PDF" src={src} />
  ) : (
    <img alt="Receipt copy" src={src} />
  );
}
const fileName = (r) =>
  r.day +
  "-" +
  r._id.slice(0, 15) +
  (r.mime === "application/pdf" ? ".pdf" : ".jpg");
function Receipts({ b, book }) {
  const path = "/receipts/" + b.id,
    [list, set] = useState([]),
    [view, show] = useState(null),
    [filter, change] = useState({}),
    [batch, choose] = useState(0);
  const rows = book.rows
    .filter(
      (r) =>
        ["cost", "startup", "fee"].includes(r.kind) && r.status === "confirmed",
    )
    .reverse();
  useEffect(() => {
    http
      .get(path)
      .then((r) => set(r.data))
      .catch(error);
  }, [path]);
  async function load() {
    set((await http.get(path)).data);
  }
  async function upload(d, form) {
    const files = [...form.camera.files, ...form.upload.files];
    if (!files.length) return toast.error("Choose a receipt.");
    for (const f of files) {
      if (f.size > 2097152) return toast.error("Choose a file under 2 MB.");
      await http.post(path + "/" + encodeURIComponent(d.line), f, {
        headers: {
          "Content-Type": f.type,
          "X-Supplier": encodeURIComponent(d.supplier),
          "X-Read-Text": d.extract ? "yes" : "no",
        },
      });
      await load();
    }
    toast.success("Private copies saved");
    return true;
  }
  async function get(r) {
    return (await http.get(path + "/copy/" + r._id, { responseType: "blob" }))
      .data;
  }
  const filtered = list.filter(
    (r) =>
      (!filter.day || filter.day === r.day) &&
      (!filter.category || filter.category === r.category) &&
      (!filter.amount || cents(filter.amount) === r.cents) &&
      [r.supplier, r.label, r.guess?.merchant]
        .join(" ")
        .toLowerCase()
        .includes((filter.text || "").toLowerCase()),
  );
  const page = filtered.slice(batch * 12, batch * 12 + 12);
  async function archive() {
    const { zipSync, strToU8 } = await import("fflate");
    const files = { "confirmed.csv": strToU8(csv(series(book))) },
      manifest = [];
    for (const r of page) {
      const name = fileName(r);
      files[name] = new Uint8Array(await (await get(r)).arrayBuffer());
      manifest.push({
        file: name,
        transaction: r.line,
        day: r.day,
        amount: r.cents,
        supplier: r.supplier,
        category: r.category,
        label: r.label,
        active: rows.some((x) => x.id === r.line),
      });
    }
    files["receipts.json"] = strToU8(JSON.stringify(manifest, null, 2));
    download(
      new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
      "private-records.zip",
    );
  }
  const attr = (k) => ({
    value: filter[k] || "",
    optional: true,
    onChange: (e) => {
      change({ ...filter, [k]: e.target.value });
      choose(0);
      show(null);
    },
  });
  return (
    <div className="pile">
      <p>
        Private copies for {b.name}. Switch businesses on the dashboard. Save
        the expense first. Attachments never change money.
      </p>
      {rows.length ? (
        <Action text="Attach private copies" run={upload}>
          <Input
            label="Saved expense"
            name="line"
            options={rows.map((r) => [
              r.id,
              r.day + " · " + (r.label || r.kind) + " · " + usd(r.cents),
            ])}
          />
          <Input label="Supplier on receipt" name="supplier" optional />
          <label>
            Take a photo
            <input
              name="camera"
              type="file"
              capture="environment"
              accept="image/*"
            />
          </label>
          <label>
            Choose copies
            <input
              name="upload"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,application/pdf"
            />
          </label>
          <small>
            JPEG, PNG, WebP or PDF · 2 MB each, up to 5 pages. Photos become
            JPEGs and PDFs become image copies. Keep originals separately.
          </small>
          <label>
            <input name="extract" type="checkbox" /> Suggest details from PDF
            text. Check each suggestion against the original.
          </label>
        </Action>
      ) : (
        <p>Record or approve an expense to attach your first receipt.</p>
      )}
      <h3>Find a receipt</h3>
      <div className="pair">
        <Input label="Supplier or item" {...attr("text")} />
        <Input label="Expense date" type="date" {...attr("day")} />
      </div>
      <div className="pair">
        <Input
          label="Expense type"
          {...attr("category")}
          options={[
            ["", "All"],
            ["cost", "Purchase"],
            ["startup", "Startup"],
            ["fee", "Fee"],
          ]}
        />
        <Input label="Exact amount ($)" {...attr("amount")} money />
      </div>
      <Action text="Export all confirmed records + these copies" run={archive}>
        <small>
          {filtered.length} matches · 12 copies per file. Keep downloaded files
          private.
        </small>
      </Action>
      {page.map((r) => (
        <section className="tint pile" key={r._id}>
          <b>
            {r.day} · {r.label || r.category} · {usd(r.cents)}
          </b>
          <span>
            {r.supplier}{" "}
            {!rows.some((x) => x.id === r.line) && " · Original entry replaced"}
          </span>
          <div className="pair">
            <button
              className="light"
              onClick={async () => {
                try {
                  show(
                    view?.key === r._id
                      ? null
                      : { key: r._id, blob: await get(r) },
                  );
                } catch (e) {
                  error(e);
                }
              }}
            >
              {view?.key === r._id ? "Hide" : "View"}
            </button>
            <button
              className="light"
              onClick={() =>
                get(r)
                  .then((blob) => download(blob, fileName(r)))
                  .catch(error)
              }
            >
              Download
            </button>
            <button
              className="sub"
              onClick={async () => {
                if (
                  window.confirm(
                    "Delete this private copy? Your expense stays saved.",
                  )
                ) {
                  try {
                    await http.delete(path + "/copy/" + r._id);
                    show(null);
                    choose(0);
                    await load();
                  } catch (e) {
                    error(e);
                  }
                }
              }}
            >
              Remove
            </button>
          </div>
          {view?.key === r._id && (
            <>
              <Copy blob={view.blob} />
              {r.guess && (
                <p>
                  Unverified PDF text · {r.guess.merchant} {r.guess.date}{" "}
                  {r.guess.total} · {r.guess.items.join(", ")}. Review manually.
                  No entries created.
                </p>
              )}
            </>
          )}
        </section>
      ))}
      <div className="pair">
        {batch > 0 && (
          <button className="light" onClick={() => choose(batch - 1)}>
            Previous copies
          </button>
        )}
        {filtered.length > (batch + 1) * 12 && (
          <button className="light" onClick={() => choose(batch + 1)}>
            More copies
          </button>
        )}
      </div>
    </div>
  );
}
export default function Workshop(props) {
  const [tab, set] = useState("");
  if (!enabled("inventory") && !enabled("receipts")) return null;
  return (
    <div className="extra box pile">
      <div className="head">
        <span className="tag">Optional · Grown-ups</span>
        <b>{props.b.name}</b>
      </div>
      <div className="pair">
        {["Inventory", "Receipts"].filter(enabled).map((k) => (
          <button
            key={k}
            className={tab === k ? "act" : "light"}
            aria-expanded={tab === k}
            onClick={() => set(tab === k ? "" : k)}
          >
            {k}
          </button>
        ))}
      </div>
      {tab === "Inventory" && <Stock {...props} />}
      {tab === "Receipts" && <Receipts {...props} />}
    </div>
  );
}
