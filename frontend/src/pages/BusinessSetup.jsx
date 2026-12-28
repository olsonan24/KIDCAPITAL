import QuickStart from "./QuickStart";
import { enabled } from "@/studio/features";
import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { Award, HomeIcon } from "lucide-react";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import { Button } from "@/components/ui/button";
import { http } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import "../studio/desk.css";
import { levels, assistance, Step, Password } from "../studio/Guide";
import { errorText } from "../lib/connection";
import ideas from "../studio/ideas.json";
import { cents, usd } from "../studio/numbers";
export function Mark({ value, update, extra = false }) {
  return (
    <div className="pair">
      <label>
        Picture
        <select
          value={value.mark}
          onChange={(e) => update({ ...value, mark: e.target.value })}
        >
          {["🍋", "🌱", "🍪", "🧼", ...(extra ? ["🌻", "🎨"] : [])].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Color
        <select
          value={value.color}
          onChange={(e) => update({ ...value, color: e.target.value })}
        >
          {["sky", "gold", "lime"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
const initialChild = () => ({
  kid_age_range: "8-11",
  assistance: "pictures",
  avatar: "",
  kid_username: "",
  kid_pin: "",
  kid_name: "",
});
function business(id) {
  const x = ideas.find((i) => i.id === id);
  return {
    idea: x?.id || "custom",
    name: x?.name || "",
    service_type: x?.name || "",
    price: x ? String(x.price) : "",
    unit: x?.unit || "",
    supplies: x?.supplies || "",
    charging: x?.charging || "product",
    mark: ["🍪", "🍋", "🎨", "🌱", "🌻", "🧼"].includes(x?.emoji)
      ? x.emoji
      : "🍋",
    color: "sky",
    logo: "circle",
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };
}
export default function BusinessSetup(props) {
  const [query] = useSearchParams();
  return query.get("guided") === "1" ? (
    <GuidedSetup {...props} />
  ) : (
    <QuickStart />
  );
}
function GuidedSetup({ registering = false }) {
  const { user, login } = useAuth(),
    nav = useNavigate();
  const [params] = useSearchParams();
  const [family, mode] = useState("family"),
    [num, count] = useState("1"),
    [kids, profiles] = useState([initialChild()]),
    [intent, purpose] = useState(params.has("idea") ? "ideas" : "start");
  const [account, change] = useState({ name: "", email: "", password: "" });
  const [index, position] = useState(0),
    [page, set] = useState(0),
    [planning, plan] = useState(false);
  const [f, update] = useState(() => business(params.get("idea"))),
    [created, done] = useState(null),
    [working, busy] = useState(false),
    [error, warn] = useState("");
  const solo = family === "solo",
    newAccount = registering && !user;
  const pages = [
    "who",
    ...(!solo
      ? [
          "count",
          ...kids.flatMap((_, i) =>
            [
              "kid_name",
              "kid_age_range",
              "avatar",
              "assistance",
              "kid_username",
              "kid_pin",
            ].map((key) => [key, i]),
          ),
        ]
      : []),
    "intent",
    ...(newAccount ? ["name", "email", "password"] : []),
  ];
  // Completed siblings already have accounts. Back can only edit remaining profiles.
  if (index > 0)
    pages.splice(
      0,
      pages.findIndex((v) => v[0] === "kid_name" && v[1] === index),
    );
  const fields = [
    "idea",
    "title",
    "unit",
    "price",
    "quantity",
    "supplies",
    "estimate",
    "minutes",
    "goal",
    "style",
    "review",
  ];
  const current = planning ? fields[page] : pages[page];
  const [key, i] = Array.isArray(current) ? current : [current, index];
  const kid = kids[i] || initialChild();
  const editKid = (k, v) =>
    profiles(kids.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  const attr = (k) => ({
    value: f[k] ?? "",
    onChange: (e) => update({ ...f, [k]: e.target.value }),
  });
  const select = (options, value, choose) => (
    <div className="pile">
      {Object.entries(options).map(([k, v]) => (
        <button
          key={k}
          className="light"
          type="button"
          aria-pressed={value === k}
          onClick={() => {
            warn("");
            choose(k);
          }}
        >
          {v}
        </button>
      ))}
    </div>
  );
  const creds = (k, label, type = "text") => (
    <label>
      {label}
      <input
        name={k}
        autoComplete={type === "email" ? "username" : "nickname"}
        type={type}
        data-testid={"parent-reg-" + k}
        value={account[k]}
        onChange={(e) => change({ ...account, [k]: e.target.value })}
        maxLength={k === "name" ? 80 : 254}
        required
      />
    </label>
  );
  const info = {
    who: [
      "Who will be using KidCapital?",
      select(
        {
          family: "My family",
          solo: "Just me",
          kid: "I already have a kid login",
        },
        family,
        (k) => (k === "kid" ? nav("/login/kid") : mode(k)),
      ),
      "A grown-up sets up the account. Each child gets a separate login.",
    ],
    count: [
      "How many children will be using KidCapital?",
      <label>
        Number of children
        <input
          type="number"
          value={num}
          required
          min="1"
          max="30"
          onChange={(e) => count(e.target.value)}
        />
      </label>,
    ],
    kid_name: [
      "What is child " + (i + 1) + "’s nickname?",
      <label>
        Nickname
        <input
          required
          maxLength={30}
          value={kid.kid_name}
          onChange={(e) => editKid(key, e.target.value)}
        />
      </label>,
      "Use a nickname only. No full names needed.",
    ],
    kid_age_range: [
      "Which learning level fits " + kid.kid_name + "?",
      select(
        Object.fromEntries(Object.entries(levels).slice(0, 4)),
        kid[key],
        (v) => editKid(key, v),
      ),
      "You can change difficulty later in Manage.",
    ],
    avatar: [
      "Pick a picture for " + kid.kid_name,
      <div className="line">
        {["🐻", "🐯", "🐰", "🐸", "🦊"].map((x) => (
          <button
            type="button"
            className="light pic"
            key={x}
            aria-pressed={x === kid.avatar}
            onClick={() => editKid(key, x)}
          >
            {x}
          </button>
        ))}
      </div>,
    ],
    assistance: [
      "How would " + kid.kid_name + " like help?",
      select(assistance, kid[key], (v) => editKid(key, v)),
    ],
    kid_username: [
      "Choose a login for " + kid.kid_name,
      <label>
        Kid username
        <input
          required
          pattern={"[a-zA-Z0-9_\\-]{3,45}"}
          maxLength={45}
          autoComplete="off"
          autoCapitalize="none"
          value={kid.kid_username}
          onChange={(e) => editKid(key, e.target.value)}
        />
      </label>,
      "Use 3–45 letters, numbers, dashes or underscores.",
    ],
    kid_pin: [
      "Choose a PIN for " + kid.kid_name,
      <label>
        6 digit PIN
        <input
          type="password"
          required
          pattern="[0-9]{6}"
          maxLength={6}
          inputMode="numeric"
          autoComplete="new-password"
          value={kid.kid_pin}
          onChange={(e) => editKid(key, e.target.value)}
        />
      </label>,
      "This PIN opens only this child’s business. The adult signs in with a separate password.",
    ],
    intent: [
      "What would you like to accomplish?",
      select(
        {
          start: "Start a new business",
          track: "Track an existing business",
          learn: "Learn about money",
          ideas: "Find a business idea",
        },
        intent,
        (k) => (k === "learn" ? nav("/practice?tab=Learn") : purpose(k)),
      ),
    ],
    name: ["What should we call you?", creds("name", "Adult nickname")],
    email: [
      "Where will you sign in?",
      creds("email", "Adult email", "email"),
      "Use your own email. Your children only need a username and PIN.",
    ],
    password: [
      "Choose your adult password",
      <>
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={account.email}
          hidden
          readOnly
        />
        <Password
          creating
          value={account.password}
          onChange={(e) => change({ ...account, password: e.target.value })}
        />
        <label className="tick">
          <input type="checkbox" required data-testid="adult-consent" />
          I’m an adult and agree to store family profiles, learning progress and
          money records online until I delete this account.
        </label>
      </>,
      "Keep it separate from your child’s PIN.",
    ],
    idea: [
      "What would you like to sell?",
      <>
        <label>
          Business idea
          <select
            value={f.idea}
            onChange={(e) => update(business(e.target.value))}
          >
            <option value="custom">Custom business</option>
            {ideas.map((x) => (
              <option key={x.id} value={x.id}>
                {x.emoji} {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Product or service
          <input required maxLength={50} {...attr("service_type")} />
        </label>
        <label>
          How do you charge?
          <select {...attr("charging")}>
            <option value="product">Per product</option>
            <option value="job">Per job</option>
            <option value="weekly">Recurring weekly service</option>
          </select>
        </label>
      </>,
    ],
    title: [
      "What will you call your business?",
      <label>
        Business name
        <input required maxLength={80} {...attr("name")} />
      </label>,
    ],
    unit: [
      "What is one unit?",
      <label>
        One unit
        <input
          required
          placeholder="cup of lemonade"
          maxLength={40}
          {...attr("unit")}
        />
      </label>,
      "Try cup, car wash or week of service.",
    ],
    price: [
      "How much will you charge?",
      <label>
        Price for one {f.unit} ($)
        <input required inputMode="decimal" {...attr("price")} />
      </label>,
      "We’ll use this price when you record a day.",
    ],
    quantity: [
      "How many do you want to sell?",
      <label>
        Sales target
        <input type="number" min="1" max="100000" {...attr("quantity")} />
      </label>,
    ],
    supplies: [
      "What supplies will you need?",
      <label>
        Supplies
        <input
          maxLength={200}
          placeholder="Lemons, sugar, cups"
          {...attr("supplies")}
        />
      </label>,
    ],
    estimate: [
      "How much might supplies cost?",
      <label>
        Estimated startup expenses ($)
        <input inputMode="decimal" {...attr("estimate")} />
      </label>,
      "Just a plan. Record a purchase only when you pay for it.",
    ],
    minutes: [
      "How long will one take?",
      <label>
        Minutes per unit
        <input type="number" min="1" max="100000" {...attr("minutes")} />
      </label>,
    ],
    goal: [
      "What is your savings goal?",
      <label>
        Savings goal ($)
        <input inputMode="decimal" {...attr("goal")} />
      </label>,
    ],
    style: [
      "Design your logo",
      <>
        <span className={"bizLogo " + f.logo + " " + f.color}>{f.mark}</span>
        <Mark value={f} update={update} extra />
        <label>
          Logo shape
          <select {...attr("logo")}>
            <option value="circle">Circle</option>
            <option value="square">Square</option>
            <option value="plain">Just my mark</option>
          </select>
        </label>
      </>,
    ],
    review: [
      "Ready to open?",
      <>
        <p className="memo">
          {f.mark} {f.name} · {usd(cents(f.price) || 0)} per {f.unit}{" "}
          {f.estimate && " · Estimated expenses " + usd(cents(f.estimate) || 0)}
        </p>
        <label>
          Business time zone
          <select {...attr("zone")}>
            {[
              ...new Set([
                f.zone,
                "UTC",
                ...(Intl.supportedValuesOf?.("timeZone") || []),
              ]),
            ].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <label className="tick">
          <input type="checkbox" required />
          I’m a grown-up and approve this business.
        </label>
      </>,
    ],
  };
  const move = (n) => {
    warn("");
    set(n);
  };
  function back() {
    if (page > 0) return move(page - 1);
    if (planning) {
      plan(false);
      move(pages.length - 1);
      return;
    }
    if (index > 0) {
      plan(true);
      move(0);
      return;
    }
    nav(user ? "/dashboard/parent" : "/");
  }
  async function next() {
    warn("");
    if (key === "count")
      profiles(
        Array.from(
          { length: Number(num) },
          (_, j) => kids[j] || initialChild(),
        ),
      );
    if (["kid_name", "kid_username"].includes(key) && !kid[key].trim())
      return warn("Enter a nickname or username.");
    if (
      key === "kid_username" &&
      kids.some(
        (c, j) =>
          j !== i &&
          kid.kid_username.toLowerCase() === c.kid_username.toLowerCase(),
      )
    )
      return warn("Each child needs a different login.");
    if (key === "price" && !cents(f.price))
      return warn("Enter a positive price, like 2.50.");
    if (["goal", "estimate"].includes(key) && f[key] && cents(f[key]) === null)
      return warn("Use dollars and up to two decimal places.");
    if (
      ["name", "title", "unit", "idea"].includes(key) &&
      !(
        key === "name"
          ? account.name
          : key === "title"
            ? f.name
            : key === "idea"
              ? f.service_type
              : f.unit
      ).trim()
    )
      return warn("Enter a name or description.");
    if (page + 1 < (planning ? fields : pages).length) return move(page + 1);
    busy(true);
    try {
      if (!planning) {
        if (newAccount) {
          if (
            Array.from(account.password).length < 6 ||
            new TextEncoder().encode(account.password).length > 72
          )
            return warn("Check the password length.");
          const { data } = await http.post("/auth/parent/register", {
            ...account,
            email: account.email.trim(),
            adult: true,
            intent,
          });
          login(data.token, data.user);
          change({ ...account, password: "" });
        }
        plan(true);
        move(0);
        return;
      }
      const { data } = await http.post("/businesses", {
        ...(solo ? {} : kid),
        solo,
        consent: true,
        zone: f.zone,
        name: f.name.trim(),
        description: f.service_type.trim(),
        service_type: f.service_type.trim(),
        charging: f.charging,
        weekly_price: cents(f.price) / 100,
        mark: f.mark,
        color: f.color,
        plan: {
          unit: f.unit.trim(),
          quantity: Number(f.quantity) || null,
          minutes: Number(f.minutes) || null,
          supplies: f.supplies || "",
          estimate: f.estimate ? cents(f.estimate) : null,
          goal: cents(f.goal) || 0,
          logo: f.logo,
          intent,
        },
      });
      if (!solo) editKid("kid_pin", "");
      done({ ...data, kid_name: data.kid_name || user.name });
      window.scrollTo(0, 0);
    } catch (e) {
      if (!planning && newAccount && [400, 422].includes(e.response?.status))
        set(pages.indexOf("email"));
      if (planning && !solo && [400, 409].includes(e.response?.status)) {
        plan(false);
        set(pages.findIndex((v) => v[0] === "kid_username" && v[1] === index));
      }
      warn(errorText(e, "Check these details and try again."));
    } finally {
      busy(false);
    }
  }
  const more = !solo && index + 1 < kids.length;
  const skip = [
    "quantity",
    "supplies",
    "estimate",
    "minutes",
    "goal",
    "avatar",
  ].includes(key);
  if (registering && user?.role === "kid")
    return <Link to="/dashboard/kid">Open my business</Link>;
  return (
    <main className={"desk " + f.color}>
      <div className="sheet setupSheet">
        <div className="head no-print">
          <Link to="/">
            <KidCapitalLogo size={36} withWordmark />
          </Link>
          {user ? (
            <Link className="sub" to="/dashboard/parent">
              My businesses
            </Link>
          ) : (
            <Link className="sub" to="/login/parent">
              Log In
            </Link>
          )}
        </div>
        {enabled("personal") && newAccount && !planning && (
          <Link className="sub" to="/register/personal">
            Just track personal money
          </Link>
        )}
        {created ? (
          <CertificateStep
            biz={created}
            another={
              more
                ? () => {
                    position(index + 1);
                    done(null);
                    update(business());
                    move(0);
                  }
                : null
            }
          />
        ) : (
          <>
            {!solo && planning && (
              <strong>
                {kid.avatar} {kid.kid_name} · Business {index + 1} of{" "}
                {kids.length}
              </strong>
            )}
            <Step
              {...{ busy: working, error, back, next }}
              audio={planning && kid.assistance === "audio"}
              step={page + 1}
              count={(planning ? fields : pages).length}
              title={info[key][0]}
              subtitle={info[key][2]}
              button={
                key === "review"
                  ? "Open my business"
                  : key === "password"
                    ? "Create account"
                    : "Continue"
              }
              skip={
                skip
                  ? () => {
                      if (key === "avatar") editKid(key, "");
                      else update({ ...f, [key]: "" });
                      move(page + 1);
                    }
                  : null
              }
            >
              {info[key][1]}
            </Step>
            {key === "who" && (
              <Link className="sub" to="/cashbook">
                Use a device-only cashbook instead
              </Link>
            )}
          </>
        )}
      </div>
    </main>
  );
}
function CertificateStep({ biz, another }) {
  const nav = useNavigate();
  const date = new Date(biz.certificate_issued_at || biz.created_at);
  const pretty = date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const print = () => window.print();
  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="pop mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-yellow-400 shadow-[6px_6px_0_0_rgba(15,23,42,0.15)]">
          <Award className="h-10 w-10 text-slate-900" strokeWidth={2.5} />
        </div>
        <h2 className="mt-4 font-play text-4xl font-black tracking-tight text-slate-900">
          Congratulations!
        </h2>
        <p className="mt-2 text-slate-600">
          <strong>{biz.kid_name}</strong> just became a founder. Print this and
          hang it proudly.
        </p>
      </div>
      <Certificate biz={biz} pretty={pretty} />
      <div className="no-print flex flex-col gap-2 sm:flex-row">
        <Button
          onClick={print}
          className="h-12 flex-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          data-testid="cert-print"
        >
          Print / Save PDF
        </Button>
        {another ? (
          <Button className="h-12 flex-1" onClick={another}>
            Next child →
          </Button>
        ) : (
          <Button
            variant="outline"
            onClick={() =>
              nav("/dashboard/parent", {
                replace: true,
                state: { business: biz.id },
              })
            }
            className="h-12 flex-1 rounded-lg"
            data-testid="cert-to-dashboard"
          >
            <HomeIcon className="mr-2 h-4 w-4" /> Go to dashboard
          </Button>
        )}
      </div>
      <style>{`@media print { body { background:white; } .no-print { display:none !important; } }`}</style>
    </div>
  );
}

export function Certificate({ biz, pretty }) {
  return (
    <div
      className="kc-certificate relative mx-auto rounded-3xl border-[6px] border-double border-amber-700 bg-gradient-to-br from-amber-50 via-white to-amber-50 p-8 shadow-xl print:border-amber-700 print:shadow-none"
      data-testid="certificate"
    >
      {/* Corners */}
      <div className="pointer-events-none absolute left-2 top-2 h-16 w-16 border-l-4 border-t-4 border-amber-600" />
      <div className="pointer-events-none absolute right-2 top-2 h-16 w-16 border-r-4 border-t-4 border-amber-600" />
      <div className="pointer-events-none absolute bottom-2 left-2 h-16 w-16 border-b-4 border-l-4 border-amber-600" />
      <div className="pointer-events-none absolute bottom-2 right-2 h-16 w-16 border-b-4 border-r-4 border-amber-600" />

      <div className="flex h-full flex-col items-center justify-between text-center">
        <div className="flex flex-col items-center">
          <KidCapitalLogo size={56} />
          <div className="mt-2 font-play text-xs font-bold uppercase tracking-[0.4em] text-amber-700">
            KidCapital Academy
          </div>
        </div>

        <div>
          <div className="font-play text-xs font-bold uppercase tracking-[0.3em] text-slate-500">
            This certifies that
          </div>
          <div className="mt-2 font-play text-4xl font-black tracking-tight text-slate-900 md:text-5xl">
            {biz.kid_name}
          </div>
          <div className="mt-3 max-w-md text-sm text-slate-600">
            is the founder of
          </div>
          <div className="mt-1 font-play text-2xl font-bold italic text-sky-600 md:text-3xl">
            {biz.name}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            a {biz.service_type.toLowerCase()} enterprise
          </div>
        </div>

        <div className="cert-foot flex w-full items-end justify-between">
          <div className="text-left">
            <div className="h-[1px] w-28 bg-amber-600" />
            <div className="mt-1 font-play text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Date issued
            </div>
            <div className="font-play text-sm font-bold text-slate-700">
              {pretty}
            </div>
          </div>
          <div className="flex items-center justify-center">
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-4 border-amber-600 bg-amber-100">
              <div className="font-play text-[10px] font-black uppercase leading-tight text-amber-700 text-center">
                KidCapital
                <br />
                OFFICIAL
                <br />
                SEAL
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="h-[1px] w-28 bg-amber-600 ml-auto" />
            <div className="mt-1 font-play text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Signed
            </div>
            <div className="font-play text-sm italic text-slate-700">
              KidCapital HQ
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
