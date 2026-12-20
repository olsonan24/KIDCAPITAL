import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Shield, RefreshCw } from "lucide-react";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";

export default function NeighborSignup() {
  const { slug } = useParams();
  const [biz, setBiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    neighbor_name: "",
    neighbor_email: "",
    address: "",
    notes: "",
  });

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    (async () => {
      try {
        const { data } = await http.get(`/businesses/public/${slug}`);
        setBiz(data);
      } catch {
        toast.error("Business not found");
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  const subscribe = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await http.post(
        `/subscriptions/checkout`,
        {
          ...form,
          adult_confirmed: true,
          origin_url: window.location.origin,
        },
        { params: { slug_query: slug } },
      );
      window.location.href = data.url;
    } catch (err) {
      toast.error(
        typeof err.response?.data?.detail === "string"
          ? err.response.data.detail
          : "Please check your details.",
      );
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        Loading…
      </div>
    );
  }

  if (!biz) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <div className="font-play text-2xl font-bold">
            Oops, can't find that business.
          </div>
          <p className="mt-2 text-sm text-slate-500">
            Check the link and try again.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-white via-sky-50 to-white grid-bg">
      <div className="blob left-[-120px] top-[-80px] h-[360px] w-[360px] bg-sky-300" />
      <div className="blob right-[-100px] bottom-[-100px] h-[340px] w-[340px] bg-yellow-300" />
      <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <div className="mb-6 inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-slate-700 backdrop-blur">
          <KidCapitalLogo size={16} />
          Powered by KidCapital
        </div>
        {biz.logo_base64 && (
          <div className="mb-2">
            <img
              src={`data:image/png;base64,${biz.logo_base64}`}
              alt={biz.name}
              className="h-24 w-24 rounded-3xl border-4 border-white object-cover shadow-xl"
              data-testid="neighbor-biz-logo"
            />
          </div>
        )}
        <h1 className="font-play text-4xl font-black tracking-tight text-slate-900 md:text-5xl">
          {biz.name}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          {biz.description}
        </p>
        <div className="mt-6 rounded-2xl border-2 border-slate-900 bg-yellow-300 p-5 shadow-[4px_4px_0_0_rgba(15,23,42,1)]">
          <div className="font-play text-xs font-bold uppercase tracking-widest text-slate-700">
            Weekly service
          </div>
          <div className="font-play text-4xl font-black tracking-tight text-slate-900">
            ${biz.weekly_price.toFixed(2)}
            <span className="text-xl font-bold text-slate-700">/week</span>
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-700">
            One payment · {biz.service_type}
          </div>
        </div>

        <Card className="mt-6 rounded-2xl border-slate-100 shadow-sm">
          <CardContent className="p-6">
            <h2 className="font-play text-xl font-bold">Sign up</h2>
            <p className="mt-1 text-sm text-slate-500">
              One week only. No automatic renewal.
            </p>
            <form onSubmit={subscribe} className="mt-5 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="n">Your name</Label>
                <Input
                  id="n"
                  value={form.neighbor_name}
                  onChange={set("neighbor_name")}
                  required
                  data-testid="neigh-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="e">Email</Label>
                <Input
                  id="e"
                  type="email"
                  value={form.neighbor_email}
                  onChange={set("neighbor_email")}
                  required
                  data-testid="neigh-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="a">Street address</Label>
                <Input
                  id="a"
                  value={form.address}
                  onChange={set("address")}
                  required
                  data-testid="neigh-address"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="no">Special notes (optional)</Label>
                <Textarea
                  id="no"
                  value={form.notes}
                  onChange={set("notes")}
                  placeholder="e.g. bins are by the side gate"
                  className="min-h-[80px]"
                  data-testid="neigh-notes"
                />
              </div>
              <label className="flex gap-3 items-center min-h-12">
                <input className="h-6 w-6 shrink-0" type="checkbox" required />
                I’m an adult. I agree to share these details with the family for
                this job.
              </label>
              <Button
                type="submit"
                disabled={submitting}
                className="h-12 w-full rounded-full bg-slate-900 text-base font-semibold text-white hover:bg-slate-800"
                data-testid="neigh-subscribe"
              >
                {submitting
                  ? "Redirecting to Stripe…"
                  : `Pay $${biz.weekly_price.toFixed(2)} once`}
              </Button>
            </form>
            <div className="mt-5 flex items-center justify-center gap-4 text-xs text-slate-500">
              <div className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5" /> Stripe-secured
              </div>
              <div className="flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" /> One payment
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
