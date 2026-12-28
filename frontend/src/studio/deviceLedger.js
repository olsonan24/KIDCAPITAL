import { balance } from "./finance";
import { study } from "./education";
// One adult-managed ledger per browser origin. Never includes account details.
import { cases } from "./lessons";

export const shops = {
  stand: [
    "🍋",
    "My stand",
    "Count the items you sold, then add up what you got paid.",
  ],
  job: ["🧹", "My jobs", "A job is done. Did the customer pay you yet?"],
  weekly: [
    "📅",
    "My weekly service",
    "Count a weekly payment once, even if you did several jobs.",
  ],
};

export function dayHere(now = new Date()) {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function check(ok, message = "Check the amount and date.") {
  if (!ok) throw new Error(message);
}

function blank() {
  return {
    paid: 0,
    cost: 0,
    fees: 0,
    units: 0,
    refund: 0,
    kept: 0,
    owed: 0,
    saved: 0,
  };
}

function include(s, r) {
  if (r.status !== "confirmed") return;
  const amount = r.cents;
  if (r.kind === "sale") {
    s.paid += amount;
    s.units += r.units;
  }
  if (r.kind === "refund") s.refund += amount;
  if (r.kind === "owed") s.owed += amount;
  if (r.kind === "allocation") s.saved += r.parts[0];
  if (r.kind === "save") s.saved += amount;
  if (r.kind === "fee") s.fees += amount;
  if (["cost", "startup", "fee"].includes(r.kind)) s.cost += amount;
  s.kept = s.paid - s.refund - s.cost;
}

export function receiptBook(state, today = dayHere()) {
  const daily = {},
    monthly = {},
    total = blank();
  for (const d of state.closed) daily[d] = blank();
  for (const r of state.rows) {
    include((daily[r.day] ||= blank()), r);
    include((monthly[r.day.slice(0, 7)] ||= blank()), r);
    include(total, r);
  }
  const linked = new Set(
    state.rows.filter((r) => r.status !== "void").map((r) => r.ref),
  );
  const rows = state.rows.map((r) => ({
    ...r,
    editable:
      r.status === "confirmed" &&
      ["sale", "cost"].includes(r.kind) &&
      !r.ref &&
      !linked.has(r.id) &&
      r.cents % r.units === 0 &&
      (r.kind === "sale" || r.units === 1),
  }));
  return { ...state, rows, total, daily, monthly, today, tier: 0, tools: [] };
}

function reopen(book, day) {
  book.closed = book.closed.filter((x) => x !== day);
  book.months = book.months.filter((x) => x !== day.slice(0, 7));
  if (book.pair.includes(day)) book.pair = [];
  for (const t of book.trials)
    if (t.day === day || t.end === day) t.stale = true;
}

// Called on an isolated copy read inside a single IndexedDB transaction.
export function applyChange(book, a, today = dayHere()) {
  if (a.op === "create") {
    check(
      !book && Object.hasOwn(shops, a.shop),
      "There is already a book here. Reload to open it.",
    );
    return {
      shop: a.shop,
      created: Date.now(),
      rev: 1,
      rows: [],
      closed: [],
      months: [],
      skills: [],
      trials: [],
      pair: [],
      goal: 0,
    };
  }
  check(
    book && a.rev === book.rev && a.created === book.created,
    "This book changed in another tab. Reload before saving.",
  );
  const { op, day = today, kind, ref, cents, units = 1, choice } = a;
  const date = new Date(day);
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === day &&
      day <= today,
  );
  const row = book.rows.find((r) => r.id === ref);
  const id = String(book.rev + 1);
  const linked = book.rows.filter((r) => r.ref === ref && r.status !== "void");
  const valid = Number.isSafeInteger(cents) && cents >= 0 && cents <= 100000000;
  if (op === "clear") return null;
  if (op === "lesson") {
    book.learning = study(book.learning, a, today);
  } else if (op === "basis") {
    check(
      row?.kind === "sale" &&
        row.status === "confirmed" &&
        row.price &&
        valid &&
        a.revision === book.rev,
    );
    (book.history ||= []).push({
      op,
      ref,
      before: row.unit_cost,
      unit_cost: cents,
      rev: book.rev + 1,
    });
    row.unit_cost = cents;
  } else if (op === "badge") {
    const [price, cost, fixed, count] = a.values || [];
    check(
      choice === "report"
        ? book.closed.length || book.rows.some((r) => r.status === "confirmed")
        : choice === "calculator" &&
            price > cost &&
            fixed > 0 &&
            count === Math.ceil(fixed / (price - cost)),
    );
    book.badges = { ...book.badges, [choice]: today };
  } else if (op === "allocate") {
    check(
      a.revision === book.rev &&
        a.values.length === 5 &&
        a.values.every(
          (n) => Number.isSafeInteger(n) && n >= 0 && n <= 100000000,
        ),
    );
    const amount = a.values.reduce((s, n) => s + n, 0);
    check(
      amount > 0 && amount <= balance(book.rows),
      "Check available profit first.",
    );
    book.rows.push({
      id,
      day: today,
      kind: "allocation",
      parts: a.values,
      cents: amount,
      units: 1,
      source: "manual",
      status: "confirmed",
      ref: "",
    });
  } else if (op === "record") {
    check(a.revision === book.rev, "Reopen the day to see the latest changes.");
    check(
      a.lines.length <= 80 &&
        a.lines.every(
          (x) =>
            ["sale", "cost"].includes(x.kind) &&
            x.label.trim() &&
            x.label.length <= 80 &&
            Number.isSafeInteger(x.price) &&
            x.price > 0 &&
            Number.isInteger(x.units) &&
            x.units > 0 &&
            x.units <= 100000 &&
            (x.kind === "sale" || x.units === 1),
        ),
    );
    check(a.lines.reduce((sum, x) => sum + x.price * x.units, 0) <= 100000000);
    const shown = receiptBook(book, today).rows.filter((r) => r.day === day);
    const cost =
      shown.some(
        (r) =>
          !r.editable &&
          r.status === "confirmed" &&
          ["fee", "startup", "cost"].includes(r.kind),
      ) || a.lines.some((x) => x.kind === "cost");
    check(a.zero === !cost);
    const replace = new Set(shown.filter((r) => r.editable).map((r) => r.id));
    for (const r of book.rows)
      if (replace.has(r.id)) {
        r.status = "void";
        r.replaced_by = id;
      }
    a.lines.forEach((x, i) =>
      book.rows.push({
        ...x,
        id: id + ":" + i,
        day,
        cents: x.price * x.units,
        status: "confirmed",
        source: "manual",
        ref: "",
        batch: id,
      }),
    );
    (book.history ||= []).push({
      op,
      day,
      rev: book.rev + 1,
      replaced: [...replace],
      zero: a.zero,
      at: new Date().toISOString(),
    });
    reopen(book, day);
    book.closed.push(day);
    book.closed.sort();
  } else if (op === "tour") {
    check(["skipped", "complete"].includes(choice));
    book.tour = choice;
  } else if (op === "type") {
    check(Object.hasOwn(shops, a.shop));
    book.shop = a.shop;
  } else if (op === "entry") {
    check(
      valid &&
        cents > 0 &&
        Number.isInteger(units) &&
        units > 0 &&
        units <= 100000,
    );
    check(
      [
        "sale",
        "cost",
        "startup",
        "fee",
        "tax",
        "funding",
        "save",
        "owed",
        "refund",
      ].includes(kind),
    );
    if (kind === "save")
      check(cents <= balance(book.rows, true), "Check available cash first.");
    if (kind === "refund") {
      check(
        row?.kind === "sale" && row.status === "confirmed" && day >= row.day,
        "Choose a payment from that day or earlier.",
      );
      check(
        linked.reduce((sum, x) => sum + x.cents, cents) <= row.cents,
        "Refunds cannot add up to more than the sale.",
      );
    } else if (ref) {
      check(
        row?.kind === "owed" &&
          row.status === "confirmed" &&
          kind === "sale" &&
          row.cents === cents &&
          day >= row.day,
        "Match the full amount owed and check the date.",
      );
      row.status = "settled";
      if (row.kind !== "allocation") reopen(book, row.day);
    }
    book.rows.push({
      id,
      day,
      kind,
      cents,
      units,
      ref: ref || "",
      source: "manual",
      status: "confirmed",
    });
    reopen(book, day);
  } else if (op === "void") {
    check(
      row?.status === "confirmed" && !linked.length,
      "Remove the linked payment or refunds first.",
    );
    row.status = "void";
    const debt = book.rows.find((r) => r.id === row.ref && r.kind === "owed");
    if (debt) {
      debt.status = "confirmed";
      reopen(book, debt.day);
    }
    if (row.kind !== "allocation") reopen(book, row.day);
  } else if (op === "day") {
    const { daily } = receiptBook(book, today);
    check(
      choice === (daily[day]?.cost ? "checked" : "zero"),
      "Check your costs first.",
    );
    if (a.comparable) {
      check(
        ref < day &&
          book.closed.includes(ref) &&
          daily[ref].paid &&
          daily[day]?.paid,
        "Check both days first.",
      );
      book.pair = [ref, day];
    }
    if (!book.closed.includes(day)) book.closed.push(day);
    book.closed.sort();
  } else if (op === "month") {
    const month = day.slice(0, 7);
    const rows = book.rows.filter((r) => r.day.startsWith(month));
    check(
      month < today.slice(0, 7) &&
        rows.length &&
        rows.every((r) => book.closed.includes(r.day)),
      "Close each day in that month first.",
    );
    if (!book.months.includes(month)) book.months.push(month);
  } else if (op === "goal") {
    check(valid);
    book.goal = cents;
  } else if (op === "skill") {
    check(cases.some((c) => c.id === choice));
    if (!book.skills.includes(choice)) book.skills.push(choice);
  } else if (op === "plan") {
    check(
      valid &&
        book.closed.includes(day) &&
        [
          "Compare supplies",
          "Test a price",
          "Track time",
          "Check demand",
        ].includes(choice),
    );
    check(
      !book.trials.some((t) => !t.stale && !t.result),
      "Check your last prediction first.",
    );
    book.trials.push({
      id,
      day,
      move: choice,
      before: receiptBook(book, today).daily[day],
      target: cents,
    });
  } else if (op === "result") {
    const test = book.trials.find((t) => t.id === ref);
    check(
      test &&
        !test.stale &&
        !test.result &&
        book.closed.includes(day) &&
        test.day < day &&
        ["Keep", "Change", "Drop"].includes(choice),
      "Choose a later checked day.",
    );
    Object.assign(test, {
      end: day,
      result: receiptBook(book, today).daily[day],
      decision: choice,
      comparable: !!a.comparable,
    });
  } else throw new Error("This action requires a family account.");
  book.rev++;
  return book;
}

const storageError =
  "This browser couldn’t save your book. Check storage space or use the practice shop.";
export function transact(action) {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error(storageError));
    const request = indexedDB.open("kidcapital-device", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("books");
    request.onerror = request.onblocked = fail;
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("books", action ? "readwrite" : "readonly");
      const store = tx.objectStore("books");
      const get = store.get("current");
      let value;
      get.onsuccess = () => {
        try {
          value = get.result || null;
          if (action) {
            value = applyChange(value, action);
            if (value) store.put(value, "current");
            else store.delete("current");
          }
        } catch (e) {
          tx.abort();
          reject(e);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(value);
      };
      tx.onabort = () => {
        db.close();
        fail();
      };
    };
  });
}

// All text columns come from fixed choices and dates validated on entry.
export function cashCsv(book) {
  return [
    "Date,Type,Amount (USD),Items,Status,Day checked",
    ...book.rows.map((r) =>
      [
        r.day,
        r.kind,
        (r.cents / 100).toFixed(2),
        r.kind === "sale" ? r.units : "",
        r.status,
        book.closed.includes(r.day) ? "Yes" : "No",
      ].join(","),
    ),
  ].join("\r\n");
}
