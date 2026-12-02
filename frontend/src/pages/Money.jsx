import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, ChevronDown, Plus, Trash2, PiggyBank, Calculator } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useTranslation } from "react-i18next";
import { money, symbolFor, compactMoney } from "@/i18n/currency";

const inr = (n, d = 0) => money(Math.abs(Number(n)), { decimals: d });
// The summary card has three narrow columns: very long amounts (Rp 5,000,000) switch to the short form (Rp 5M).
const fit = (n) => { const full = inr(n); return full.length > 10 ? compactMoney(Math.abs(Number(n))) : full; };
const BUCKET = {
  needs: { label: "Needs", color: "#2563EB", target: 50 },
  wants: { label: "Wants", color: "#EC4899", target: 30 },
  savings: { label: "Savings", color: "#10B981", target: 20 },
};
const CATS = [
  ["rent", "Rent and home", "needs"], ["food", "Groceries and food", "needs"], ["transport", "Transport", "needs"], ["bills", "Bills and recharge", "needs"],
  ["education", "Education", "needs"], ["health", "Health", "needs"], ["emi", "EMI and loans", "needs"],
  ["eating_out", "Eating out", "wants"], ["shopping", "Shopping", "wants"], ["fun", "Movies and fun", "wants"], ["subs", "Subscriptions", "wants"], ["travel", "Trips", "wants"],
  ["sip", "SIP and investing", "savings"], ["savings", "Savings", "savings"], ["emergency", "Emergency fund", "savings"],
];
const CAT_LABEL = Object.fromEntries(CATS.map((c) => [c[0], c[1]]));
const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const shiftMonth = (m, n) => { const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const cleanNum = (v) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

function Sheet({ title, onClose, children, testid }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-end justify-center" onClick={onClose}>
      <div className="bg-white rounded-t-[26px] w-full max-w-md px-4 pt-4 pb-3 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} data-testid={testid}>
        <h3 className="font-[Outfit] font-black text-xl mb-3">{title}</h3>
        {children}
      </div>
    </div>
  );
}

const toneCls = { warn: "bg-amber-50 border-amber-300", bad: "bg-red-50 border-red-300", good: "bg-emerald-50 border-emerald-300", "": "bg-white border-zinc-200" };

