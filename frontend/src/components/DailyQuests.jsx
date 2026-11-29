import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Newspaper, Zap, BookOpen, Star, Repeat, LineChart, Wallet, Gift, Check, Coins, ChevronRight, Flame } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "react-i18next";

// What each quest looks like and where "Go" takes the learner.
const META = {
  xp: { Icon: Zap, fg: "#F59E0B", to: "/courses" },
  lesson: { Icon: BookOpen, fg: "#2563EB", to: "/courses" },
  perfect: { Icon: Star, fg: "#D97706", to: "/courses" },
  revise: { Icon: Repeat, fg: "#10B981", to: "/revise" },
  explainer: { Icon: Newspaper, fg: "#F97316", to: "/explainer" },
  trade: { Icon: LineChart, fg: "#EC4899", to: "/practice" },
  log: { Icon: Wallet, fg: "#6366F1", to: "/money" },
};
const hm = (s) => `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;

// Progress ring for the daily XP goal, in the same orange-to-pink as the hero.
function Ring({ pct, children }) {
  const r = 24, c = 2 * Math.PI * r;
  return (
    <div className="relative w-16 h-16 shrink-0">
      <svg viewBox="0 0 60 60" className="w-16 h-16 -rotate-90">
        <defs>
          <linearGradient id="fl-goal-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF6B35" /><stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <circle cx="30" cy="30" r={r} fill="none" stroke="#F4F4F5" strokeWidth="6" />
        <circle cx="30" cy="30" r={r} fill="none" stroke="url(#fl-goal-ring)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: "stroke-dashoffset .7s" }} data-testid="daily-progress-bar" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

// "Today's goals": the daily XP goal on top, then three small quests that pay coins, then a bonus chest for finishing all three.
// One card, so learners see one list of things to do today instead of two competing goals.
export default function DailyQuests({ todayXp = 0, dailyGoal = 20, goalMinutes = 5, onChangeGoal }) {
  const { t } = useTranslation();
  const { refreshStats } = useAuth();
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setD((await api.get("/quests/today")).data); } catch { /* quests are optional; the XP goal still shows */ }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (call, text) => {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await call();
      setMsg(text(data));
      setTimeout(() => setMsg(""), 2500);
      await Promise.all([load(), refreshStats?.()]);
      window.dispatchEvent(new Event("fl-quests-changed"));
    } catch (e) { setMsg(formatApiError(e)); setTimeout(() => setMsg(""), 3000); }
    setBusy(false);
  };

  const xp = Math.min(todayXp, dailyGoal);
  const goalPct = Math.min(100, Math.round((todayXp / Math.max(1, dailyGoal)) * 100));
  const goalDone = todayXp >= dailyGoal;
  const quests = d?.quests || [];
  const total = quests.length || 3;
  const claimed = d?.claimed_count || 0;

  return (
    <section id="quests" className="mb-6 scroll-mt-20" data-testid="daily-quests">
      <div className="bg-white border border-zinc-200 rounded-3xl overflow-hidden">
        {/* Header */}
        <div className="px-4 pt-4 flex items-baseline justify-between gap-3">
          <h2 className="font-[Outfit] font-black text-[20px] tracking-tight" data-testid="quests-headline">{t("dailyQuests.todays_goals")}</h2>
          {d && <span className="text-[12px] font-semibold text-zinc-500 shrink-0">{t("dailyQuests.new_goals_in", { time: hm(d.resets_in_seconds) })}</span>}
        </div>

        {/* 1. Daily XP goal */}
        <div className="p-4 flex items-center gap-4" data-testid="daily-goal">
          <Ring pct={goalPct}>
            {goalDone ? <Check className="w-6 h-6 text-[#FF6B35]" strokeWidth={3} /> : <Flame className="w-6 h-6 text-[#FF6B35]" fill="currentColor" />}
          </Ring>
          <div className="flex-1 min-w-0">
            <p className="font-[Outfit] font-extrabold text-[16px] leading-tight">
              {goalDone ? t("dailyQuests.goal_reached") : t("dailyQuests.earn_xp_today", { xp: dailyGoal })}
            </p>
            <p className="text-[13px] text-zinc-600 mt-0.5"><span className="font-bold text-zinc-900 tabular-nums">{xp} / {dailyGoal} XP</span> · {t("dailyQuests.xp_comes_from_lessons")}</p>
            {onChangeGoal && (
              <button onClick={onChangeGoal} data-testid="change-goal" className="text-[12px] font-bold text-[#FF6B35] mt-1">
                {t("dailyQuests.min_a_day_change", { minutes: goalMinutes })}
              </button>
            )}
          </div>
        </div>

        {/* 2. Quests */}
        {d && (
          <>
            <div className="mx-4 pt-3 border-t border-zinc-100 flex items-center justify-between">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-zinc-500">{t("dailyQuests.quests_label")}</p>
              <p className="text-[12px] font-semibold text-zinc-500 flex items-center gap-1"><Coins className="w-3.5 h-3.5 text-amber-500" />{t("dailyQuests.coins_each", { coins: quests[0]?.reward ?? 5 })}</p>
            </div>
            <ul className="px-4 pb-1">
              {quests.map((q) => {
                const m = META[q.id] || META.lesson;
                const go = !q.done && m.to;
                const Row = go ? Link : "div";
                return (
                  <li key={q.id} data-testid={`quest-${q.id}`}>
                    <Row {...(go ? { to: m.to } : {})} className={`flex items-center gap-3 py-3 ${go ? "active:opacity-70" : ""}`}>
                      <span className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${q.claimed ? "bg-emerald-500 text-white" : ""}`}
                        style={q.claimed ? undefined : { background: `${m.fg}1A`, color: m.fg }}>
                        {q.claimed ? <Check className="w-5 h-5" strokeWidth={3} /> : <m.Icon className="w-5 h-5" />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className={`block font-[Outfit] font-bold text-[15px] leading-snug ${q.claimed ? "text-zinc-400 line-through decoration-zinc-300" : "text-zinc-900"}`}>{q.title}</span>
                        {q.goal > 1 && !q.done && (
                          <span className="flex items-center gap-2 mt-1">
                            <span className="h-1.5 flex-1 max-w-[120px] rounded-full bg-zinc-100 overflow-hidden">
                              <span className="block h-full rounded-full" style={{ width: `${Math.round((q.progress / q.goal) * 100)}%`, background: m.fg }} />
                            </span>
                            <span className="text-[12px] text-zinc-500 tabular-nums">{q.progress} / {q.goal}</span>
                          </span>
                        )}
                        {q.done && !q.claimed && <span className="block text-[12px] font-semibold text-emerald-600 mt-0.5">{t("dailyQuests.done_collect")}</span>}
                      </span>
                      {q.claimed ? (
                        <span className="text-[12px] font-bold text-emerald-600 shrink-0" aria-label={t("dailyQuests.claimed")}>+{q.reward}</span>
                      ) : q.done ? (
                        <button onClick={(e) => { e.preventDefault(); act(() => api.post("/quests/claim", { id: q.id }), (r) => t("dailyQuests.toast_coins", { coins: r.coins })); }}
                          disabled={busy} data-testid={`claim-${q.id}`}
                          className="rounded-xl bg-[#FF6B35] text-white font-[Outfit] font-extrabold text-[13px] px-3.5 py-2 shrink-0 active:scale-95 shadow-sm flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" />{t("dailyQuests.collect_coins", { coins: q.reward })}
                        </button>
                      ) : (
                        <span className="flex items-center gap-0.5 rounded-full bg-zinc-100 pl-2.5 pr-1.5 py-1 text-[12px] font-extrabold font-[Outfit] text-zinc-700 shrink-0">
                          {t("dailyQuests.go")}<ChevronRight className="w-4 h-4" />
                        </span>
                      )}
                    </Row>
                  </li>
                );
              })}
            </ul>

            {/* 3. Bonus chest */}
            <div className="mx-3 mb-3 rounded-2xl p-3 flex items-center gap-3" data-testid="quest-chest"
              style={{ background: d.chest.opened ? "#ECFDF5" : "#FFF7ED" }}>
              <span className="w-10 h-10 rounded-xl grid place-items-center shrink-0 bg-white" style={{ color: d.chest.opened ? "#10B981" : "#FF6B35" }}><Gift className="w-5 h-5" /></span>
              <div className="flex-1 min-w-0">
                <div className="font-[Outfit] font-extrabold text-[14px] leading-tight">
                  {d.chest.opened ? t("dailyQuests.chest_opened", { coins: d.chest.reward }) : t("dailyQuests.bonus_chest", { coins: d.chest.reward })}
                </div>
                {!d.chest.opened && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="flex gap-1">
                      {Array.from({ length: total }).map((_, i) => (
                        <span key={i} className={`h-1.5 w-6 rounded-full ${i < claimed ? "bg-[#FF6B35]" : "bg-[#FFD7C2]"}`} />
                      ))}
                    </span>
                    <span className="text-[12px] text-zinc-600">{d.chest.ready ? t("dailyQuests.chest_ready") : t("dailyQuests.chest_progress", { n: claimed, total })}</span>
                  </div>
                )}
              </div>
              {d.chest.ready && (
                <button onClick={() => act(() => api.post("/quests/chest"), (r) => t("dailyQuests.toast_chest", { coins: r.coins }))} disabled={busy} data-testid="open-chest"
                  className="rounded-xl bg-[#FF6B35] text-white font-[Outfit] font-extrabold text-[13px] px-3.5 py-2 active:scale-95 shadow-sm">{t("dailyQuests.open")}</button>
              )}
              {d.chest.opened && <Check className="w-5 h-5 text-emerald-500" strokeWidth={3} />}
            </div>
          </>
        )}
      </div>

      {msg && <div className="fixed bottom-24 inset-x-4 z-50 mx-auto max-w-sm bg-zinc-900 text-white text-center rounded-2xl py-3 font-bold text-sm" role="status" data-testid="quest-toast">{msg}</div>}
    </section>
  );
}
