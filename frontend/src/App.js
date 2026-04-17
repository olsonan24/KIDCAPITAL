import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { APIProvider } from "@vis.gl/react-google-maps";
import { AuthProvider, useAuth } from "@/lib/auth";
import Landing from "@/pages/Landing";
import ParentLogin from "@/pages/ParentLogin";
import ParentRegister from "@/pages/ParentRegister";
import KidLogin from "@/pages/KidLogin";
import ParentDashboard from "@/pages/ParentDashboard";
import BusinessSetup from "@/pages/BusinessSetup";
import KidDashboard from "@/pages/KidDashboard";
import KidCanvass from "@/pages/KidCanvass";
import KidRoute from "@/pages/KidRoute";
import KidWork from "@/pages/KidWork";
import NeighborSignup from "@/pages/NeighborSignup";
import PaymentSuccess from "@/pages/PaymentSuccess";

const MAPS_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

function Protected({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-500">Loading…</div>;
  if (!user) return <Navigate to={role === "kid" ? "/login/kid" : "/login/parent"} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <APIProvider apiKey={MAPS_KEY || ""} libraries={["places", "geometry", "routes"]}>
      <AuthProvider>
        <Toaster position="top-center" richColors />
        <div className="App">
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login/parent" element={<ParentLogin />} />
              <Route path="/register/parent" element={<ParentRegister />} />
              <Route path="/login/kid" element={<KidLogin />} />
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
                    <KidCanvass />
                  </Protected>
                }
              />
              <Route
                path="/kid/route"
                element={
                  <Protected role="kid">
                    <KidRoute />
                  </Protected>
                }
              />
              <Route
                path="/kid/work"
                element={
                  <Protected role="kid">
                    <KidWork />
                  </Protected>
                }
              />
              <Route path="/signup/:slug" element={<NeighborSignup />} />
              <Route path="/signup/:slug/success" element={<PaymentSuccess />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </div>
      </AuthProvider>
    </APIProvider>
  );
}

export default App;
