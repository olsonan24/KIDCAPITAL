import { errorText } from "@/lib/connection";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { http } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";

export default function ParentRegister() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [problem, report] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const onChange = (k) => (e) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    report("");
    setSubmitting(true);
    try {
      const { data } = await http.post("/auth/parent/register", {
        ...form,
        email: form.email.trim(),
        name: form.name.trim(),
      });
      login(data.token, data.user);
      toast.success("Welcome to KidCapital!");
      nav("/dashboard/parent/setup");
    } catch (err) {
      report(errorText(err, "Signup failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 grid-bg">
      <div className="blob right-[-120px] top-[-80px] h-[360px] w-[360px] bg-sky-300" />
      <div className="blob left-[-100px] bottom-[-100px] h-[340px] w-[340px] bg-rose-300" />
      <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <Link to="/" className="mb-8 inline-block">
          <KidCapitalLogo size={44} withWordmark />
        </Link>
        <Card className="rounded-2xl border-slate-100 shadow-xl">
          <CardContent className="p-8">
            <h1 className="font-play text-3xl font-black tracking-tight text-slate-900">
              Create your account
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Start for yourself or with a child.
            </p>
            <form onSubmit={onSubmit} className="mt-8 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">Your name</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={onChange("name")}
                  required
                  data-testid="parent-reg-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  autoComplete="username"
                  autoCapitalize="off"
                  type="email"
                  value={form.email}
                  onChange={onChange("email")}
                  required
                  data-testid="parent-reg-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  autoComplete="new-password"
                  type="password"
                  value={form.password}
                  onChange={onChange("password")}
                  required
                  minLength={6}
                  data-testid="parent-reg-password"
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                data-testid="parent-reg-submit"
              >
                {submitting ? "Creating…" : "Create account"}
              </Button>
              {problem && (
                <p
                  role="alert"
                  className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900"
                >
                  {problem}
                </p>
              )}
            </form>
            <Link
              to="/practice"
              className="mt-3 flex min-h-12 items-center justify-center text-center font-semibold text-blue-800 underline"
            >
              Try the practice shop without signing in
            </Link>
            <div className="mt-6 text-center text-sm text-slate-500">
              Already have an account?{" "}
              <Link
                to="/login/parent"
                className="font-semibold text-slate-900 underline"
                data-testid="parent-to-login"
              >
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
