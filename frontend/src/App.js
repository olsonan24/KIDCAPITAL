import { enabled } from "@/studio/features";
import "@/App.css";
import { Link, BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { lazy, Suspense } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AccountGate } from "./studio/AccountGate";
import Family, { PersonalSignup } from "./studio/Family";
import Practice from "./studio/Practice";
import { LemonadeGame } from "@/pages/Landing";
import Welcome from "@/pages/Welcome";
import ParentLogin from "@/pages/ParentLogin";
import ParentRegister from "@/pages/ParentRegister";
import KidLogin from "@/pages/KidLogin";
import ParentDashboard from "@/pages/ParentDashboard";
import BusinessSetup from "@/pages/BusinessSetup";
import KidDashboard from "@/pages/KidDashboard";
const KidCanvass = lazy(() => import("@/pages/KidCanvass"));
const KidRoute = lazy(() => import("@/pages/KidRoute"));
const KidWork = lazy(() => import("@/pages/KidWork"));
import NeighborSignup from "@/pages/NeighborSignup";
import PaymentSuccess from "@/pages/PaymentSuccess";

const QuickLogin = lazy(() => import("./pages/QuickLogin"));
const DeviceBook = lazy(() => import("./studio/DeviceBook"));
const MapGate = lazy(() => import("./studio/MapGate"));

function Protected({ children, role }) {
  const { user, loading, unavailable, refresh, logout } = useAuth();
  if (loading)
    return (
      <div className="flex items-center justify-center min-h-screen text-slate-500">
        Loading…
      </div>
    );
  if (unavailable)
    return (
      <main className="desk">
        <div className="sheet">
          <section className="box pile" role="alert">
            <h1>Can’t reach your business</h1>
            <p>
              We couldn’t check your account. You can retry or practice while
              you wait.
            </p>
            <button className="act" onClick={refresh}>
              Try again
            </button>
            <Link className="light" to="/practice">
              Open practice shop
            </Link>
            <button className="sub" onClick={logout}>
              Sign out
            </button>
          </section>
        </div>
      </main>
    );
  if (!user)
    return (
      <Navigate to={role === "kid" ? "/login/kid" : "/login/parent"} replace />
    );
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <Suspense fallback={<p>Opening…</p>}>
      <AuthProvider>
        <Toaster position="top-center" richColors />
        <div className="App">
          <BrowserRouter>
            <Routes>
              {enabled("personal") && (
                <>
                  {" "}
                  <Route
                    path="/register/personal"
                    element={
                      <AccountGate>
                        <PersonalSignup />
                      </AccountGate>
                    }
                  />
                  <Route
                    path="/dashboard/money"
                    element={
                      <Protected>
                        <Family key="personal" />
                      </Protected>
                    }
                  />
                </>
              )}
              <Route path="/" element={<Welcome />} />
              <Route path="/game" element={<LemonadeGame />} />
              <Route path="/login/demo" element={<QuickLogin />} />
              <Route path="/cashbook" element={<DeviceBook />} />
              <Route path="/practice" element={<Practice />} />
              <Route
                path="/login/parent"
                element={
                  <AccountGate>
                    <ParentLogin />
                  </AccountGate>
                }
              />
              <Route
                path="/register/parent"
                element={
                  <AccountGate>
                    <ParentRegister />
                  </AccountGate>
                }
              />
              <Route
                path="/login/kid"
                element={
                  <AccountGate>
                    <KidLogin />
                  </AccountGate>
                }
              />
              <Route
                path="/dashboard/parent"
                element={
                  <Protected role="parent">
                    <ParentDashboard />
                  </Protected>
                }
              />
              <Route
                path="/dashboard/parent/setup"
                element={
                  <Protected role="parent">
                    <BusinessSetup />
                  </Protected>
                }
              />
              <Route
                path="/dashboard/kid"
                element={
                  <Protected role="kid">
                    <KidDashboard />
                  </Protected>
                }
              />
              <Route
                path="/kid/canvass"
                element={
                  <Protected role="kid">
                    <MapGate>
                      <KidCanvass />
                    </MapGate>
                  </Protected>
                }
              />
              <Route
                path="/kid/route"
                element={
                  <Protected role="kid">
                    <MapGate>
                      <KidRoute />
                    </MapGate>
                  </Protected>
                }
              />
              <Route
                path="/kid/work"
                element={
                  <Protected role="kid">
                    <MapGate>
                      <KidWork />
                    </MapGate>
                  </Protected>
                }
              />
              <Route path="/signup/:slug" element={<NeighborSignup />} />
              <Route
                path="/signup/:slug/success"
                element={<PaymentSuccess />}
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </div>
      </AuthProvider>
    </Suspense>
  );
}

export default App;
