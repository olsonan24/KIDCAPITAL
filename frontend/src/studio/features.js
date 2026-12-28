// Release controls for optional tools. Family APIs independently enforce access.
const disabled = new Set(
  (process.env.REACT_APP_DISABLED_TOOLS || "")
    .toLowerCase()
    .split(",")
    .map((x) => x.trim()),
);
export const enabled = (name) => !disabled.has(name.toLowerCase());
