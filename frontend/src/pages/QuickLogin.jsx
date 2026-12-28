import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import DeviceBook from "../studio/DeviceBook";
import { applyChange } from "../studio/deviceLedger";

// A new in-memory ledger for each demo. Never open the device or family book.
function createDemoStore() {
  let book = applyChange(null, { op: "create", shop: "stand" });
  for (const [kind, cents, units] of [
    ["sale", 1000, 5],
    ["cost", 600, 1],
  ]) {
    applyChange(book, {
      op: "entry",
      kind,
      cents,
      units,
      rev: book.rev,
      created: book.created,
    });
  }
  return async (action) => {
    if (action) book = applyChange(structuredClone(book), action);
    return book;
  };
}

const username = "test";
const password = "1234";

export default function QuickLogin() {
  const [demoStore, start] = useState(null);
  const [error, report] = useState("");
  const navigate = useNavigate();

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (
      fields.get("username").trim() !== username ||
      fields.get("password") !== password
    ) {
      report("Use the demo username and password shown above.");
      return;
    }
    navigate("/login/demo", { replace: true });
    const store = createDemoStore();
    start(() => store);
    window.scrollTo(0, 0);
  }

  if (demoStore) return <DeviceBook demoStore={demoStore} />;
  return (
    <main className="desk gold">
      <div className="mx-auto grid max-w-md gap-6 py-5">
        <Link className="line" to="/">
          <img width="34" src="/logo.svg" alt="" />
          <strong>KidCapital</strong>
        </Link>
        <form className="box" onSubmit={submit} autoComplete="off">
          <img className="w-full rounded-xl" src="/stand-wide.svg" alt="" />
          <h1>Quick login</h1>
          <p>
            Run a demo lemonade stand with pretend money. Leaving or refreshing
            resets the demo.
          </p>
          <p className="memo">
            Use <strong>{username}</strong> with password{" "}
            <strong>{password}</strong>.
          </p>
          <label>
            Username
            <input
              name="username"
              defaultValue={username}
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              defaultValue={password}
              required
            />
          </label>
          {error && (
            <p role="alert" className="memo loss">
              {error}
            </p>
          )}
          <button className="act" type="submit">
            Log in to demo <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </main>
  );
}
