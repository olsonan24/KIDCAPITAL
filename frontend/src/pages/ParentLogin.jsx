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

export default function ParentLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, report] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    report("");
    setSubmitting(true);
    try {
      const { data } = await http.post("/auth/parent/login", {
        email: email.trim(),
        password,
      });
      login(data.token, data.user);
      toast.success(`Welcome back, ${data.user.name}`);
      nav("/dashboard/parent");
    } catch (err) {
      report(errorText(err, "Login failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 grid-bg">
      <div className="blob left-[-120px] top-[-120px] h-[360px] w-[360px] bg-sky-300" />
      <div className="blob right-[-100px] bottom-[-100px] h-[340px] w-[340px] bg-yellow-300" />
      <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <Link to="/" className="mb-8 inline-block" data-testid="brand-back">
          <KidCapitalLogo size={44} withWordmark />
        </Link>
        <Card className="rounded-2xl border-slate-100 shadow-xl">
          <CardContent className="p-8">
            <h1 className="font-play text-3xl font-black tracking-tight text-slate-900">
              Adult login
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Track money for your own business or help your child.
            </p>
            <form onSubmit={onSubmit} className="mt-8 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  autoComplete="username"
                  autoCapitalize="off"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  data-testid="parent-login-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  autoComplete="current-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  data-testid="parent-login-password"
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                data-testid="parent-login-submit"
              >
                {submitting ? "Signing in…" : "Sign in"}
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
              to="/login/demo"
              className="mt-4 block text-center font-semibold text-blue-800 underline"
            >
              Quick login · Demo
            </Link>
            <Link
              to="/practice"
              className="mt-3 flex min-h-12 items-center justify-center text-center font-semibold text-blue-800 underline"
            >
              Try the practice shop without signing in
            </Link>
            <div className="mt-6 text-center text-sm text-slate-500">
              New here?{" "}
              <Link
                to="/register/parent"
                className="font-semibold text-slate-900 underline"
                data-testid="parent-to-register"
              >
                Create an account
              </Link>
            </div>
            <div className="mt-4 text-center text-xs text-slate-400">
              Are you the kid?{" "}
              <Link
                to="/login/kid"
                className="font-semibold text-sky-600"
                data-testid="parent-to-kid-login"
              >
                Kid login →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
