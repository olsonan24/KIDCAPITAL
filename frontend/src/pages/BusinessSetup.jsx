import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { http } from "@/lib/api";
import { Rocket, ArrowRight, ArrowLeft } from "lucide-react";

const SERVICE_TYPES = [
  "Trash Take-Out",
  "Dog Walking",
  "Lawn Care",
  "Car Wash",
  "Snow Shoveling",
  "Package Delivery",
  "Recycling Pickup",
  "Other",
];

export default function BusinessSetup() {
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    service_type: "Trash Take-Out",
    weekly_price: 2.0,
    equipment_cost_weekly: 0.0,
    kid_name: "",
    kid_username: "",
    kid_pin: "",
  });
  const set = (k) => (e) => {
    const val = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: val }));
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        weekly_price: parseFloat(form.weekly_price),
        equipment_cost_weekly: parseFloat(form.equipment_cost_weekly || 0),
        kid_username: form.kid_username.trim().toLowerCase(),
      };
      const { data } = await http.post("/businesses", payload);
      toast.success(`${data.name} is live!`);
      nav("/dashboard/parent");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Setup failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Rocket className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-500">Step {step} of 3</div>
            <h1 className="font-play text-3xl font-black tracking-tight text-slate-900">Business setup</h1>
          </div>
        </div>

        <div className="mb-6 flex gap-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-sky-500" : "bg-slate-200"}`}
            />
          ))}
        </div>

        <Card className="rounded-2xl border-slate-100 shadow-sm">
          <CardContent className="p-8">
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-play text-2xl font-bold">Name the business</h2>
                  <p className="mt-1 text-sm text-slate-500">Pick something memorable. Neighbors will see this.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bname">Business name</Label>
                  <Input id="bname" value={form.name} onChange={set("name")} placeholder="e.g. TrashNinjas" data-testid="biz-name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="desc">Description</Label>
                  <Textarea
                    id="desc"
                    value={form.description}
                    onChange={set("description")}
                    placeholder="What will you offer neighbors?"
                    className="min-h-[120px]"
                    data-testid="biz-desc"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Service type</Label>
                  <Select value={form.service_type} onValueChange={set("service_type")}>
                    <SelectTrigger data-testid="biz-service-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SERVICE_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-play text-2xl font-bold">Set the price</h2>
                  <p className="mt-1 text-sm text-slate-500">Weekly subscription price and any equipment costs.</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="price">Weekly price (USD)</Label>
                    <Input
                      id="price"
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={form.weekly_price}
                      onChange={set("weekly_price")}
                      data-testid="biz-price"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cost">Weekly equipment cost</Label>
                    <Input
                      id="cost"
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.equipment_cost_weekly}
                      onChange={set("equipment_cost_weekly")}
                      data-testid="biz-cost"
                    />
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                  <div className="font-semibold text-slate-900">Quick math:</div>
                  At 10 neighbors × ${form.weekly_price}/wk = <strong>${(10 * form.weekly_price).toFixed(2)}/wk</strong>.
                  After ~3% Stripe fees and ${form.equipment_cost_weekly || 0}/wk equipment, that's{" "}
                  <strong>${(10 * form.weekly_price * 0.97 - (form.equipment_cost_weekly || 0)).toFixed(2)}</strong> take-home.
                </div>
              </div>
            )}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-play text-2xl font-bold">Create the kid's login</h2>
                  <p className="mt-1 text-sm text-slate-500">They'll use this username + PIN to log in on their phone.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="kname">Kid's name</Label>
                  <Input id="kname" value={form.kid_name} onChange={set("kid_name")} placeholder="e.g. Max" data-testid="kid-name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="kuser">Kid's username</Label>
                  <Input
                    id="kuser"
                    value={form.kid_username}
                    onChange={set("kid_username")}
                    placeholder="maxthetrashninja"
                    data-testid="kid-username"
                  />
                  <p className="text-xs text-slate-400">Lowercase, no spaces. 3+ chars.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="kpin">4-digit PIN</Label>
                  <Input
                    id="kpin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.kid_pin}
                    onChange={set("kid_pin")}
                    placeholder="1234"
                    data-testid="kid-pin"
                  />
                </div>
              </div>
            )}

            <div className="mt-8 flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1}
                className="rounded-lg"
                data-testid="setup-back"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              {step < 3 ? (
                <Button
                  onClick={() => setStep((s) => s + 1)}
                  className="rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                  data-testid="setup-next"
                >
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <Button
                  onClick={submit}
                  disabled={submitting}
                  className="rounded-lg bg-sky-500 text-white hover:bg-sky-600"
                  data-testid="setup-submit"
                >
                  {submitting ? "Launching…" : "Launch business"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