export default function Money() {
  const { t: tx } = useTranslation();
  const [month, setMonth] = useState(localToday().slice(0, 7));
  const [data, setData] = useState(null);
  const [goals, setGoals] = useState([]);
  const [err, setErr] = useState("");
  const [sheet, setSheet] = useState(null); // "entry" | "goal" | {addTo: goal}
  const [showWhy, setShowWhy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, g] = await Promise.all([api.get("/money/summary", { params: { month } }), api.get("/money/goals")]);
      setData(s.data); setGoals(g.data); setErr("");
    } catch (e) { setErr(formatApiError(e)); }
  }, [month]);
  useEffect(() => { setData(null); load(); }, [load]);

  const removeEntry = async (id) => {
    if (!window.confirm("Delete this entry?")) return;
    try { await api.delete(`/money/entries/${id}`); load(); } catch (e) { setErr(formatApiError(e)); }
  };
  const removeGoal = async (id) => {
    if (!window.confirm("Delete this goal?")) return;
    try { await api.delete(`/money/goals/${id}`); load(); } catch (e) { setErr(formatApiError(e)); }
  };

  const s = data?.summary;
  const byDay = {};
  (data?.entries || []).forEach((e) => { (byDay[e.date] = byDay[e.date] || []).push(e); });

  return (
    <div className="max-w-md mx-auto pb-24" data-testid="money-page">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label={tx("money.previous_month")} className="w-10 h-10 grid place-items-center rounded-full bg-zinc-100"><ChevronLeft className="w-5 h-5" /></button>
        <h1 className="flex-1 text-center font-[Outfit] font-black text-xl" data-testid="money-month">{monthLabel(month)}</h1>
        <button onClick={() => setMonth(shiftMonth(month, 1))} aria-label={tx("money.next_month")} className="w-10 h-10 grid place-items-center rounded-full bg-zinc-100"><ChevronRight className="w-5 h-5" /></button>
        <Link to="/calculators" data-testid="money-calculators" aria-label="Calculators" className="w-10 h-10 grid place-items-center rounded-full bg-zinc-100 text-[#FF6B35]"><Calculator className="w-5 h-5" /></Link>
      </div>

      {err && <div className="mb-2 text-[12.5px] text-red-700 bg-red-50 rounded-xl px-3 py-2">{err}</div>}
      {!data && !err && <div className="py-16 text-center text-zinc-500">{tx("money.loading_your_money")}</div>}

      {data && (
        <>
          <div className="rounded-3xl text-white p-4 bg-gradient-to-br from-[#2563EB] via-[#6366F1] to-[#EC4899]">
            <div className="grid grid-cols-3 text-center gap-2">
              <div><div className="text-[11px] font-semibold opacity-90">{tx("money.income")}</div><div className="font-[Outfit] font-black text-lg" data-testid="money-income">{fit(s.income)}</div></div>
              <div><div className="text-[11px] font-semibold opacity-90">{tx("money.spent")}</div><div className="font-[Outfit] font-black text-lg" data-testid="money-spent">{fit(s.spent)}</div></div>
              <div><div className="text-[11px] font-semibold opacity-90">{tx("money.left")}</div><div className="font-[Outfit] font-black text-lg" data-testid="money-left">{s.left < 0 ? "−" : ""}{fit(s.left)}</div></div>
            </div>
          </div>

          <IncomeCard hasIncome={s.has_income} month={month} onSaved={load} />

          <div className="mt-3 bg-white border border-zinc-200 rounded-[20px] p-3.5" data-testid="money-split">
            <p className="text-[11px] font-bold tracking-[.2em] uppercase text-zinc-500 mb-2">{tx("money.your_50_30_20_split")}</p>
            <div className="flex h-3.5 rounded-full overflow-hidden bg-zinc-100 mb-3">
              {Object.keys(BUCKET).map((k) => <div key={k} style={{ width: `${Math.min(100, s.pct[k])}%`, background: BUCKET[k].color }} />)}
            </div>
            {Object.keys(BUCKET).map((k) => {
              const b = BUCKET[k], p = s.pct[k], over = k !== "savings" ? p > b.target : p < b.target && s.has_income;
              return (
                <div key={k} className="flex items-center justify-between py-1.5 text-sm" data-testid={`split-${k}`}>
                  <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full" style={{ background: b.color }} /><b>{b.label}</b></span>
                  <span className="text-zinc-500">{inr(s.buckets[k])} · <b className={over ? "text-amber-600" : "text-emerald-700"}>{Math.round(p)}%</b> of {b.target}%</span>
                </div>
              );
            })}
          </div>

          <button onClick={() => setShowWhy((o) => !o)} aria-expanded={showWhy} data-testid="money-coach"
            className={`w-full text-left border rounded-2xl px-3 py-2.5 mt-3 ${toneCls[data.coach.tone]}`}>
            <span className="flex items-center gap-2 text-[13px]"><b className="font-[Outfit] flex-1">{data.coach.title}</b><ChevronDown className={`w-4 h-4 text-zinc-400 transition ${showWhy ? "rotate-180" : ""}`} /></span>
            {showWhy && <span className="block mt-1 text-[12.5px] leading-relaxed text-zinc-600">{data.coach.text}</span>}
          </button>

          {/* Entries */}
          <div className="mt-4">
            <p className="text-[11px] font-bold tracking-[.2em] uppercase text-zinc-500 mb-1.5 px-1">{tx("money.this_month")}</p>
            {data.entries.length === 0 && <p className="text-[13px] text-zinc-400 px-1">No entries yet</p>}
            {Object.keys(byDay).map((d) => (
              <div key={d} className="mb-2">
                <div className="text-[12px] font-bold text-zinc-400 px-1 mb-1">{dayLabel(d)}</div>
                <div className="bg-white border border-zinc-200 rounded-2xl px-3">
                  {byDay[d].map((e) => (
                    <div key={e.id} className="flex items-center gap-2 py-2.5 border-t first:border-t-0 border-zinc-100 text-sm" data-testid="money-entry">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: e.bucket ? BUCKET[e.bucket].color : "#10B981" }} />
                      <div className="flex-1 min-w-0"><b>{e.kind === "income" ? tx("money.income") : CAT_LABEL[e.category]}</b>{e.note && <div className="text-[12px] text-zinc-500 truncate">{e.note}</div>}</div>
                      <b className={e.kind === "income" ? "text-emerald-700" : ""}>{e.kind === "income" ? "+" : "−"}{inr(e.amount)}</b>
                      <button onClick={() => removeEntry(e.id)} aria-label={tx("money.delete_entry")} className="p-1.5 text-zinc-400"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Goals */}
      <div className="mt-6" data-testid="money-goals">
        <div className="flex items-center justify-between px-1 mb-2">
          <p className="text-[11px] font-bold tracking-[.2em] uppercase text-zinc-500">{tx("money.savings_goals")}</p>
          <button onClick={() => setSheet("goal")} data-testid="goal-new" className="text-[13px] font-extrabold text-[#FF6B35] flex items-center gap-1"><Plus className="w-4 h-4" />{tx("money.new_goal")}</button>
        </div>
        {goals.length === 0 && <p className="text-[13px] text-zinc-400 px-1">No goals yet</p>}
        {goals.map((g) => (
          <div key={g.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 mb-2.5" data-testid="goal-card">
            <div className="flex items-start justify-between gap-2">
              <div><b className="font-[Outfit] text-base">{g.name}</b><div className="text-[12.5px] text-zinc-500">{inr(g.saved)} of {inr(g.target)}</div></div>
              <button onClick={() => removeGoal(g.id)} aria-label={tx("money.delete_goal")} className="p-1.5 text-zinc-400"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="h-2.5 rounded-full bg-zinc-100 overflow-hidden my-2"><div className="h-full bg-emerald-500" style={{ width: `${g.pct}%` }} /></div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13px]" data-testid="goal-monthly">
                {g.done ? <b className="text-emerald-700">{tx("money.goal_reached")}</b>
                  : g.overdue ? <b className="text-amber-700">{tx("money.deadline_passed_v1_to_go", { v1: inr(g.left) })}</b>
                    : <>Save <b>{inr(g.monthly)}</b> a month for {g.months_left} {g.months_left === 1 ? "month" : "months"}</>}
              </div>
              {!g.done && <button onClick={() => setSheet({ addTo: g })} className="rounded-xl bg-emerald-50 text-emerald-700 font-[Outfit] font-extrabold text-[13px] px-3 py-1.5 flex items-center gap-1 shrink-0"><PiggyBank className="w-4 h-4" />{tx("money.add")}</button>}
            </div>
          </div>
        ))}
      </div>

      <button onClick={() => setSheet("entry")} data-testid="money-add" aria-label="Add entry"
        className="fixed right-4 bottom-[76px] lg:bottom-6 z-30 h-14 pl-4 pr-5 rounded-full bg-[#FF6B35] text-white font-[Outfit] font-black shadow-lg flex items-center gap-1.5 active:scale-95"><Plus className="w-5 h-5" />Add</button>

      {sheet === "entry" && <EntrySheet onClose={() => setSheet(null)} onSaved={(d) => { setSheet(null); if (d && d.slice(0, 7) !== month) setMonth(d.slice(0, 7)); else load(); }} />}
      {sheet === "goal" && <GoalSheet onClose={() => setSheet(null)} onSaved={() => { setSheet(null); load(); }} />}
      {sheet?.addTo && <AddSavedSheet goal={sheet.addTo} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); load(); }} />}
    </div>
  );
}

// Always-open, highlighted quick form for adding income.
function IncomeCard({ hasIncome, month, onSaved }) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const amt = parseFloat(amount);
  const save = async () => {
    if (!(amt > 0) || busy) return;
    setBusy(true); setErr("");
    const today = localToday();
    const date = today.slice(0, 7) === month ? today : month + "-01";
    try { await api.post("/money/entries", { kind: "income", amount: amt, category: null, note: "", date }); setAmount(""); await onSaved(); }
    catch (e) { setErr(formatApiError(e)); }
    setBusy(false);
  };
  return (
    <div className="mt-3 rounded-[20px] border-2 border-[#FF6B35] bg-[#FFF3EC] p-3.5 shadow-[0_0_0_4px_rgba(255,107,53,0.15)]" data-testid="money-income-card">
      <p className="font-[Outfit] font-black text-[15px] text-[#C2410C]">{hasIncome ? "Add more income" : "Add your income"}</p>
      <div className="flex gap-2 mt-2">
        <div className="flex-1 flex items-center bg-white border-2 border-[#FF6B35]/40 focus-within:border-[#FF6B35] rounded-2xl px-3">
          <span className="font-[Outfit] font-black text-lg text-zinc-400 mr-1">{symbolFor()}</span>
          <input value={amount} onChange={(e) => setAmount(cleanNum(e.target.value))} onKeyDown={(e) => e.key === "Enter" && save()} inputMode="decimal" placeholder="Pocket money, salary…"
            data-testid="income-amount" className="w-full py-2.5 font-[Outfit] font-black text-lg outline-none bg-transparent placeholder:text-sm placeholder:font-semibold" />
        </div>
        <button onClick={save} disabled={!(amt > 0) || busy} data-testid="income-save"
          className="rounded-2xl px-4 bg-[#FF6B35] text-white font-[Outfit] font-black disabled:opacity-50">Add</button>
      </div>
      {err && <p className="text-red-700 text-[12.5px] mt-1.5">{err}</p>}
    </div>
  );
}

