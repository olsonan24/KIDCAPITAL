// The public build setting can contain an origin or an explicit /api prefix.
export function apiRoot(value) {
  const base = (value || "").trim().replace(/\/+$/, "");
  return base.endsWith("/api") ? base : base + "/api";
}
export function errorText(
  error,
  fallback = "Check your details and try again.",
) {
  const response = error?.response;
  const detail = response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const field = detail[0]?.loc?.at(-1);
    const guide = {
      email: "Enter a valid email address.",
      password: "Check your password.",
      pin: "Use a PIN with 4 to 6 digits.",
      kid_username: "Use at least three letters for the login name.",
      name: "Please add a name.",
      weekly_price: "Enter a price of at least one cent.",
    };
    return guide[field] || fallback;
  }
  if (
    !response ||
    response.status >= 500 ||
    response.status === 404 ||
    response.status === 405
  )
    return "We couldn’t reach the account service. Please try again or use the practice shop.";
  return fallback;
}

// A blocked browser storage API should never prevent the guest game from loading.
let temporary = null;
export function sessionToken() {
  if (temporary !== null) return temporary;
  try {
    return localStorage.getItem("kc_token");
  } catch {
    return null;
  }
}
export function remember(token) {
  try {
    if (token) localStorage.setItem("kc_token", token);
    else localStorage.removeItem("kc_token");
    temporary = null;
    return true;
  } catch {
    temporary = token || "";
    return false;
  }
}
