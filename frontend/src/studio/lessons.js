import { usd } from "./numbers";
export const cases = [
  [
    "profit",
    "🍋",
    "What did I keep?",
    "Cash after costs",
    ["Money in", "Spent"],
    [20, 8],
    [30, 22],
    ([a, b]) => [
      `You got $${a} and spent $${b}. How many dollars are left?`,
      a - b,
      `$${a} − $${b} = $${a - b}.`,
    ],
    "Check your subtraction: money in minus money spent.",
    "Check your receipt with a grown-up.",
  ],
  [
    "paid",
    "🧹",
    "Did they pay?",
    "Collecting sales",
    ["Paid", "Promised"],
    [6, 3],
    [5, 8],
    ([a, b]) => [
      `One person paid $${a}. Another promised $${b} tomorrow. How many dollars came in today?`,
      a,
      `Only $${a} arrived. $${b} is still owed.`,
    ],
    "Count only money you got.",
    "Check if a promised payment arrived.",
  ],
  [
    "loss",
    "🍓",
    "What if I lose money?",
    "Loss",
    ["Sales", "Costs"],
    [9, 12],
    [8, 15],
    ([a, b]) => [
      `You got $${a} and spent $${b}. How many dollars did you lose?`,
      b - a,
      `$${b} − $${a} = $${b - a} lost.`,
    ],
    "How much more did you spend?",
    "Check what went to waste before buying again.",
  ],
  [
    "save",
    "🐷",
    "Save or spend?",
    "Savings allocation",
    ["Cash", "Supplies"],
    [13, 5],
    [21, 6],
    ([a, b]) => [
      `You have $${a}. Next time you need $${b} for supplies. How many dollars could you save?`,
      a - b,
      `$${a} − $${b} leaves $${a - b} to save.`,
    ],
    "Leave enough to restock.",
    "Choose a goal and set aside some money.",
  ],
  [
    "supplier",
    "📦",
    "Which box costs less?",
    "Delivered cost",
    ["Box A $", "Delivery A $", "Box B $", "Delivery B $"],
    [8, 4, 10, 1],
    [12, 1, 10, 5],
    ([a, b, c, d]) => [
      `Same box. A costs $${a} plus $${b} delivery. B costs $${c} plus $${d}. What is the cheaper total in dollars?`,
      Math.min(a + b, c + d),
      `A costs $${a + b}. B costs $${c + d}.`,
    ],
    "Add delivery to each box.",
    "Get two quotes for the same size and quality.",
  ],
  [
    "setup",
    "🛒",
    "When do I break even?",
    "Break-even units",
    ["Setup $", "Price $", "Each costs $"],
    [10, 4, 2],
    [13, 5, 2],
    ([a, b, c]) => [
      `Setup costs $${a}. Each sale brings $${b} and costs $${c}. How many sales cover setup?`,
      Math.ceil(a / (b - c)),
      `Each leaves $${b - c}. Round $${a} ÷ $${b - c} up to a whole sale.`,
    ],
    "Take out the cost per item first.",
    "Check whether an extra item leaves any money.",
  ],
  [
    "price",
    "🍪",
    "What if I sell fewer?",
    "Price and volume",
    ["Price $", "Each costs $", "Units sold"],
    [4, 1, 5],
    [6, 2, 3],
    ([a, b, c]) => [
      `At $${a} each, you sell ${c} bags. Each costs $${b}. How many dollars are left?`,
      (a - b) * c,
      `${c} × $${a - b} = $${(a - b) * c}.`,
    ],
    "Take away each cost before multiplying.",
    "Compare two guesses for how many people buy.",
  ],
  [
    "return",
    "🔁",
    "Who came back?",
    "Repeat customers",
    ["Buyers", "New buyers"],
    [9, 4],
    [12, 9],
    ([a, b]) => [
      `${a} people bought today. ${b} were new. How many came back?`,
      a - b,
      `${a} − ${b} = ${a - b} returning buyers.`,
    ],
    "Count people once.",
    "Tally first and repeat visits without collecting names.",
  ],
  [
    "capacity",
    "⏳",
    "How many jobs fit?",
    "Time capacity",
    ["Minutes free", "Minutes per job"],
    [60, 25],
    [75, 20],
    ([a, b]) => [
      `Each job takes ${b} minutes with travel. How many whole jobs fit in ${a} minutes?`,
      Math.floor(a / b),
      `${Math.floor(a / b)} jobs use ${Math.floor(a / b) * b} minutes.`,
    ],
    "A part of a job cannot count.",
    "Time one job including cleanup.",
  ],
  [
    "helper",
    "🧤",
    "What would help cost?",
    "Labor break-even",
    ["Helper cost $", "Left per job $"],
    [12, 4],
    [16, 5],
    ([a, b]) => [
      `Help costs $${a}. Each extra job leaves $${b}. How many extra jobs cover the help?`,
      Math.ceil(a / b),
      `Round ${a} ÷ ${b} up to ${Math.ceil(a / b)} jobs.`,
    ],
    "Count only extra jobs.",
    "Compare extra capacity with the cost of help.",
  ],
  [
    "slow",
    "🌧️",
    "Can I handle a slow week?",
    "Cash planning",
    [
      "Starting cash $",
      "Week 1 in $",
      "Week 1 out $",
      "Week 2 in $",
      "Week 2 out $",
      "Week 3 in $",
      "Week 3 out $",
      "Week 4 in $",
      "Week 4 out $",
    ],
    [20, 6, 12, 8, 6, 4, 8, 10, 2],
    [15, 4, 10],
    ([a, b, c]) => [
      `You start with $${a}. You get $${b} and pay $${c}. How many dollars remain?`,
      a + b - c,
      `$${a} + $${b} − $${c} = $${a + b - c}.`,
    ],
    "Include what you had at the start.",
    "List next week’s bills before spending.",
  ],
  [
    "constraint",
    "🛠️",
    "Where am I stuck?",
    "Constraint review",
    ["Orders", "Items ready", "Delivery slots"],
    [12, 8, 10],
    [7, 13, 5],
    ([a, b, c]) => [
      `${a} orders. ${b} items ready. Room to deliver ${c}. How many can you finish?`,
      Math.min(a, b, c),
      `Only ${Math.min(a, b, c)} fit all three limits.`,
    ],
    "Look for the smallest number.",
    "Test the smallest limit before adding more orders.",
  ],
].map(
  (
    [id, icon, title, adult, fields, example, transfer, question, hint, act],
    i,
  ) => ({
    id,
    icon,
    title,
    adult,
    fields,
    example,
    transfer,
    question,
    hint,
    act,
    tier: Math.floor(i / 4),
  }),
);

