import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Award, HomeIcon } from "lucide-react";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import { Button } from "@/components/ui/button";
import { http } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import "../studio/desk.css";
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
export default function BusinessSetup() {
  const { user } = useAuth();
  const [step, set] = useState(1),
    [error, warn] = useState(""),
    [working, busy] = useState(false),
    [created, done] = useState(null);
  const [f, update] = useState({
    mark: "🍋",
    color: "sky",
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    charging: "product",
    solo: false,
    consent: false,
    kid_age_range: "8-15",
    name: "Sunny Stand",
    weekly_price: 2,
    service_type: "Lemonade",
  });
  const attr = (k) => ({
    value: f[k] ?? "",
    onChange: (e) => update({ ...f, [k]: e.target.value }),
  });
  async function go(e) {
    e.preventDefault();
    warn("");
    if (
      step === 1 &&
      !f.solo &&
      (!f.kid_name?.trim() || (f.kid_username?.trim() || "").length < 3)
    )
      return warn("Use a nickname and a login name with at least 3 letters.");
    if (step === 2 && !f.service_type.trim())
      return warn("Tell us what you sell.");
    if (step === 3 && !f.name.trim()) return warn("Choose a business name.");
    if (step < 3) {
      set(step + 1);
      return;
    }
    if (working) return;
    busy(true);
    try {
      const { data } = await http.post("/businesses", {
        ...f,
        name: f.name.trim(),
        kid_name: f.kid_name?.trim(),
        kid_username: f.kid_username?.trim(),
        service_type: f.service_type.trim(),
        weekly_price: Number(f.weekly_price),
        description: f.service_type,
        ...(f.solo
          ? {
              kid_name: null,
              kid_age_range: null,
              kid_pin: null,
              kid_username: null,
            }
          : {}),
      });
      done({ ...data, kid_name: data.kid_name || user.name });
    } catch (err) {
      if (
        err?.response?.status === 409 ||
        err?.response?.data?.detail === "Kid username already taken"
      )
        set(1);
      warn(
        typeof err.response?.data.detail === "string"
          ? err.response.data.detail
          : "Check the details and try again.",
      );
    } finally {
      busy(false);
    }
  }
  return (
    <main className={`desk ${f.color}`}>
      <div className="sheet">
        <div className="head no-print">
          <KidCapitalLogo size={36} withWordmark />
          <Link to="/dashboard/parent" className="sub">
            My businesses
          </Link>
        </div>
        {created ? (
          <CertificateStep biz={created} />
        ) : (
          <form className="box" onSubmit={go}>
            <span className="tag">Step {step} of 3</span>
            {step === 1 ? (
              <>
                <h1>Who’s starting a business?</h1>
                <div className="pair">
                  {["With my child", "For myself"].map((x, i) => (
                    <button
                      key={x}
                      type="button"
                      className="light"
                      aria-pressed={f.solo === !!i}
                      onClick={() => update({ ...f, solo: !!i })}
                    >
                      {x}
                    </button>
                  ))}
                </div>
                {!f.solo && (
                  <>
                    <label>
                      Child’s nickname
                      <input required maxLength="30" {...attr("kid_name")} />
                    </label>
                    <div className="pair">
                      <label>
                        Kid login name
                        <input
                          required
                          autoCorrect="off"
                          autoCapitalize="off"
                          minLength="3"
                          maxLength="45"
                          pattern={
                            user.private_family
                              ? "[a-zA-Z0-9_\\-]{3,45}"
                              : undefined
                          }
                          title="Use letters, numbers, dashes or underscores."
                          autoComplete="off"
                          {...attr("kid_username")}
                        />
                      </label>
                      <label>
                        {user.private_family ? "6" : "4 to 6"} digit PIN
                        <input
                          required
                          type="password"
                          pattern={
                            user.private_family ? "[0-9]{6}" : "[0-9]{4,6}"
                          }
                          maxLength={6}
                          inputMode="numeric"
                          autoComplete="new-password"
                          {...attr("kid_pin")}
                        />
                      </label>
                    </div>
                    <label>
                      Reading mode
                      <select {...attr("kid_age_range")}>
                        <option value="8-15">Independent</option>
                        <option value="4-7">With help · larger buttons</option>
                      </select>
                    </label>
                  </>
                )}
                <label className="tick">
                  <input
                    required
                    type="checkbox"
                    checked={f.consent}
                    onChange={(e) =>
                      update({ ...f, consent: e.target.checked })
                    }
                  />
                  I’m an adult and approve this private profile and its learning
                  and money records.
                </label>
                <small>
                  {user.private_family
                    ? "Choose a made-up nickname and login. Never add a full name, address or school. You can change a forgotten PIN under Manage."
                    : "Only use a nickname for a child. Maps, customer signup and sharing start off."}
                </small>
              </>
            ) : step === 2 ? (
              <>
                <h1>What will you sell?</h1>
                <div className="pair">
                  {[
                    ["product", "A stand", "Lemonade", "Sunny Stand", "🍋"],
                    ["job", "One job", "Car wash", "Shiny Wheels", "🧼"],
                    [
                      "weekly",
                      "Weekly service",
                      "Bin service",
                      "Bin Crew",
                      "🌱",
                    ],
                  ].map(([charging, title, service_type, name, mark]) => (
                    <button
                      className="light"
                      key={charging}
                      aria-pressed={f.charging === charging}
                      type="button"
                      onClick={() =>
                        update({ ...f, charging, name, service_type, mark })
                      }
                    >
                      {mark} {title}
                    </button>
                  ))}
                </div>
                <label>
                  Product or service
                  <input required maxLength="50" {...attr("service_type")} />
                </label>
                <label>
                  Price per{" "}
                  {f.charging === "product"
                    ? "item"
                    : f.charging === "job"
                      ? "job"
                      : "week"}{" "}
                  ($)
                  <input
                    required
                    type="number"
                    min=".01"
                    max="1000000"
                    step=".01"
                    {...attr("weekly_price")}
                  />
                </label>
              </>
            ) : (
              <>
                <h1>{f.mark} Name your business</h1>
                <label>
                  Business name
                  <input required maxLength="80" {...attr("name")} />
                </label>
                <button
                  className="sub"
                  type="button"
                  onClick={() =>
                    update({
                      ...f,
                      name:
                        (f.name.startsWith("Sunny ") ? "Happy " : "Sunny ") +
                        f.service_type,
                    })
                  }
                >
                  Try another name
                </button>
                <Mark value={f} update={update} />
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
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="act" disabled={working}>
              {working ? "Saving…" : step === 3 ? "Open my business" : "Next"}
            </button>
            {step > 1 && (
              <button
                className="sub"
                type="button"
                onClick={() => set(step - 1)}
              >
                Back
              </button>
            )}
          </form>
        )}
      </div>
    </main>
  );
}

function CertificateStep({ biz }) {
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
