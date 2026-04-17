import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Certificate } from "@/pages/BusinessSetup";
import InvestorLedger from "@/components/InvestorLedger";
import {
  LogOut,
  Plus,
  DollarSign,
  TrendingUp,
  Users,
  CheckCheck,
  Link as LinkIcon,
  MoreVertical,
  Copy,
  Award,
} from "lucide-react";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";

export default function ParentDashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [businesses, setBusinesses] = useState([]);
  const [selected, setSelected] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shareOpen, setShareOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);

  const loadBusinesses = async () => {
    const { data } = await http.get("/businesses/mine");
    setBusinesses(data);
    if (data.length) {
      setSelected((prev) => prev || data[0]);
    }
    setLoading(false);
  };

  const loadDetails = async (biz) => {
    if (!biz) return;
    const [a, s] = await Promise.all([
      http.get(`/analytics/business/${biz.id}`),
      http.get(`/subscriptions/business/${biz.id}`),
    ]);
    setAnalytics(a.data);
    setSubs(s.data);
  };

  useEffect(() => {
    loadBusinesses();
  }, []);

  useEffect(() => {
    if (selected) loadDetails(selected);
  }, [selected]);

  const onLogout = () => {
    logout();
    nav("/");
  };

  const updateSub = async (id, newStatus) => {
    try {
      await http.put(`/subscriptions/${id}/status`, null, { params: { new_status: newStatus } });
      toast.success(`Subscription ${newStatus}`);
      loadDetails(selected);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  const signupUrl = selected
    ? `${window.location.origin}/signup/${selected.slug}`
    : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(signupUrl);
      toast.success("Link copied!");
    } catch {
      toast.error("Couldn't copy — select manually");
    }
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-slate-500">Loading…</div>;
  }

  if (!businesses.length) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <KidCapitalLogo size={64} />
        <h1 className="mt-6 font-play text-3xl font-black">No business yet</h1>
        <p className="mt-2 max-w-md text-center text-slate-500">
          Let's launch your kid's first business. It takes about 60 seconds.
        </p>
        <Button
          onClick={() => nav("/dashboard/parent/setup")}
          className="mt-6 rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          data-testid="create-business-btn"
        >
          <Plus className="mr-2 h-4 w-4" />
          Create business
        </Button>
        <Button variant="ghost" onClick={onLogout} className="mt-3" data-testid="logout-btn">
          Log out
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <KidCapitalLogo size={36} />
            <div>
              <div className="font-play text-lg font-bold leading-none">KidCapital</div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Parent Console
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right md:block">
              <div className="text-sm font-semibold">{user.name}</div>
              <div className="text-xs text-slate-400">{user.email}</div>
            </div>
            <Button variant="ghost" size="sm" onClick={onLogout} className="rounded-lg" data-testid="logout-btn">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 md:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-pro text-3xl font-black tracking-tighter text-slate-900">
              {selected?.name}
            </h1>
            <p className="text-sm text-slate-500">{selected?.service_type} · Operated by {selected?.kid_name}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setCertOpen(true)}
              className="rounded-lg"
              data-testid="view-cert-btn"
            >
              <Award className="mr-2 h-4 w-4" />
              Certificate
            </Button>
            <Button
              variant="outline"
              onClick={() => setShareOpen(true)}
              className="rounded-lg"
              data-testid="share-signup-btn"
            >
              <LinkIcon className="mr-2 h-4 w-4" />
              Share signup link
            </Button>
            <Button
              onClick={() => nav("/dashboard/parent/setup")}
              className="rounded-lg bg-slate-900 text-white hover:bg-slate-800"
              data-testid="create-business-btn"
            >
              <Plus className="mr-2 h-4 w-4" />
              New business
            </Button>
          </div>
        </div>

        {/* Business selector — rich profile cards */}
        {businesses.length > 0 && (
          <div className="mb-6 flex gap-3 overflow-x-auto pb-2">
            {businesses.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelected(b)}
                className={`flex flex-shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl border-2 p-3 text-left transition ${
                  b.id === selected?.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-100 bg-white text-slate-700 hover:border-slate-300"
                }`}
                data-testid={`select-business-${b.slug}`}
              >
                {b.logo_base64 ? (
                  <img
                    src={`data:image/png;base64,${b.logo_base64}`}
                    alt={b.name}
                    className="h-12 w-12 rounded-xl object-cover"
                  />
                ) : (
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                      b.id === selected?.id ? "bg-white/20" : "bg-slate-100"
                    }`}
                  >
                    <span className="font-play text-lg font-black">{b.kid_name?.[0] || "?"}</span>
                  </div>
                )}
                <div>
                  <div className="font-play text-xs font-bold uppercase tracking-widest opacity-70">
                    {b.kid_name}
                  </div>
                  <div className="font-play text-base font-bold">{b.name}</div>
                </div>
              </button>
            ))}
            <button
              onClick={() => nav("/dashboard/parent/setup")}
              className="flex flex-shrink-0 items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-500 transition hover:border-slate-400 hover:text-slate-700"
              data-testid="add-kid-btn"
            >
              <Plus className="h-4 w-4" /> Add kid
            </button>
          </div>
        )}

        {/* METRIC CARDS */}
        {analytics && (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Metric
              label="Gross Revenue"
              value={`$${analytics.gross_revenue.toFixed(2)}`}
              icon={DollarSign}
              color="emerald"
              testId="metric-gross"
            />
            <Metric
              label="Net Profit"
              value={`$${analytics.net_profit.toFixed(2)}`}
              icon={TrendingUp}
              color="sky"
              testId="metric-net"
            />
            <Metric
              label="Weekly MRR"
              value={`$${analytics.weekly_mrr.toFixed(2)}`}
              sub={`${analytics.active_subs} active`}
              icon={Users}
              color="yellow"
              testId="metric-mrr"
            />
            <Metric
              label="Efficiency"
              value={`${analytics.efficiency_pct}%`}
              sub={`${analytics.stops_completed}/${analytics.stops_total} stops`}
              icon={CheckCheck}
              color="rose"
              testId="metric-eff"
            />
          </div>
        )}

        {/* Cost breakdown */}
        {analytics && (
          <Card className="mt-6 rounded-2xl border-slate-100">
            <CardContent className="grid grid-cols-1 gap-6 p-6 md:grid-cols-4">
              <Line k="Gross" v={analytics.gross_revenue} />
              <Line k="Stripe fees (est.)" v={-analytics.stripe_fees_est} />
              <Line k="Equipment" v={-analytics.equipment_cost} />
              <Line k="Net profit" v={analytics.net_profit} bold />
            </CardContent>
          </Card>
        )}

        {/* Customer list */}
        <Card className="mt-6 rounded-2xl border-slate-100">
          <CardContent className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-pro text-lg font-bold">Customers</h3>
              <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                {subs.length} total
              </div>
            </div>
            {subs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-slate-500">
                <p className="mb-2">No subscribers yet.</p>
                <Button size="sm" onClick={() => setShareOpen(true)} variant="outline" data-testid="empty-share-btn">
                  Share the signup link
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Neighbor</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subs.map((s) => (
                      <TableRow key={s.id} data-testid={`sub-row-${s.id}`}>
                        <TableCell>
                          <div className="font-medium">{s.neighbor_name}</div>
                          <div className="text-xs text-slate-400">{s.neighbor_email}</div>
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-sm text-slate-600">{s.address}</TableCell>
                        <TableCell>
                          <StatusBadge status={s.status} />
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">${s.weekly_price.toFixed(2)}/wk</TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="icon" variant="ghost" data-testid={`sub-actions-${s.id}`}>
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {s.status !== "active" && (
                                <DropdownMenuItem onClick={() => updateSub(s.id, "active")} data-testid={`sub-activate-${s.id}`}>
                                  Set active
                                </DropdownMenuItem>
                              )}
                              {s.status !== "paused" && (
                                <DropdownMenuItem onClick={() => updateSub(s.id, "paused")} data-testid={`sub-pause-${s.id}`}>
                                  Pause
                                </DropdownMenuItem>
                              )}
                              {s.status !== "cancelled" && (
                                <DropdownMenuItem
                                  onClick={() => updateSub(s.id, "cancelled")}
                                  className="text-rose-600"
                                  data-testid={`sub-cancel-${s.id}`}
                                >
                                  Cancel
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Investor ledger */}
        {selected && <InvestorLedger business={selected} />}
      </main>

      <Dialog open={certOpen} onOpenChange={setCertOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-play">Founder's Certificate</DialogTitle>
          </DialogHeader>
          {selected && (
            <>
              <div id="print-cert-area">
                <Certificate
                  biz={selected}
                  pretty={new Date(selected.certificate_issued_at || selected.created_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                />
              </div>
              <Button
                onClick={() => window.print()}
                className="rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                data-testid="cert-dialog-print"
              >
                Print / Save as PDF
              </Button>
              <style>{`@media print { body { background:white; } [role="dialog"] { position: static !important; } .no-print, header, nav, footer, [data-testid="share-signup-btn"] { display:none !important; } }`}</style>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-play">Share your signup page</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500">
            Text this to neighbors. They subscribe in 30 seconds via Stripe.
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={signupUrl}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
              data-testid="signup-url-input"
            />
            <Button onClick={copyLink} className="rounded-lg" data-testid="copy-signup-url">
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Metric({ label, value, sub, icon: Icon, color, testId }) {
  const colorMap = {
    emerald: "bg-emerald-50 text-emerald-600",
    sky: "bg-sky-50 text-sky-600",
    yellow: "bg-yellow-50 text-yellow-600",
    rose: "bg-rose-50 text-rose-600",
  };
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 transition hover:-translate-y-1 hover:shadow-md" data-testid={testId}>
      <div className="flex items-center justify-between">
        <div className="font-pro text-xs font-bold uppercase tracking-widest text-slate-400">{label}</div>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${colorMap[color]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 font-pro text-3xl font-black tracking-tighter text-slate-900 md:text-4xl">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Line({ k, v, bold }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">{k}</div>
      <div className={`mt-1 font-pro tracking-tighter ${bold ? "text-2xl font-black text-slate-900" : "text-xl font-bold text-slate-700"}`}>
        {v < 0 ? "-" : ""}${Math.abs(v).toFixed(2)}
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const m = {
    active: "bg-emerald-100 text-emerald-700",
    paused: "bg-yellow-100 text-yellow-700",
    cancelled: "bg-slate-100 text-slate-500",
    pending: "bg-sky-100 text-sky-700",
  };
  return (
    <Badge variant="secondary" className={`${m[status] || m.pending} border-0 capitalize`}>
      {status}
    </Badge>
  );
}