export function compute(id, v) {
  const [a, b, c, d] = v;
  switch (id) {
    case "supplier":
      return `A costs $${a + b}. B costs $${c + d}. Difference $${Math.abs(a + b - c - d)}. Check quantity and quality.`;
    case "setup":
      return b > c
        ? `${Math.ceil(a / (b - c))} sales cover setup.`
        : "No break-even with zero or negative money per sale.";
    case "price":
      return `${usd((a - b) * c * 100)} left before fixed costs. Volume is a guess.`;
    case "return":
      return b <= a
        ? `${a - b} came back. ${a ? Math.round((100 * (a - b)) / a) + "% of buyers." : "No sales yet."}`
        : "Check your counts.";
    case "capacity":
      return b
        ? `${Math.floor(a / b)} complete jobs fit, including travel.`
        : "Add minutes per job.";
    case "helper":
      return b
        ? `${Math.ceil(a / b)} additional jobs cover this cost.`
        : "No extra money per job to pay for help.";
    case "slow": {
      let total = a;
      return [1, 2, 3, 4]
        .map((w) => {
          total += v[2 * w - 1] - v[2 * w];
          return `Week ${w} · $${total}${total < 0 ? " short" : ""}`;
        })
        .join(" / ");
    }
    case "constraint":
      return `Up to ${Math.min(...v)} fulfilled. Check ${["orders", "stock", "delivery"].filter((_, i) => v[i] === Math.min(...v)).join(" and ")} first.`;
    default:
      return "";
  }
}
