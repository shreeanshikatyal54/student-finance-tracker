import { useState, useEffect } from "react";
import "./App.css";

const CATEGORIES = ["Food", "Transport", "Education", "Entertainment", "Shopping", "Other"];

// How the weekly spending limit is shared across categories
const CAP_SHARE = {
  Food: 0.4,
  Transport: 0.15,
  Education: 0.15,
  Entertainment: 0.15,
  Shopping: 0.1,
  Other: 0.05,
};

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString("en-CA");
};
const fmt = (n) => "₹" + n.toFixed(2);

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [expenses, setExpenses] = useState(() => load("expenses", []));
  const [budget, setBudget] = useState(() => load("budget", ""));
  const [fixed, setFixed] = useState(() => load("fixed", ""));

  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [date, setDate] = useState(today());

  const [query, setQuery] = useState("");
  const [filterCat, setFilterCat] = useState("All");
  const [plan, setPlan] = useState(null);

  // Save to the browser so data survives a page refresh
  useEffect(() => {
    localStorage.setItem("expenses", JSON.stringify(expenses));
  }, [expenses]);
  useEffect(() => {
    localStorage.setItem("budget", JSON.stringify(budget));
    localStorage.setItem("fixed", JSON.stringify(fixed));
  }, [budget, fixed]);

  const addExpense = () => {
    const amt = parseFloat(amount);
    if (!desc.trim() || !amt || amt <= 0) return;
    setExpenses([...expenses, { id: Date.now(), desc: desc.trim(), amount: amt, category, date }]);
    setDesc("");
    setAmount("");
  };

  const deleteExpense = (id) => setExpenses(expenses.filter((e) => e.id !== id));

  // Totals
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const categoryTotals = CATEGORIES.map((c) => ({
    name: c,
    value: expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0),
  }));

  // SEARCH: matches item, category, amount or date
  const q = query.trim().toLowerCase();
  const results = expenses
    .filter((e) => filterCat === "All" || e.category === filterCat)
    .filter(
      (e) =>
        q === "" ||
        [e.desc, e.category, String(e.amount), e.date].some((f) => f.toLowerCase().includes(q))
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const resultsTotal = results.reduce((s, e) => s + e.amount, 0);

  // WEEKLY PLAN
  const generatePlan = () => {
    const b = parseFloat(budget);
    const f = parseFloat(fixed) || 0;
    if (!b || b <= 0) {
      setPlan({ error: "Please enter your monthly budget first." });
      return;
    }
    const disposable = b - f;
    if (disposable <= 0) {
      setPlan({ error: "Your fixed expenses are higher than your budget. Try reducing them." });
      return;
    }
    const weekly = disposable / 4;
    setPlan({
      weekly,
      spend: weekly * 0.7,
      save: weekly * 0.2,
      invest: weekly * 0.1,
      caps: CATEGORIES.map((c) => ({ name: c, cap: weekly * 0.7 * CAP_SHARE[c] })),
    });
  };

  // How much was spent in the last 7 days
  const weekStart = daysAgo(6);
  const weekExpenses = expenses.filter((e) => e.date >= weekStart);
  const weekSpent = weekExpenses.reduce((s, e) => s + e.amount, 0);
  const spentIn = (cat) =>
    weekExpenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);

  return (
    <div className="app">
      <h1>🎓 Student Finance Tracker</h1>

      <section>
        <h2>Add Expense</h2>
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What did you buy?" />
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button onClick={addExpense}>Add</button>
      </section>

      <section>
        <h2>Total Spending: {fmt(total)}</h2>
        {categoryTotals.map((c) => (
          <div key={c.name} className="row">
            <span>{c.name}</span>
            <div className="barwrap">
              <div className="bar" style={{ width: total ? (c.value / total) * 100 + "%" : "0%" }} />
            </div>
            <span>{fmt(c.value)}</span>
          </div>
        ))}
      </section>

      <section>
        <h2>🔍 Search Records</h2>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search item, category, amount or date"
        />
        <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
          <option>All</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <p>
          {results.length} result(s) totalling <b>{fmt(resultsTotal)}</b>
        </p>
        {results.length === 0 && <p>No records match.</p>}
        <ul>
          {results.map((e) => (
            <li key={e.id}>
              {e.date} · {e.desc} · {e.category} · <b>{fmt(e.amount)}</b>{" "}
              <button onClick={() => deleteExpense(e.id)}>✕</button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>📅 Weekly Plan Generator</h2>
        <input type="number" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Monthly budget ₹" />
        <input type="number" value={fixed} onChange={(e) => setFixed(e.target.value)} placeholder="Monthly fixed expenses ₹ (rent, fees...)" />
        <button onClick={generatePlan}>Generate Plan</button>

        {plan?.error && <p className="warn">{plan.error}</p>}

        {plan && !plan.error && (
          <div>
            <p>Money available each week: <b>{fmt(plan.weekly)}</b></p>
            <ul>
              <li>🛒 Spend: <b>{fmt(plan.spend)}</b> (70%)</li>
              <li>🏦 Save: <b>{fmt(plan.save)}</b> (20%)</li>
              <li>📈 Invest: <b>{fmt(plan.invest)}</b> (10%)</li>
            </ul>

            <h3>This week so far (last 7 days)</h3>
            <p className={weekSpent > plan.spend ? "warn" : "ok"}>
              Spent {fmt(weekSpent)} of {fmt(plan.spend)}{" "}
              {weekSpent > plan.spend ? "⚠️ Over your weekly limit!" : "✅ On track"}
            </p>
            <ul>
              {plan.caps.map((c) => (
                <li key={c.name} className={spentIn(c.name) > c.cap ? "warn" : ""}>
                  {c.name}: {fmt(spentIn(c.name))} / {fmt(c.cap)}
                </li>
              ))}
            </ul>
            <small>
              Tip: build a small emergency fund before investing. Educational only, not financial advice.
            </small>
          </div>
        )}
      </section>
    </div>
  );
}