import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { http } from "../lib/api";
import { errorText } from "../lib/connection";
import { cents } from "../studio/numbers";
import { Step, levels, Password } from "../studio/Guide";
import { enabled } from "../studio/features";
import ideas from "../studio/ideas.json";
import { KidCapitalLogo } from "../components/KidCapitalLogo";

export default function QuickStart() {
  const [query] = useSearchParams(),
    nav = useNavigate();
  const { user, login } = useAuth();
  const [page, move] = useState(1),
    [busy, work] = useState(false),
    [error, warn] = useState("");
  const [kid, name] = useState(""),
    [age, level] = useState("8-11"),
    [idea, choose] = useState(query.get("idea") || "lemonade");
  const initial = ideas.find((i) => i.id === idea);
  const [price, charge] = useState(String(initial?.price || "")),
    [custom, write] = useState(""),
    [shop, title] = useState("");
  const [username, handle] = useState(""),
    [pin, code] = useState(""),
    [email, address] = useState(""),
    [pw, secret] = useState(""),
    [parent, adult] = useState("");
  const item = initial?.name || custom.trim();
  const business = shop.trim() || (kid.trim() ? kid.trim() + "’s " : "") + item;
  function back() {
    warn("");
    if (page === 2) move(1);
    else nav(user ? "/dashboard/parent" : "/");
  }
  async function submit() {
    warn("");
    if (page === 1) {
      if (!kid.trim() || !item || !cents(price) || business.length > 80)
        return warn(
          "Check the nickname, business and price. Enter a price above zero.",
        );
      if (!username)
        handle(
          (kid.toLowerCase().replace(/[^a-z0-9]/g, "") || "kid") +
            Math.floor(1000 + Math.random() * 9000),
        );
      return move(2);
    }
    if (
      !user &&
      (!parent.trim() ||
        Array.from(pw).length < 6 ||
        new TextEncoder().encode(pw).length > 72)
    )
      return warn(
        "Use your name and a password of 6 or more characters, up to 72 bytes.",
      );
    work(true);
    let registered = Boolean(user);
    try {
      if (!user) {
        const { data } = await http.post("/auth/parent/register", {
          name: parent.trim(),
          email: email.trim(),
          password: pw,
          adult: true,
          intent: "start",
        });
        login(data.token, data.user);
        registered = true;
        secret("");
      }
      const { data } = await http.post("/businesses", {
        name: business,
        service_type: item,
        description: item,
        weekly_price: cents(price) / 100,
        kid_name: kid.trim(),
        kid_username: username.trim().toLowerCase(),
        kid_pin: pin,
        kid_age_range: age,
        assistance: age === "4-7" ? "audio" : "pictures",
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        charging: initial?.charging || "product",
        consent: true,
        mark: ["🍪", "🍋", "🎨", "🌱", "🌻", "🧼"].includes(initial?.emoji)
          ? initial.emoji
          : "🌱",
        plan: {
          unit: initial?.unit || "item",
          supplies: initial?.supplies || "",
          intent: "start",
        },
      });
      nav("/dashboard/parent", { replace: true, state: { business: data.id } });
    } catch (e) {
      warn(
        (registered ? "Your adult account is ready. " : "") +
          errorText(
            e,
            "Check your connection and the family dashboard before retrying.",
          ),
      );
    } finally {
      work(false);
    }
  }
  if (user?.role === "kid")
    return <Link to="/dashboard/kid">Open my dashboard</Link>;
  return (
    <main className="desk gold">
      <div className="sheet quickStart">
        <div className="head">
          <Link to="/">
            <KidCapitalLogo size={34} withWordmark />
          </Link>
          <Link
            className="sub"
            to={user ? "/dashboard/parent" : "/login/parent"}
          >
            {user ? "Dashboard" : "Log in"}
          </Link>
        </div>
        <Step
          step={page}
          count={2}
          title={page === 1 ? "What will you sell?" : "Ready to open?"}
          subtitle={
            page === 1
              ? "Choose a starting price. We’ll use it to count sales for you."
              : "An adult sets up the account. Your child signs in separately, and you check each day."
          }
          next={submit}
          back={back}
          busy={busy}
          error={error}
          button={page === 1 ? "Continue" : "Open our business"}
        >
          {page === 1 ? (
            <>
              <div className="pair">
                <label>
                  Child’s nickname
                  <input
                    value={kid}
                    maxLength={30}
                    required
                    autoComplete="off"
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <label>
                  Learning level
                  <select value={age} onChange={(e) => level(e.target.value)}>
                    {Object.entries(levels)
                      .slice(0, 4)
                      .map(([k, v]) => (
                        <option value={k} key={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
              <label>
                Business idea
                <select
                  aria-label="Business idea"
                  value={idea}
                  onChange={(e) => {
                    choose(e.target.value);
                    charge(
                      String(
                        ideas.find((i) => i.id === e.target.value)?.price || "",
                      ),
                    );
                    title("");
                  }}
                >
                  {ideas.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.emoji} {i.name}
                    </option>
                  ))}
                  <option value="custom">My own idea</option>
                </select>
              </label>
              {!initial && (
                <label>
                  What do you sell?
                  <input
                    maxLength={45}
                    required
                    value={custom}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
              )}
              <label>
                Price per {initial?.unit || "item"} ($)
                <input
                  value={price}
                  required
                  inputMode="decimal"
                  onChange={(e) => charge(e.target.value)}
                />
              </label>
              <div className="tint">
                <b>
                  {initial?.emoji || "🌱"} {business}
                </b>
                <details>
                  <summary>Change business name</summary>
                  <label>
                    Business name
                    <input
                      value={shop}
                      maxLength={80}
                      placeholder={business}
                      onChange={(e) => title(e.target.value)}
                    />
                  </label>
                </details>
              </div>
            </>
          ) : (
            <>
              <b>
                {initial?.emoji || "🌱"} {business} · ${price} per{" "}
                {initial?.unit || "item"}
              </b>
              {!user && (
                <>
                  <label>
                    Adult nickname
                    <input
                      value={parent}
                      autoComplete="nickname"
                      required
                      maxLength={40}
                      onChange={(e) => adult(e.target.value)}
                    />
                  </label>
                  <label>
                    Adult email
                    <input
                      value={email}
                      type="email"
                      autoComplete="username"
                      required
                      onChange={(e) => address(e.target.value)}
                    />
                  </label>
                  <Password
                    creating
                    value={pw}
                    onChange={(e) => secret(e.target.value)}
                  />
                </>
              )}
              <div className="tint pile">
                <b>Keep these for {kid}’s login</b>
                <div className="pair">
                  <label>
                    Kid username
                    <input
                      value={username}
                      required
                      minLength={3}
                      maxLength={45}
                      pattern="[A-Za-z0-9_\-]{3,45}"
                      autoComplete="off"
                      onChange={(e) => handle(e.target.value)}
                    />
                  </label>
                  <label>
                    6 digit PIN
                    <input
                      type="password"
                      required
                      maxLength={6}
                      value={pin}
                      pattern="[0-9]{6}"
                      inputMode="numeric"
                      autoComplete="new-password"
                      onChange={(e) => code(e.target.value)}
                    />
                  </label>
                </div>
              </div>
              <label className="tick">
                <input required type="checkbox" data-testid="adult-consent" />{" "}
                I’m an adult. I approve this business and agree to store our
                profiles, progress and money records online until I delete our
                account.
              </label>
            </>
          )}
        </Step>
        {page === 1 && (
          <div className="pile">
            <Link
              className="light"
              to={
                "?guided=1" +
                (query.get("idea")
                  ? "&idea=" + encodeURIComponent(query.get("idea"))
                  : "")
              }
            >
              More children, just me or a detailed plan
            </Link>
            <Link className="sub" to="/practice?tab=Learn">
              Learn about money without a business
            </Link>
            {enabled("personal") && (
              <Link
                className="sub"
                to={user ? "/dashboard/money" : "/register/personal"}
              >
                Track chores and personal money
              </Link>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
