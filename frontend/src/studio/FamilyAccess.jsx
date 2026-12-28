import { useState } from "react";
import { useAuth } from "../lib/auth";
import { http } from "../lib/api";
import { errorText } from "../lib/connection";

export function ConfirmChange({ business }) {
  const [working, setWorking] = useState(false);
  const [feedback, report] = useState("");
  const { logout } = useAuth();

  async function submit(e) {
    e.preventDefault();
    if (working) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    if (
      !business &&
      !window.confirm(
        "Permanently delete this whole family account, all profiles, businesses and online records?",
      )
    )
      return;
    setWorking(true);
    report("");
    try {
      const password = fields.get("password");
      if (business) {
        await http.put("/family/pin/" + business.id, {
          password,
          pin: fields.get("pin"),
        });
        form.reset();
        report("PIN changed. Your child can now sign in with the new PIN.");
      } else {
        await http.post("/family/remove", { password });
        logout();
        window.location.replace("/");
      }
    } catch (error) {
      report(errorText(error));
    } finally {
      setWorking(false);
    }
  }

  return (
    <form className="pile" onSubmit={submit}>
      {business ? (
        <>
          <p>
            Kid login · <strong>{business.kid_username}</strong>
          </p>
          <label>
            New 6 digit PIN
            <input
              required
              type="password"
              name="pin"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="new-password"
            />
          </label>
          <small>
            Changing the PIN signs this child out on their next request.
          </small>
        </>
      ) : (
        <>
          <p>
            This permanently removes every online business, child login,
            cashbook and lesson record in this family. Download any records you
            want to keep first. Your separate device cashbook stays here.
          </p>
          <label className="tick">
            <input type="checkbox" required /> I want to delete the entire
            family account.
          </label>
        </>
      )}
      <label>
        Current adult password
        <input
          required
          type="password"
          name="password"
          autoComplete="current-password"
          maxLength={72}
        />
      </label>
      <button
        className={business ? "light" : "sub text-red-800"}
        disabled={working}
      >
        {working
          ? "Working…"
          : business
            ? "Change PIN"
            : "Delete family account"}
      </button>
      {feedback && <p role="status">{feedback}</p>}
    </form>
  );
}

export function FamilyAccess({ business }) {
  return (
    <>
      {business?.kid_id && (
        <details className="box no-print">
          <summary>Kid login and PIN</summary>
          <ConfirmChange business={business} />
        </details>
      )}
      <details className="box no-print">
        <summary>Family privacy</summary>
        <p>
          These records save online. Use nicknames, keep your password private
          and sign out on shared devices. Your family business is private.
          Customer signup, maps and payments are off.
        </p>
        <details>
          <summary>Delete my family account</summary>
          <ConfirmChange />
        </details>
      </details>
    </>
  );
}