function EntrySheet({ onClose, onSaved }) {
  const { t: tx } = useTranslation();
  const [kind, setKind] = useState("expense");
  const [amount, setAmount] = useState("");
  const [cat, setCat] = useState("food");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(localToday());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const amt = parseFloat(amount);
  const valid = amt > 0 && (kind === "income" || cat);
  const save = async () => {
    setBusy(true); setErr("");
    try {
      await api.post("/money/entries", { kind, amount: amt, category: kind === "expense" ? cat : null, note, date });
      onSaved(date);
    } catch (e) { setErr(formatApiError(e)); setBusy(false); }
  };
  return (
    <Sheet title="Add entry" onClose={onClose} testid="entry-sheet">
      <div className="grid grid-cols-2 gap-1 bg-zinc-100 rounded-2xl p-1 mb-3">
        {[["expense", "Money out"], ["income", "Money in"]].map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)} data-testid={`kind-${k}`} className={`py-2 rounded-xl text-[13px] font-bold ${kind === k ? "bg-white shadow text-[#FF6B35]" : "text-zinc-500"}`}>{l}</button>
        ))}
      </div>
      <label className="text-[12px] font-bold text-zinc-500">{tx("money.amount")}</label>
      <input value={amount} onChange={(e) => setAmount(cleanNum(e.target.value))} inputMode="decimal" placeholder="0" autoFocus data-testid="entry-amount"
        className="w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 font-[Outfit] font-black text-2xl mb-3 focus:border-[#FF6B35] outline-none" />
      {kind === "expense" && (
        <>
          {Object.keys(BUCKET).map((bk) => (
            <div key={bk} className="mb-2.5">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-zinc-500 mb-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: BUCKET[bk].color }} />{BUCKET[bk].label}</div>
              <div className="flex flex-wrap gap-2">
                {CATS.filter((c) => c[2] === bk).map(([id, label]) => (
                  <button key={id} onClick={() => setCat(id)} data-testid={`cat-${id}`}
                    className={`rounded-full border-2 px-3 py-1.5 text-[13px] font-bold ${cat === id ? "text-white" : "bg-white text-zinc-700 border-zinc-200"}`}
                    style={cat === id ? { background: BUCKET[bk].color, borderColor: BUCKET[bk].color } : {}}>{label}</button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
      <label className="text-[12px] font-bold text-zinc-500">{tx("money.note_optional")}</label>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder={kind === "income" ? "Pocket money, salary…" : "Lunch with friends…"}
        className="w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 mb-3 text-sm outline-none focus:border-[#FF6B35]" />
      <label className="text-[12px] font-bold text-zinc-500">{tx("money.date")}</label>
      <input type="date" value={date} max={localToday()} onChange={(e) => setDate(e.target.value || localToday())}
        className="w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 mb-3 text-sm outline-none focus:border-[#FF6B35]" />
      {err && <p className="text-red-700 text-[13px] mb-2">{err}</p>}
      <div className="sticky bottom-0 -mx-4 px-4 pt-2 pb-1 bg-white border-t border-zinc-100">
        <button onClick={save} disabled={!valid || busy} data-testid="entry-save" className="w-full rounded-2xl py-3.5 font-[Outfit] font-black text-base text-white bg-[#FF6B35] disabled:opacity-50">{tx("money.save")}</button>
        <button onClick={onClose} className="w-full rounded-2xl py-2.5 mt-1.5 bg-zinc-100 font-[Outfit] font-extrabold">{tx("money.cancel")}</button>
      </div>
    </Sheet>
  );
}

function GoalSheet({ onClose, onSaved }) {
  const { t: tx } = useTranslation();
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [months, setMonths] = useState("6");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const t = parseFloat(target) || 0, m = parseInt(months, 10) || 0, sv = parseFloat(saved) || 0;
  const monthly = m > 0 && t > sv ? (t - sv) / m : 0;
  const valid = name.trim() && t > 0 && m >= 1 && m <= 120 && sv <= t;
  const save = async () => {
    setBusy(true); setErr("");
    try { await api.post("/money/goals", { name, target: t, months: m, saved: sv }); onSaved(); }
    catch (e) { setErr(formatApiError(e)); setBusy(false); }
  };
  return (
    <Sheet title={tx("money.new_savings_goal")} onClose={onClose} testid="goal-sheet">
      <label className="text-[12px] font-bold text-zinc-500">{tx("money.what_are_you_saving_for")}</label>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={tx("money.new_phone_trip_laptop")} data-testid="goal-name" autoFocus
        className="w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 mb-3 text-sm outline-none focus:border-[#FF6B35]" />
      <label className="text-[12px] font-bold text-zinc-500">{tx("money.how_much_does_it_cost")}</label>
      <input value={target} onChange={(e) => setTarget(cleanNum(e.target.value))} inputMode="decimal" placeholder="50000" data-testid="goal-target"
        className="w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 mb-3 font-[Outfit] font-black text-xl outline-none focus:border-[#FF6B35]" />
      <label className="text-[12px] font-bold text-zinc-500">{tx("money.in_how_many_months")}</label>
      <div className="flex gap-2 my-2">
        {["3", "6", "12", "24"].map((x) => <button key={x} onClick={() => setMonths(x)} className={`border-2 rounded-[14px] px-3.5 py-2 font-[Outfit] font-extrabold text-sm ${months === x ? "border-[#FF6B35] bg-[#FF6B35]/10" : "border-zinc-200"}`}>{x}</button>)}
        <input value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" aria-label={tx("money.months")} data-testid="goal-months"
          className="w-16 border-2 border-zinc-200 rounded-[14px] px-2 text-center font-[Outfit] font-extrabold text-sm outline-none focus:border-[#FF6B35]" />
      </div>
      <label className="text-[12px] font-bold text-zinc-500">{tx("money.already_saved_optional")}</label>
      <input value={saved} onChange={(e) => setSaved(cleanNum(e.target.value))} inputMode="decimal" placeholder="0"
        className="w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 mb-3 text-sm outline-none focus:border-[#FF6B35]" />
      {monthly > 0 && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 mb-3 text-[13.5px]" data-testid="goal-preview">
          <b className="font-[Outfit] text-lg">{inr(monthly)}</b> a month for {m} months
        </div>
      )}
      {err && <p className="text-red-700 text-[13px] mb-2">{err}</p>}
      <button onClick={save} disabled={!valid || busy} data-testid="goal-save" className="w-full rounded-2xl py-3.5 font-[Outfit] font-black text-base text-white bg-[#FF6B35] disabled:opacity-50">{tx("money.create_goal")}</button>
      <button onClick={onClose} className="w-full rounded-2xl py-3 mt-2 bg-zinc-100 font-[Outfit] font-extrabold">{tx("money.cancel")}</button>
    </Sheet>
  );
}

function AddSavedSheet({ goal, onClose, onSaved }) {
  const { t: tx } = useTranslation();
  const [amount, setAmount] = useState(String(Math.round(goal.monthly) || ""));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const amt = parseFloat(amount);
  const save = async () => {
    setBusy(true); setErr("");
    try { await api.post(`/money/goals/${goal.id}/add`, { amount: amt }); onSaved(); }
    catch (e) { setErr(formatApiError(e)); setBusy(false); }
  };
  return (
    <Sheet title={`Add to ${goal.name}`} onClose={onClose} testid="addsaved-sheet">
      <p className="text-[13px] text-zinc-500 mb-2">{inr(goal.saved)} of {inr(goal.target)} saved</p>
      <input value={amount} onChange={(e) => setAmount(cleanNum(e.target.value))} inputMode="decimal" autoFocus data-testid="addsaved-amount"
        className="w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 mb-3 font-[Outfit] font-black text-2xl outline-none focus:border-[#FF6B35]" />
      {err && <p className="text-red-700 text-[13px] mb-2">{err}</p>}
      <button onClick={save} disabled={!(amt > 0) || busy} data-testid="addsaved-save" className="w-full rounded-2xl py-3.5 font-[Outfit] font-black text-base text-white bg-emerald-500 disabled:opacity-50">{tx("money.add_to_goal")}</button>
      <button onClick={onClose} className="w-full rounded-2xl py-3 mt-2 bg-zinc-100 font-[Outfit] font-extrabold">{tx("money.cancel")}</button>
    </Sheet>
  );
}
