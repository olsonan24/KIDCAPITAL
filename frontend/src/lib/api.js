import axios from "axios";
import { apiRoot, sessionToken } from "./connection";

export const API = apiRoot(process.env.REACT_APP_BACKEND_URL);
export const http = axios.create({ baseURL: API, timeout: 15000 });
const isLogin = (path) => path?.startsWith("/auth/") && path !== "/auth/me";
http.interceptors.request.use((config) => {
  const token = sessionToken();
  if (token && !isLogin(config.url))
    config.headers.Authorization = "Bearer " + token;
  return config;
});
http.interceptors.response.use(
  (response) => {
    // Static hosts sometimes return index.html with a 200 for a missing API.
    if (typeof response.data === "string" && /^\s*</.test(response.data))
      throw new Error("Account service returned a webpage.");
    return response;
  },
  (error) => {
    if (
      error.response?.status === 401 &&
      !isLogin(error.config?.url) &&
      sessionToken() &&
      error.config?.headers?.Authorization === "Bearer " + sessionToken()
    )
      window.dispatchEvent(new Event("kc-session-ended"));
    return Promise.reject(error);
  },
);
