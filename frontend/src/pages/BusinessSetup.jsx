import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import {
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Loader2,
  Wand2,
  Check,
  Briefcase,
  Users,
  Target,
  DollarSign,
  KeyRound,
  Award,
  Search,
  Plus,
  Home as HomeIcon,
} from "lucide-react";

const US_STATES = [
  "Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia",
  "Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland",
  "Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire",
  "New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania",
  "Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington",
  "West Virginia","Wisconsin","Wyoming",
];
const stateSlug = (s) => s.toLowerCase().replace(/\s+/g, "-");

const STEPS = [
  "welcome",
  "kid_profile",
  "biz_choice",
  "biz_pick",
  "name_logo",
  "pricing_llc",
  "funding",
  "kid_login",
  "certificate",
];

export default function BusinessSetup() {
  const nav = useNavigate();
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx];
  const [submitting, setSubmitting] = useState(false);
  const [ideas, setIdeas] = useState([]);
  const [nameSuggestions, setNameSuggestions] = useState([]);
  const [generatingNames, setGeneratingNames] = useState(false);
  const [generatingLogo, setGeneratingLogo] = useState(false);
  const [createdBiz, setCreatedBiz] = useState(null);

  const [form, setForm] = useState({
    kid_name: "",
    kid_age_range: "8-15",
    kid_gender: "neutral",
    biz_choice: "", // 'have_list' | 'have_custom' | 'need_help'
    idea_id: "",
    name: "",
    description: "",
    service_type: "",
    logo_base64: "",
    weekly_price: 2.0,
    equipment_cost_weekly: 0,
    llc_state: "",
    earning_method: "",
    investor_target: "",
    investors: [],
    kid_username: "",
    kid_pin: "",
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Load ideas when age/gender known
  useEffect(() => {
    if (!form.kid_age_range) return;
    http
      .get(`/ideas/business?age_range=${form.kid_age_range}&gender=${form.kid_gender || "neutral"}`)
      .then(({ data }) => setIdeas(data.ideas || []))
      .catch(() => setIdeas([]));
  }, [form.kid_age_range, form.kid_gender]);

  const next = () => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
  const back = () => setStepIdx((i) => Math.max(0, i - 1));

  const pickIdea = (idea) => {
    setForm((f) => ({
      ...f,
      idea_id: idea.id,
      service_type: idea.service,
      description: idea.summary,
      name: idea.name, // default name, kid can rename
      weekly_price: idea.price,
    }));
    next();
  };

  const generateNames = async () => {
    if (!form.service_type) {
      toast.error("Pick a service first");
      return;
    }
    setGeneratingNames(true);
    try {
      const { data } = await http.post("/ai/names", {
        service_type: form.service_type,
        kid_name: form.kid_name,
        age_range: form.kid_age_range,
        gender: form.kid_gender,
      });
      setNameSuggestions(data.names || []);
    } catch (e) {
      toast.error("Couldn't generate names");
    } finally {
      setGeneratingNames(false);
    }
  };

  const generateLogo = async () => {
    if (!form.name) {
      toast.error("Pick a name first");
      return;
    }
    setGeneratingLogo(true);
    try {
      const { data } = await http.post("/ai/logo", {
        business_name: form.name,
        service_type: form.service_type,
        vibe: "cheerful cartoon mascot, bright colors, kid-friendly",
      });
      set("logo_base64", data.image_base64);
      toast.success("Logo generated!");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Logo generation unavailable");
    } finally {
      setGeneratingLogo(false);
    }
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || `A ${form.service_type} business run by ${form.kid_name}`,
        service_type: form.service_type,
        weekly_price: parseFloat(form.weekly_price) || 2,
        equipment_cost_weekly: parseFloat(form.equipment_cost_weekly || 0),
        kid_name: form.kid_name,
        kid_username: form.kid_username.trim().toLowerCase(),
        kid_pin: form.kid_pin,
        kid_age_range: form.kid_age_range,
        kid_gender: form.kid_gender,
        idea_id: form.idea_id || null,
        logo_base64: form.logo_base64 || null,
        llc_state: form.llc_state || null,
        earning_method: form.earning_method || null,
        investor_target: form.investor_target ? parseFloat(form.investor_target) : null,
        investors: form.investors || [],
      };
      const { data } = await http.post("/businesses", payload);
      setCreatedBiz(data);
      setStepIdx(STEPS.indexOf("certificate"));
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Setup failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-2xl px-6 py-8">
        {/* Top bar */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <KidCapitalLogo size={40} withWordmark />
          </div>
          {step !== "welcome" && step !== "certificate" && (
            <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Step {stepIdx} / {STEPS.length - 2}
            </div>
          )}
        </div>

        {/* Progress */}
        {step !== "welcome" && step !== "certificate" && (
          <div className="mb-8 flex gap-1.5">
            {STEPS.slice(1, -1).map((s, i) => (
              <div
                key={s}
                className={`h-1.5 flex-1 rounded-full ${i < stepIdx ? "bg-sky-500" : "bg-slate-200"}`}
              />
            ))}
          </div>
        )}

        <Card className="rounded-3xl border-slate-100 shadow-sm">
          <CardContent className="p-8">
            {step === "welcome" && (
              <div className="text-center">
                <div className="mx-auto mb-6 w-fit">
                  <KidCapitalLogo size={96} />
                </div>
                <h1 className="font-play text-4xl font-black tracking-tight text-slate-900 md:text-5xl">
                  Let's launch
                  <br />a real business.
                </h1>
                <p className="mx-auto mt-4 max-w-md text-slate-600">
                  In the next 5 minutes, you'll name a business, pick a service, set a price,
                  and print a certificate your kid can hang on their wall. Real LLC-style moves.
                </p>
                <div className="mt-8 grid grid-cols-3 gap-3 text-left">
                  {[
                    { icon: Briefcase, t: "Pick a service" },
                    { icon: Wand2, t: "AI names + logo" },
                    { icon: Award, t: "Print certificate" },
                  ].map((b) => (
                    <div key={b.t} className="rounded-2xl border border-slate-100 bg-slate-50 p-3 text-center">
                      <b.icon className="mx-auto h-5 w-5 text-sky-500" />
                      <div className="mt-1 font-play text-xs font-bold text-slate-700">{b.t}</div>
                    </div>
                  ))}
                </div>
                <Button
                  onClick={next}
                  className="mt-8 h-14 w-full rounded-full bg-slate-900 font-play text-base font-bold text-white hover:bg-slate-800"
                  data-testid="wizard-start"
                >
                  Let's go
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </div>
            )}

            {step === "kid_profile" && (
              <div className="space-y-6">
                <SectionHeader icon={Users} title="Kid profile" sub="Who are we setting up?" />
                <div className="space-y-2">
                  <Label>Kid's name</Label>
                  <Input
                    value={form.kid_name}
                    onChange={(e) => set("kid_name", e.target.value)}
                    placeholder="Max"
                    className="h-12"
                    data-testid="wizard-kid-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Age group</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <ChoiceCard
                      active={form.kid_age_range === "4-7"}
                      onClick={() => set("kid_age_range", "4-7")}
                      title="Ages 4–7"
                      sub="First hustle vibes"
                      testId="wizard-age-4-7"
                    />
                    <ChoiceCard
                      active={form.kid_age_range === "8-15"}
                      onClick={() => set("kid_age_range", "8-15")}
                      title="Ages 8–15"
                      sub="Ready to scale"
                      testId="wizard-age-8-15"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Pronouns (helps tailor ideas)</Label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { v: "boy", t: "Boy" },
                      { v: "girl", t: "Girl" },
                      { v: "neutral", t: "Prefer not" },
                    ].map((g) => (
                      <ChoiceCard
                        key={g.v}
                        active={form.kid_gender === g.v}
                        onClick={() => set("kid_gender", g.v)}
                        title={g.t}
                        testId={`wizard-gender-${g.v}`}
                        small
                      />
                    ))}
                  </div>
                </div>
                <WizNav onNext={next} onBack={back} canNext={!!form.kid_name} />
              </div>
            )}

            {step === "biz_choice" && (
              <div className="space-y-6">
                <SectionHeader icon={Briefcase} title="Does your kid already have a business?" sub="No wrong answer." />
                <div className="grid grid-cols-1 gap-3">
                  <ChoiceCard
                    active={form.biz_choice === "have_list"}
                    onClick={() => set("biz_choice", "have_list")}
                    title="Yes — pick from list"
                    sub="Lawn care, dog walking, etc."
                    testId="wizard-choice-list"
                    wide
                  />
                  <ChoiceCard
                    active={form.biz_choice === "have_custom"}
                    onClick={() => set("biz_choice", "have_custom")}
                    title="Yes — it's something custom"
                    sub="I'll type it in"
                    testId="wizard-choice-custom"
                    wide
                  />
                  <ChoiceCard
                    active={form.biz_choice === "need_help"}
                    onClick={() => set("biz_choice", "need_help")}
                    title="Need help starting one"
                    sub="Show me age-appropriate ideas"
                    testId="wizard-choice-help"
                    wide
                  />
                </div>
                <WizNav onNext={next} onBack={back} canNext={!!form.biz_choice} />
              </div>
            )}

            {step === "biz_pick" && (
              <div className="space-y-6">
                <SectionHeader
                  icon={Search}
                  title={form.biz_choice === "have_custom" ? "Describe the business" : "Pick an idea"}
                  sub={form.biz_choice === "have_custom" ? "What service will be offered?" : "Tap one — you can rename it next."}
                />
                {form.biz_choice === "have_custom" ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Service type</Label>
                      <Input
                        value={form.service_type}
                        onChange={(e) => set("service_type", e.target.value)}
                        placeholder="e.g. Bike Repair"
                        className="h-12"
                        data-testid="wizard-custom-service"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Short description</Label>
                      <Textarea
                        value={form.description}
                        onChange={(e) => set("description", e.target.value)}
                        className="min-h-[100px]"
                        placeholder="Fix flats and chains for kids on the block"
                        data-testid="wizard-custom-desc"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {ideas.length === 0 ? (
                      <div className="col-span-full text-center text-sm text-slate-500">Loading ideas…</div>
                    ) : (
                      ideas.map((idea) => (
                        <button
                          key={idea.id}
                          onClick={() => pickIdea(idea)}
                          className={`rounded-2xl border-2 p-4 text-left transition ${
                            form.idea_id === idea.id
                              ? "border-sky-500 bg-sky-50"
                              : "border-slate-100 bg-white hover:border-slate-300"
                          }`}
                          data-testid={`wizard-idea-${idea.id}`}
                        >
                          <div className="text-3xl">{idea.emoji}</div>
                          <div className="mt-2 font-play text-base font-bold text-slate-900">{idea.name}</div>
                          <div className="mt-1 text-xs text-slate-500">{idea.summary}</div>
                          <div className="mt-2 font-play text-xs font-bold text-sky-600">
                            Suggested: ${idea.price.toFixed(2)}/wk
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
                <WizNav
                  onNext={next}
                  onBack={back}
                  canNext={form.biz_choice === "have_custom" ? !!form.service_type : !!form.idea_id}
                />
              </div>
            )}

            {step === "name_logo" && (
              <div className="space-y-6">
                <SectionHeader icon={Wand2} title="Pick a business name" sub="Let AI riff, or type your own." />
                <div className="space-y-2">
                  <Label>Business name</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="TrashNinjas"
                    className="h-12 font-play text-lg font-bold"
                    data-testid="wizard-biz-name"
                  />
                </div>
                <Button
                  onClick={generateNames}
                  disabled={generatingNames}
                  variant="outline"
                  className="w-full rounded-lg"
                  data-testid="wizard-ai-names"
                >
                  {generatingNames ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                  AI suggest names
                </Button>
                {nameSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {nameSuggestions.map((n) => (
                      <button
                        key={n}
                        onClick={() => set("name", n)}
                        className={`rounded-full border px-3 py-1.5 text-sm font-play font-semibold transition ${
                          form.name === n
                            ? "border-sky-500 bg-sky-500 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                        }`}
                        data-testid={`wizard-name-suggestion`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-2 border-t border-slate-100 pt-6">
                  <Label>AI-generated logo (optional)</Label>
                  <div className="flex items-center gap-4">
                    <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-50">
                      {form.logo_base64 ? (
                        <img
                          src={`data:image/png;base64,${form.logo_base64}`}
                          alt="AI logo"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Wand2 className="h-6 w-6 text-slate-400" />
                      )}
                    </div>
                    <div className="flex-1">
                      <Button
                        onClick={generateLogo}
                        disabled={generatingLogo || !form.name}
                        variant="outline"
                        className="w-full rounded-lg"
                        data-testid="wizard-ai-logo"
                      >
                        {generatingLogo ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="mr-2 h-4 w-4" />
                        )}
                        {form.logo_base64 ? "Regenerate logo" : "Generate AI logo"}
                      </Button>
                      <p className="mt-1 text-[11px] text-slate-400">Takes 5–15 seconds. Nano Banana magic.</p>
                    </div>
                  </div>
                </div>
                <WizNav onNext={next} onBack={back} canNext={!!form.name} />
              </div>
            )}

            {step === "pricing_llc" && (
              <div className="space-y-6">
                <SectionHeader icon={DollarSign} title="Pricing &amp; legal" sub="Set the price, and make it legit (or skip)." />
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Weekly price</Label>
                    <Input
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={form.weekly_price}
                      onChange={(e) => set("weekly_price", e.target.value)}
                      className="h-12 font-play text-lg font-bold"
                      data-testid="wizard-price"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Equipment cost/wk</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.equipment_cost_weekly}
                      onChange={(e) => set("equipment_cost_weekly", e.target.value)}
                      className="h-12"
                      data-testid="wizard-equipment-cost"
                    />
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  10 neighbors × ${Number(form.weekly_price || 0).toFixed(2)} = <strong>${(10 * (form.weekly_price || 0)).toFixed(2)}/wk</strong>.
                  Take-home after 3% Stripe + ${form.equipment_cost_weekly || 0} gear:{" "}
                  <strong>${(10 * (form.weekly_price || 0) * 0.97 - (form.equipment_cost_weekly || 0)).toFixed(2)}/wk</strong>.
                </div>
                <div className="space-y-2 border-t border-slate-100 pt-6">
                  <Label>LLC? (optional — protects personal assets)</Label>
                  <Select value={form.llc_state} onValueChange={(v) => set("llc_state", v)}>
                    <SelectTrigger data-testid="wizard-llc-state">
                      <SelectValue placeholder="Pick your state — we'll send a guide" />
                    </SelectTrigger>
                    <SelectContent>
                      {US_STATES.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {form.llc_state && (
                    <a
                      href={`https://howtostartanllc.com/${stateSlug(form.llc_state)}-llc`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 underline"
                      data-testid="wizard-llc-link"
                    >
                      Open {form.llc_state} LLC guide →
                    </a>
                  )}
                  <button
                    onClick={() => set("llc_state", "")}
                    className="block text-[11px] text-slate-400 underline"
                    type="button"
                  >
                    Skip LLC for now
                  </button>
                </div>
                <WizNav onNext={next} onBack={back} canNext={Number(form.weekly_price) > 0} />
              </div>
            )}

            {step === "funding" && (
              <div className="space-y-6">
                <SectionHeader icon={Target} title="Startup money" sub="How is your kid funding this?" />
                <div className="grid grid-cols-1 gap-3">
                  <ChoiceCard
                    active={form.earning_method === "chores"}
                    onClick={() => set("earning_method", "chores")}
                    title="💪 Earn it through chores"
                    sub="Classic — put in the work, reinvest the profit."
                    wide
                    testId="wizard-fund-chores"
                  />
                  <ChoiceCard
                    active={form.earning_method === "investors"}
                    onClick={() => set("earning_method", "investors")}
                    title="🤝 Investors (grandma, sibling, etc.)"
                    sub="Real investors, real accountability. We'll track it."
                    wide
                    testId="wizard-fund-investors"
                  />
                  <ChoiceCard
                    active={form.earning_method === "skip"}
                    onClick={() => set("earning_method", "skip")}
                    title="⏭️ Skip for now"
                    sub="We'll figure it out later."
                    wide
                    testId="wizard-fund-skip"
                  />
                </div>
                {form.earning_method === "investors" && (
                  <InvestorEditor
                    investors={form.investors}
                    target={form.investor_target}
                    setInvestors={(v) => set("investors", v)}
                    setTarget={(v) => set("investor_target", v)}
                  />
                )}
                <WizNav onNext={next} onBack={back} canNext={!!form.earning_method} />
              </div>
            )}

            {step === "kid_login" && (
              <div className="space-y-6">
                <SectionHeader icon={KeyRound} title="Create the kid's login" sub="Your kid will use this on their phone." />
                <div className="space-y-2">
                  <Label>Username</Label>
                  <Input
                    value={form.kid_username}
                    onChange={(e) => set("kid_username", e.target.value)}
                    placeholder="maxthetrashninja"
                    autoCapitalize="off"
                    className="h-12 font-play"
                    data-testid="wizard-kid-username"
                  />
                  <p className="text-[11px] text-slate-400">Lowercase, no spaces, 3+ characters.</p>
                </div>
                <div className="space-y-2">
                  <Label>4-digit PIN</Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.kid_pin}
                    onChange={(e) => set("kid_pin", e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="1234"
                    className="h-14 text-center font-play text-2xl tracking-[0.5em]"
                    data-testid="wizard-kid-pin"
                  />
                </div>
                <Button
                  onClick={submit}
                  disabled={submitting || form.kid_username.length < 3 || form.kid_pin.length < 4}
                  className="h-14 w-full rounded-full bg-slate-900 font-play text-base font-bold text-white hover:bg-slate-800"
                  data-testid="wizard-submit"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Launching…
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-5 w-5" /> Launch business
                    </>
                  )}
                </Button>
                <Button variant="ghost" onClick={back} className="w-full" data-testid="wizard-submit-back">
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
              </div>
            )}

            {step === "certificate" && createdBiz && (
              <CertificateStep biz={createdBiz} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SectionHeader({ icon: Icon, title, sub }) {
  return (
    <div>
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
        <Icon className="h-5 w-5" />
      </div>
      <h2 className="font-play text-2xl font-bold text-slate-900">{title}</h2>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
    </div>
  );
}

function ChoiceCard({ active, onClick, title, sub, testId, wide, small }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className={`rounded-2xl border-2 ${small ? "p-3" : "p-4"} text-left transition ${
        active
          ? "border-sky-500 bg-sky-50 shadow-inner"
          : "border-slate-100 bg-white hover:border-slate-300"
      } ${wide ? "w-full" : ""}`}
    >
      <div className={`font-play ${small ? "text-sm" : "text-base"} font-bold text-slate-900`}>{title}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </button>
  );
}

function WizNav({ onNext, onBack, canNext, nextLabel = "Next" }) {
  return (
    <div className="flex items-center justify-between border-t border-slate-100 pt-5">
      <Button variant="ghost" onClick={onBack} className="rounded-lg" data-testid="wizard-back">
        <ArrowLeft className="mr-2 h-4 w-4" /> Back
      </Button>
      <Button
        onClick={onNext}
        disabled={!canNext}
        className="rounded-lg bg-slate-900 text-white hover:bg-slate-800"
        data-testid="wizard-next"
      >
        {nextLabel} <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );
}

function InvestorEditor({ investors, setInvestors, target, setTarget }) {
  const [nm, setNm] = useState("");
  const [am, setAm] = useState("");
  const add = () => {
    const amt = parseFloat(am);
    if (!nm.trim() || !amt || amt <= 0) return;
    setInvestors([...(investors || []), { name: nm.trim(), amount: amt }]);
    setNm("");
    setAm("");
  };
  const total = (investors || []).reduce((s, i) => s + (i.amount || 0), 0);
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4">
      <div className="space-y-2">
        <Label>Target investment</Label>
        <Input
          type="number"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="100"
          className="h-10"
          data-testid="wizard-investor-target"
        />
      </div>
      <div className="mt-4 space-y-2">
        <Label>Investors</Label>
        {(investors || []).map((inv, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span>{inv.name}</span>
            <span className="font-mono font-semibold">${inv.amount.toFixed(2)}</span>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Input value={nm} onChange={(e) => setNm(e.target.value)} placeholder="Grandma" className="h-10" />
          <Input
            value={am}
            onChange={(e) => setAm(e.target.value)}
            placeholder="$"
            type="number"
            className="h-10 w-24"
          />
          <Button type="button" onClick={add} variant="outline" size="sm" data-testid="wizard-investor-add">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {target && (
          <div className="text-xs text-slate-500">
            Raised <strong>${total.toFixed(2)}</strong> of <strong>${Number(target).toFixed(2)}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

function CertificateStep({ biz }) {
  const nav = useNavigate();
  const date = new Date(biz.certificate_issued_at || biz.created_at);
  const pretty = date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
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
          <strong>{biz.kid_name}</strong> just became a founder. Print this and hang it proudly.
        </p>
      </div>
      <Certificate biz={biz} pretty={pretty} />
      <div className="no-print flex flex-col gap-2 sm:flex-row">
        <Button onClick={print} className="h-12 flex-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" data-testid="cert-print">
          Print / Save PDF
        </Button>
        <Button
          variant="outline"
          onClick={() => nav("/dashboard/parent")}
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
      className="relative mx-auto overflow-hidden rounded-3xl border-[6px] border-double border-amber-700 bg-gradient-to-br from-amber-50 via-white to-amber-50 p-8 shadow-xl print:border-amber-700 print:shadow-none"
      style={{ aspectRatio: "11 / 8.5" }}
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
            KidCapital Academy of Young Founders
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
            has launched, incorporated (spiritually), and is now the Founder &amp; CEO of
          </div>
          <div className="mt-1 font-play text-2xl font-bold italic text-sky-600 md:text-3xl">
            {biz.name}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            a {biz.service_type.toLowerCase()} enterprise
          </div>
        </div>

        <div className="flex w-full items-end justify-between">
          <div className="text-left">
            <div className="h-[1px] w-28 bg-amber-600" />
            <div className="mt-1 font-play text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Date issued
            </div>
            <div className="font-play text-sm font-bold text-slate-700">{pretty}</div>
          </div>
          <div className="flex items-center justify-center">
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-4 border-amber-600 bg-amber-100">
              <div className="font-play text-[10px] font-black uppercase leading-tight text-amber-700 text-center">
                KidCapital
                <br />OFFICIAL
                <br />SEAL
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="h-[1px] w-28 bg-amber-600 ml-auto" />
            <div className="mt-1 font-play text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Signed
            </div>
            <div className="font-play text-sm italic text-slate-700">KidCapital HQ</div>
          </div>
        </div>
      </div>
    </div>
  );
}
