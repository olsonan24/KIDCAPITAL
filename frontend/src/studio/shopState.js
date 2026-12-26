// No account, transaction or entitlement identifiers enter the practice store.
export const shopKey = "kidcapital.practice.v1";
export const missions = [
  {
    title: "Make your first sale",
    paid: 1200,
    spent: 500,
    story: "You sold 6 cups for $2 each.",
    bill: "Lemons cost $3. Cups cost $2.",
    lesson: "You keep what is left after paying for supplies.",
  },
  {
    title: "Spot a loss",
    paid: 800,
    spent: 1100,
    story: "You sold 4 cups for $2 each.",
    bill: "Lemons cost $6. Ice and cups cost $5.",
    lesson: "A loss is a clue. What could you make in smaller batches?",
  },
  {
    title: "Find a better deal",
    paid: 1200,
    spent: 400,
    story: "You sold 6 cups for $2 each again.",
    bill: "The same supplies cost $4, including delivery.",
    lesson: "Compare this with day 1. You sold the same number of cups.",
  },
  {
    title: "Can two days tie?",
    paid: 1600,
    spent: 800,
    story: "You sold 8 cups for $2 each.",
    bill: "You paid $5 for fruit and $3 for cups.",
    lesson: "Different sales can leave exactly the same amount.",
  },
  {
    title: "Try your own numbers",
    story: "Choose how much your pretend stand got paid.",
    bill: "Count all the costs. Enter 0 if you spent nothing.",
    lesson: "Which change would you try tomorrow?",
  },
];
export const emptyShop = () => ({ days: [], skills: [], current: {} });
export function shopReceipt({ paid, spent }) {
  const known = (value) =>
    Number.isSafeInteger(value) && value >= 0 && value <= 100000000;
  const complete = known(paid) && known(spent);
  return {
    paid: known(paid) ? paid : null,
    cost: known(spent) ? spent : null,
    refund: 0,
    kept: complete ? paid - spent : null,
  };
}
export function readShop() {
  try {
    const state = JSON.parse(sessionStorage.getItem(shopKey));
    if (
      Array.isArray(state?.days) &&
      state.days.length <= 30 &&
      state.days.every((day) => day && shopReceipt(day).kept !== null) &&
      Array.isArray(state.skills) &&
      state.current &&
      typeof state.current === "object"
    )
      return state;
  } catch {}
  return emptyShop();
}
export function storeShop(value) {
  try {
    sessionStorage.setItem(shopKey, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
