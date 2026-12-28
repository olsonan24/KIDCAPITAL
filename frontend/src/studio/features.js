// Comma-separated UI rollout switches. Permissions remain server-side.
const disabled = new Set(
  (process.env.REACT_APP_HIDE_TOOLS || "").split(",").map((x) => x.trim()),
);
export const enabled = (tool) => !disabled.has(tool);
