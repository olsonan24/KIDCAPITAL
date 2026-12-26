import { errorText } from "@/lib/connection";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { toPng } from "html-to-image";
import { http } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";
import { Plus, Users, Target, Trash2, HeartHandshake, Download } from "lucide-react";

const RELATIONSHIPS = [
  { v: "grandma", t: "Grandma" },
  { v: "grandpa", t: "Grandpa" },
  { v: "aunt", t: "Aunt/Uncle" },
  { v: "sibling", t: "Sibling" },
  { v: "friend", t: "Family friend" },
  { v: "other", t: "Other" },
];

export default function InvestorLedger({ business }) {
  const [state, setState] = useState({ investors: [], target: 0, total_raised: 0, progress_pct: 0 });
  const [loading, setLoading] = useState(true);
  const [targetInput, setTargetInput] = useState("");
  const [form, setForm] = useState({ name: "", amount: "", relationship: "", note: "" });
  const [saving, setSaving] = useState(false);
  const [thankYou, setThankYou] = useState(null); // investor obj

  const load = async () => {
    try {
      const { data } = await http.get(`/businesses/${business.id}/investors`);
      setState(data);
      setTargetInput(data.target ? String(data.target) : "");
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [business.id]); // eslint-disable-line

  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const add = async (e) => {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    if (!form.name.trim() || !amt || amt <= 0) {
      toast.error("Name + amount required");
      return;
    }
    setSaving(true);
    try {
      const { data } = await http.post(`/businesses/${business.id}/investors`, {
        name: form.name.trim(),
        amount: amt,
        relationship: form.relationship || null,
        note: form.note?.trim() || null,
      });
      toast.success(`Thanks, ${data.investor.name}! $${data.investor.amount.toFixed(2)} in.`);
      setForm({ name: "", amount: "", relationship: "", note: "" });
      await load();
      setThankYou(data.investor);
    } catch (e) {
      toast.error(errorText(e, "Couldn't add"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Remove this contribution?")) return;
    try {
      await http.delete(`/businesses/${business.id}/investors/${id}`);
      await load();
    } catch (e) {
      toast.error("Couldn't remove");
    }
  };

  const saveTarget = async () => {
    const t = parseFloat(targetInput);
    if (!t || t <= 0) return;
    try {
      await http.put(`/businesses/${business.id}/investor-target`, null, { params: { target: t } });
      toast.success("Target saved");
      await load();
    } catch (e) {
      toast.error("Couldn't save target");
    }
  };

  if (loading) return null;

  return (
    <Card className="mt-6 rounded-2xl border-slate-100" data-testid="investor-ledger">
      <CardContent className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <HeartHandshake className="h-4 w-4" />
            </div>
            <h3 className="font-pro text-lg font-bold">Investors &amp; seed capital</h3>
          </div>
          <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            {state.investors.length} contributor{state.investors.length === 1 ? "" : "s"}
          </div>
        </div>

        {/* Target + progress */}
        <div className="rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Raised</div>
              <div className="font-pro text-2xl font-black tracking-tighter text-slate-900">
                ${state.total_raised.toFixed(2)}
                {state.target > 0 && (
                  <span className="ml-1 text-sm font-semibold text-slate-500">
                    / ${state.target.toFixed(2)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-end gap-2">
              <div className="w-32 space-y-1">
                <Label className="text-[10px] uppercase tracking-widest text-slate-400" htmlFor="tgt">
                  Target
                </Label>
                <Input
                  id="tgt"
                  type="number"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  placeholder="200"
                  className="h-9 text-sm"
                  data-testid="investor-target-input"
                />
              </div>
              <Button size="sm" variant="outline" onClick={saveTarget} className="rounded-lg" data-testid="investor-target-save">
                Save
              </Button>
            </div>
          </div>
          {state.target > 0 && (
            <div className="mt-3">
              <Progress value={Math.min(100, state.progress_pct)} className="h-2 rounded-full" />
              <div className="mt-1 text-[11px] text-slate-500">{state.progress_pct}% funded</div>
            </div>
          )}
        </div>

        {/* Add form */}
        <form onSubmit={add} className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-5">
          <Input
            value={form.name}
            onChange={(e) => setF("name", e.target.value)}
            placeholder="Grandma Ruth"
            className="h-10 md:col-span-2"
            data-testid="investor-name"
          />
          <Input
            type="number"
            value={form.amount}
            onChange={(e) => setF("amount", e.target.value)}
            placeholder="$50"
            className="h-10"
            data-testid="investor-amount"
          />
          <Select value={form.relationship} onValueChange={(v) => setF("relationship", v)}>
            <SelectTrigger className="h-10" data-testid="investor-relationship">
              <SelectValue placeholder="Relation" />
            </SelectTrigger>
            <SelectContent>
              {RELATIONSHIPS.map((r) => (
                <SelectItem key={r.v} value={r.v}>{r.t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="submit"
            disabled={saving}
            className="h-10 rounded-lg bg-slate-900 text-white hover:bg-slate-800"
            data-testid="investor-add"
          >
            <Plus className="mr-1 h-4 w-4" />
            Add
          </Button>
        </form>

        {/* List */}
        <div className="mt-5 space-y-2">
          {state.investors.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No investors yet. Start with grandma — she'll say yes.
            </div>
          ) : (
            state.investors.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-white p-3"
                data-testid={`investor-row-${inv.id}`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 font-play text-sm font-bold text-rose-600">
                    {inv.name[0]?.toUpperCase()}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">{inv.name}</div>
                    <div className="text-xs text-slate-500 capitalize">
                      {inv.relationship || "Investor"}
                      {inv.note ? ` · ${inv.note}` : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-emerald-600">
                      +${inv.amount.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(inv.contributed_at).toLocaleDateString()}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setThankYou(inv)}
                    className="rounded-lg"
                    data-testid={`investor-thank-${inv.id}`}
                  >
                    Thank
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => remove(inv.id)}
                    className="text-slate-400 hover:text-rose-600"
                    data-testid={`investor-remove-${inv.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>

      <Dialog open={!!thankYou} onOpenChange={(o) => !o && setThankYou(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-play">Thank-you certificate</DialogTitle>
          </DialogHeader>
          {thankYou && (
            <ThankYouCert investor={thankYou} business={business} />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function ThankYouCert({ investor, business }) {
  const ref = useRef(null);
  const download = async () => {
    if (!ref.current) return;
    const url = await toPng(ref.current, { pixelRatio: 2, cacheBust: true });
    const a = document.createElement("a");
    a.download = `kidcapital-thankyou-${investor.name.replace(/\s+/g, "_").toLowerCase()}.png`;
    a.href = url;
    a.click();
    toast.success("Downloaded! Text it to them.");
  };
  return (
    <>
      <div
        ref={ref}
        className="mx-auto overflow-hidden rounded-[28px] bg-gradient-to-br from-rose-100 via-white to-amber-100 p-8 text-center shadow-lg"
        style={{ width: 480 }}
        data-testid="thankyou-cert"
      >
        <div className="mx-auto w-fit">
          <KidCapitalLogo size={52} />
        </div>
        <div className="mt-3 font-play text-[10px] font-bold uppercase tracking-[0.3em] text-rose-600">
          Thank-you note from a tiny CEO
        </div>
        <div className="mt-6 font-play text-sm font-bold uppercase tracking-widest text-slate-500">To</div>
        <div className="mt-1 font-play text-4xl font-black tracking-tight text-slate-900">
          {investor.name}
        </div>
        <div className="mt-6 font-play text-sm text-slate-700">
          For believing in <strong>{business.kid_name}</strong> and investing
        </div>
        <div className="mt-1 font-play text-5xl font-black tracking-tighter text-emerald-600">
          ${investor.amount.toFixed(2)}
        </div>
        <div className="mt-1 font-play text-sm text-slate-700">
          into <strong className="italic text-sky-600">{business.name}</strong>.
        </div>
        <div className="mx-auto mt-6 h-[2px] w-24 bg-rose-400" />
        <p className="mx-auto mt-3 max-w-[380px] font-play text-xs italic text-slate-600">
          "When someone bets on you early, you never forget it. Thanks for being that someone."
        </p>
        <div className="mt-5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          KidCapital · {new Date(investor.contributed_at).toLocaleDateString()}
        </div>
      </div>
      <Button onClick={download} className="w-full rounded-lg bg-slate-900 text-white hover:bg-slate-800" data-testid="thankyou-download">
        <Download className="mr-2 h-4 w-4" />
        Download PNG
      </Button>
    </>
  );
}
