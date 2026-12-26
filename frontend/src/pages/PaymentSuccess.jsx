import { useEffect, useRef, useState } from "react";
import { useSearchParams, useParams, Link } from "react-router-dom";
import { http } from "@/lib/api";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PaymentSuccess() {
  const [sp] = useSearchParams();
  const { slug } = useParams();
  const sessionId = sp.get("session_id");
  const [state, setState] = useState("polling"); // polling | paid | expired | error
  const [status, setStatus] = useState(null);
  const attempts = useRef(0);

  useEffect(() => {
    if (!sessionId) {
      setState("error");
      return;
    }
    let cancelled = false;
    const poll = async () => {
      if (cancelled) return;
      if (attempts.current >= 10) {
        setState("error");
        return;
      }
      attempts.current += 1;
      try {
        const { data } = await http.get(`/payments/status/${sessionId}`);
        setStatus(data);
        if (data.payment_status === "paid") {
          setState("paid");
          return;
        }
        if (data.status === "expired") {
          setState("expired");
          return;
        }
        setTimeout(poll, 2000);
      } catch {
        setTimeout(poll, 2500);
      }
    };
    poll();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-xl">
        {state === "polling" && (
          <>
            <Loader2 className="mx-auto h-14 w-14 animate-spin text-sky-500" />
            <h1 className="mt-4 font-play text-2xl font-black">
              Confirming your payment…
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Hang tight, this takes a few seconds.
            </p>
          </>
        )}
        {state === "paid" && (
          <>
            <CheckCircle2
              className="mx-auto h-14 w-14 text-emerald-500"
              data-testid="payment-success-icon"
            />
            <h1 className="mt-4 font-play text-3xl font-black">You're in!</h1>
            <p className="mt-2 text-slate-600">
              Payment received for one service period.
            </p>
            {status?.amount_total != null && (
              <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                Paid:{" "}
                <strong>
                  ${(status.amount_total / 100).toFixed(2)}{" "}
                  {status.currency?.toUpperCase()}
                </strong>
              </div>
            )}
            <Link to={`/signup/${slug}`}>
              <Button
                variant="outline"
                className="mt-6 rounded-full"
                data-testid="back-to-signup"
              >
                Back to signup
              </Button>
            </Link>
          </>
        )}
        {state === "expired" && (
          <>
            <XCircle className="mx-auto h-14 w-14 text-rose-500" />
            <h1 className="mt-4 font-play text-2xl font-black">
              Session expired
            </h1>
            <p className="mt-2 text-slate-600">
              No charge made. Please try again.
            </p>
            <Link to={`/signup/${slug}`}>
              <Button className="mt-6 rounded-full bg-slate-900 text-white hover:bg-slate-800">
                Try again
              </Button>
            </Link>
          </>
        )}
        {state === "error" && (
          <>
            <XCircle className="mx-auto h-14 w-14 text-rose-500" />
            <h1 className="mt-4 font-play text-2xl font-black">
              Couldn't verify payment
            </h1>
            <p className="mt-2 text-slate-600">
              Please contact the business owner if money was deducted.
            </p>
            <Link to={`/signup/${slug}`}>
              <Button className="mt-6 rounded-full bg-slate-900 text-white hover:bg-slate-800">
                Back
              </Button>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
