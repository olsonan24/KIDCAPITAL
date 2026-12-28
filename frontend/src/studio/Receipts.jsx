import { useState, useEffect } from "react";
import { http } from "../lib/api";
import { usd } from "./numbers";
import { zipSync, strToU8 } from "fflate";
function save(data, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const csv = (rows) =>
  strToU8(
    rows
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v ?? "")
                .replace(/^[\s]*[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n"),
  );
export default function Receipts({ book, b }) {
  const [docs, set] = useState([]),
    [filter, query] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [url, view] = useState("");
  const path = "/receipts/" + b.id;
  const costs = book.rows.filter(
    (r) =>
      r.status === "confirmed" && ["cost", "startup", "fee"].includes(r.kind),
  );
  const shown = docs.filter((x) =>
    [x.day, x.supplier, x.category, usd(x.cents), (x.cents / 100).toFixed(2)]
      .join(" ")
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  async function load() {
    set((await http.get(path)).data);
  }
  useEffect(() => {
    load().catch(() => warn("Unable to open receipts. Reload to retry."));
  }, [path]); // eslint-disable-line
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function run(fn) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      const msg = e.response?.data?.detail;
      warn(
        typeof msg === "string"
          ? msg
          : "Check your connection and file. Your expense is unchanged.",
      );
      await load().catch(() => {});
    } finally {
      wait(false);
    }
  }
  async function upload(form) {
    const { ref, supplier, category } = Object.fromEntries(new FormData(form));
    for (const file of [...form.photos.files, ...form.camera.files]) {
      if (file.size > 2500000) {
        warn("Choose a photo or PDF up to 2.5 MB. Your expense is saved.");
        await load();
        return;
      }
      await http.put(path + "/" + crypto.randomUUID(), file, {
        params: { ref },
        headers: {
          "X-KC-Supplier": encodeURIComponent(supplier),
          "X-KC-Category": encodeURIComponent(category),
          "Content-Type": "application/octet-stream",
        },
      });
    }
    await load();
    form.reset();
  }
  const fetchFile = async (x) =>
    new Uint8Array(
      (await http.get(path + "/" + x._id, { responseType: "arraybuffer" }))
        .data,
    );
  const filename = (x) =>
    x.day + "-" + x._id + (x.mime === "application/pdf" ? ".pdf" : ".jpg");
  async function download() {
    const files = {
      "transactions.csv": csv([
        ["ID", "Date", "Kind", "Label", "Cents", "Status"],
        ...book.rows.map((x) => [
          x.id,
          x.day,
          x.kind,
          x.label,
          x.cents,
          x.status,
        ]),
      ]),
      "receipts.csv": csv([
        ["File", "Expense ID", "Category", "Supplier"],
        ...shown.map((x) => [filename(x), x.ref, x.category, x.supplier]),
      ]),
    };
    for (const x of shown) files[filename(x)] = await fetchFile(x);
    save(zipSync(files, { level: 0 }), "private-records.zip");
  }
  return (
    <fieldset className="pile" disabled={busy}>
      <h3>{b.name} · Adult receipts</h3>
      <small>
        Switch businesses above to change records. Save the expense first. Up to
        150 private files per business, 2.5 MB each. Check photos for private
        details.
      </small>
      {costs.length ? (
        <form
          className="pile"
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (!f.photos.files.length && !f.camera.files.length)
              return warn("Choose a receipt first.");
            run(() => upload(f));
          }}
        >
          <label>
            Expense
            <select name="ref" required>
              {costs.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.day} · {x.label || x.kind} · {usd(x.cents)} ·{" "}
                  {x.id.slice(-5)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Supplier
            <input name="supplier" maxLength={70} />
          </label>
          <label>
            Category
            <input name="category" maxLength={70} />
          </label>
          <label>
            Take a photo
            <input
              type="file"
              name="camera"
              capture="environment"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
          <label>
            Photos or PDFs
            <input
              type="file"
              multiple
              name="photos"
              accept="image/jpeg,image/png,image/webp,application/pdf"
            />
          </label>
          <button className="act">Attach receipts</button>
        </form>
      ) : (
        <p>No confirmed expenses yet.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <label>
        Search by date, category, supplier or amount
        <input value={filter} onChange={(e) => query(e.target.value)} />
      </label>
      <button
        className="light"
        disabled={shown.length > 15}
        onClick={() => run(download)}
      >
        Export all transactions + {shown.length} matching files
      </button>
      {shown.length > 15 && (
        <small>Filter to 15 files or fewer per download.</small>
      )}
      {url && (
        <>
          <img alt="Selected receipt" src={url} />
          <button className="sub" onClick={() => view("")}>
            Close photo
          </button>
        </>
      )}
      {shown.map((x) => (
        <article className="memo" key={x._id}>
          <strong>
            {x.day} · {x.category} · {usd(x.cents)}
          </strong>
          <p>
            {x.supplier} · {x.ref.slice(-5)}{" "}
            {!costs.some((c) => c.id === x.ref) && "· Original expense changed"}
          </p>
          {x.hint && (
            <details>
              <summary>PDF text · verify before use</summary>
              <Suggest text={x.hint} />
              <pre>{x.hint}</pre>
            </details>
          )}
          <div className="line">
            {x.mime === "image/jpeg" && (
              <button
                className="light"
                onClick={() =>
                  run(async () =>
                    view(
                      URL.createObjectURL(
                        new Blob([await fetchFile(x)], { type: x.mime }),
                      ),
                    ),
                  )
                }
              >
                View photo
              </button>
            )}
            <button
              className="light"
              onClick={() =>
                run(async () => save(await fetchFile(x), filename(x)))
              }
            >
              Download {x.mime === "application/pdf" ? "PDF" : "image"}
            </button>
            <button
              className="sub"
              onClick={() => {
                if (
                  window.confirm(
                    "Remove this private receipt? The expense will stay.",
                  )
                )
                  run(async () => {
                    await http.delete(path + "/" + x._id);
                    view("");
                    await load();
                  });
              }}
            >
              Remove
            </button>
          </div>
        </article>
      ))}
    </fieldset>
  );
}

function Suggest({ text }) {
  const rows = text
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const date = text.match(
    /\b(?:\d{4}[-/]\d\d?[-/]\d\d?|\d\d?[-/]\d\d?[-/]\d{2,4})\b/,
  )?.[0];
  const priced = rows.filter((x) => /\d+[.,]\d\d\b/.test(x));
  return (
    <div>
      <p>Possible merchant · {rows[0]}</p>
      <p>Date · {date || "Check original"}</p>
      <p>
        Total · {priced.find((x) => /\btotal\b/i.test(x)) || "Check original"}
      </p>
      <p>Possible items</p>
      {priced
        .filter((x) => !/total|tax|change|balance/i.test(x))
        .map((x, i) => (
          <p key={i}>{x}</p>
        ))}
      <small>Suggestions only. Nothing is posted to Money.</small>
    </div>
  );
}
