import { errorText } from "@/lib/connection";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { http } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { KidCapitalLogo } from "@/components/KidCapitalLogo";

export default function KidLogin({ privateFamily }) {
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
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
      const { data } = await http.post("/auth/kid/login", {
        username: username.trim().toLowerCase(),
        pin,
      });
      login(data.token, data.user);
      toast.success(`Let's go, ${data.user.name}!`);
      nav("/dashboard/kid");
    } catch (err) {
      report(errorText(err, "Login failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-sky-100 via-white to-yellow-50">
      <div className="blob left-[-120px] top-[10%] h-[320px] w-[320px] bg-sky-300" />
      <div className="blob right-[-120px] bottom-[10%] h-[320px] w-[320px] bg-yellow-300" />
      <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <div className="mb-6 flex flex-col items-center">
          <KidCapitalLogo size={80} />
          <h1 className="mt-4 font-play text-4xl font-black tracking-tight text-slate-900">
            Kid Log In
          </h1>
          <p className="mt-2 font-play text-sm text-slate-500">
            Open your business.
          </p>
        </div>
        <div className="kid-card p-8">
          <form onSubmit={onSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="username" className="font-play text-base">
                Your username
              </Label>
              <Input
                id="username"
                autoComplete="username"
                autoCorrect="off"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. maxthetrashninja"
                required
                autoCapitalize="off"
                className="h-14 rounded-2xl border-2 border-slate-200 text-lg font-play"
                data-testid="kid-login-username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pin" className="font-play text-base">
                Your {privateFamily ? "6" : "4 to 6"} digit PIN
              </Label>
              <Input
                id="pin"
                type="password"
                inputMode="numeric"
                pattern={privateFamily ? "[0-9]{6}" : "[0-9]{4,6}"}
                minLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={privateFamily ? "••••••" : "••••"}
                required
                maxLength={6}
                className="h-14 rounded-2xl border-2 border-slate-200 text-center text-2xl font-play tracking-[0.5em]"
                data-testid="kid-login-pin"
              />
            </div>
            <Button
              type="submit"
              disabled={submitting}
              className="h-14 w-full rounded-full bg-sky-500 text-lg font-play font-bold text-white shadow-[0_6px_0_0_rgba(14,165,233,0.7)] hover:bg-sky-600 active:translate-y-1 active:shadow-[0_2px_0_0_rgba(14,165,233,0.7)]"
              data-testid="kid-login-submit"
            >
              {submitting ? "Going…" : "Let's Go! →"}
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
          {privateFamily && (
            <p className="mt-4 text-center text-sm">
              Forgot your PIN? Ask your grown-up to change it under Manage.
            </p>
          )}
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
        </div>
        <div className="mt-8 text-center text-sm text-slate-500">
          Parent?{" "}
          <Link
            to="/login/parent"
            className="font-semibold text-slate-900 underline"
            data-testid="kid-to-parent-login"
          >
            Go to parent login
          </Link>
        </div>
      </div>
    </div>
  );
}
