import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { http } from "./api";
import { remember, sessionToken } from "./connection";

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [unavailable, setUnavailable] = useState(false);
  const attempt = useRef(0);
  const logout = useCallback(() => {
    attempt.current++;
    remember(null);
    setUser(null);
    setUnavailable(false);
    setLoading(false);
  }, []);
  const refresh = useCallback(async () => {
    const current = ++attempt.current;
    const token = sessionToken();
    setLoading(Boolean(token));
    setUnavailable(false);
    setUser(null);
    if (!token) return;
    try {
      const { data } = await http.get("/auth/me");
      if (!data?.id || !data.role) throw new Error("Invalid account response");
      if (attempt.current === current) setUser(data);
    } catch (e) {
      if (attempt.current !== current) return;
      if (e.response?.status === 401) logout();
      else setUnavailable(true);
    } finally {
      if (attempt.current === current) setLoading(false);
    }
  }, [logout]);
  useEffect(() => {
    function ended() {
      logout();
      toast.info("Your session ended. Please sign in again.");
    }
    function sync(e) {
      if (e.key === "kc_token" || e.key === null) refresh();
    }
    window.addEventListener("kc-session-ended", ended);
    window.addEventListener("storage", sync);
    refresh();
    return () => {
      window.removeEventListener("kc-session-ended", ended);
      window.removeEventListener("storage", sync);
    };
  }, [logout, refresh]);
  function login(token, person) {
    if (!token || !person?.id) throw new Error("Invalid login response");
    attempt.current++;
    if (!remember(token))
      toast.info("This browser can only keep you signed in until you refresh.");
    setUser(person);
    setUnavailable(false);
    setLoading(false);
  }
  return (
    <AuthContext.Provider
      value={{ user, loading, unavailable, login, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
