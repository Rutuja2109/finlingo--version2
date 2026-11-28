import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { api, formatApiError } from "@/lib/api";
import { requestNotificationPermission, scheduleReminders, cancelReminders, scheduleTrialReminders, cancelTrialReminders } from "@/lib/notifications";
import { restore, isNative } from "@/lib/billing";
import { identifyUser, trackLogin, trackSignUp } from "@/lib/firebase";

const AuthContext = createContext(null);

// The last known session, kept on the device so the app can open straight into the dashboard
// while the server is still waking up. Only a real 401 clears it (see loadMe).
const readCache = (key) => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
const hasAuthToken = () => { try { return !!localStorage.getItem("fl_token"); } catch { return false; } };

export function AuthProvider({ children }) {
  // null = still deciding, false = logged out. A cached session lets us decide at once, so a
  // sleeping server no longer holds the learner on a "Loading..." screen for up to a minute.
  const [user, setUser] = useState(() => {
    if (!hasAuthToken()) return false;   // nobody signed in: straight to the login screen
    return readCache("fl_user") || null; // signed in before: straight to their dashboard
  });
  const [stats, setStatsValue] = useState(() => readCache("fl_stats"));
  // Every write to stats is cached, wherever it comes from (lessons award XP through this too).
  const setStats = useCallback((next) => {
    setStatsValue((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      try {
        if (value) localStorage.setItem("fl_stats", JSON.stringify(value));
        else localStorage.removeItem("fl_stats");
      } catch { /* ignore */ }
      return value;
    });
  }, []);
  // Pro status from the server. The last known value is kept so tabs open instantly; it is refreshed in the background.
  const [sub, setSub] = useState(() => { try { return JSON.parse(localStorage.getItem("fl_sub") || "null"); } catch { return null; } });
  const saveSub = (d) => { try { localStorage.setItem("fl_sub", JSON.stringify(d)); } catch { /* ignore */ } };
  const [subFailed, setSubFailed] = useState(false);

  // Reminders are scheduled one after another (never two at once) and re-planned whenever the learner's day changes,
  // so practising today cancels today's nudges.
  const queue = useRef(Promise.resolve());
  const lastPlan = useRef("");
  const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const syncReminders = useCallback((s, force = false) => {
    if (!s) return;
    const practiced = s.last_active_date === localDay();
    const key = `${localDay()}|${s.streak_days || 0}|${practiced}`;
    if (!force && key === lastPlan.current) return;
    lastPlan.current = key;
    queue.current = queue.current.then(() => scheduleReminders(s.streak_days || 0, 8, practiced)).catch(() => {});
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const { data } = await api.get("/stats/me");
      setStats(data);
      return data;
    } catch (e) {
      return null;
    }
  }, []);

  // Heads-ups before the free trial ends; removed as soon as the learner subscribes.
  const syncTrialReminders = useCallback((d) => {
    try {
      if (!d || localStorage.getItem("fl_notif") !== "granted") return;
      if (d.trial?.active && !d.admin) scheduleTrialReminders(d.trial.ends_at);
      else cancelTrialReminders();
    } catch { /* reminders are optional */ }
  }, []);

  const refreshSub = useCallback(async () => {
    try {
      let { data } = await api.get("/subscription/status");
      // Not Pro here but Google may already know a purchase (new phone, reinstall, failed earlier check).
      if (!data.pro && !data.admin && isNative() && data.billing_ready) {
        try { if (await restore(data.product_id)) data = (await api.get("/subscription/status")).data; } catch { /* ignore */ }
      }
      setSub(data);
      saveSub(data);
      setSubFailed(false);
      syncTrialReminders(data);
      return data;
    } catch { setSubFailed(true); return null; }
  }, [syncTrialReminders]);

  // Practising (or a new day) changes which reminders still make sense.
  useEffect(() => {
    try {
      if (stats && user && localStorage.getItem("fl_notif") === "granted") syncReminders(stats);
    } catch {
      // storage unavailable: skip
    }
  }, [stats, user, syncReminders]);

  const reminderPermission = useCallback(async (s) => {
    try {
      const granted = await requestNotificationPermission();
      if (granted) {
        try { localStorage.setItem("fl_notif", "granted"); } catch { /* ignore */ }
        syncReminders(s, true);
      }
    } catch {
      // reminders are optional; never let them break the session
    }
  }, [syncReminders]);

  const loadMe = useCallback(async (silent = false) => {
    // silent: a cached session is already on screen, so this refresh must not raise the
    // "waking up" banner over a dashboard the learner can already use.
    const opts = silent ? { skipSlow: true } : undefined;
    try {
      // Three requests at once instead of one after another (each round trip to the server costs about half a second).
      const [me, s, plan] = await Promise.all([api.get("/auth/me", opts), api.get("/stats/me", opts), api.get("/subscription/status", opts).catch(() => null)]);
      const data = me.data;
      setUser(data);
      try { localStorage.setItem("fl_user", JSON.stringify(data)); } catch { /* ignore */ }
      setStats(s.data);
      if (plan) {
        setSub(plan.data); saveSub(plan.data); setSubFailed(false);
        syncTrialReminders(plan.data);
        if (!plan.data.pro && !plan.data.admin && plan.data.billing_ready) refreshSub(); // may find a purchase Google already knows
      } else {
        refreshSub();
      }
      identifyUser(data.id, data.name, data.email);
      await reminderPermission(s.data);
    } catch (e) {
      // Only a 401 means the login is really gone. A sleeping server, no signal or a slow network must NOT sign the learner out.
      const status = e?.response?.status;
      let cached = null;
      try { cached = JSON.parse(localStorage.getItem("fl_user") || "null"); } catch { /* ignore */ }
      const hasToken = (() => { try { return !!localStorage.getItem("fl_token"); } catch { return false; } })();
      if (status !== 401 && hasToken && cached) {
        setUser(cached);
        try { const sub = JSON.parse(localStorage.getItem("fl_sub") || "null"); if (sub) setSub(sub); } catch { /* ignore */ }
        setTimeout(() => loadMe(true), 20000); // try again in a moment, quietly
        return;
      }
      setUser(false);
      setStats(null);
      setSub(null);
      try { localStorage.removeItem("fl_sub"); localStorage.removeItem("fl_user"); if (status === 401) localStorage.removeItem("fl_token"); } catch { /* ignore */ }
    }
  }, [reminderPermission, refreshSub, syncTrialReminders]);

  // Nothing on screen is waiting on this first refresh: either a cached session is already
  // showing, or the login screen is. So it happens quietly, with no "waking up" banner.
  const quietLaunch = useRef(user !== null);
  useEffect(() => {
    loadMe(quietLaunch.current);
  }, [loadMe]);

  const login = async (email, password) => {
    try {
      const { data } = await api.post("/auth/login", { email, password });
      if (data.access_token) localStorage.setItem("fl_token", data.access_token);
      try { localStorage.setItem("fl_user", JSON.stringify(data)); } catch { /* ignore */ }
      setUser(data);
      const st = await refreshStats();
      refreshSub();
      identifyUser(data.id, data.name, data.email);
      trackLogin("email");
      await reminderPermission(st);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: formatApiError(e) };
    }
  };

  // Sign in (or sign up) with a Google ID token. The server verifies it and returns our own login.
  const loginWithGoogle = async (idToken) => {
    try {
      const { data } = await api.post("/auth/google", { id_token: idToken });
      if (data.access_token) localStorage.setItem("fl_token", data.access_token);
      try { localStorage.setItem("fl_user", JSON.stringify(data)); } catch { /* ignore */ }
      setUser(data);
      const st = await refreshStats();
      refreshSub();
      identifyUser(data.id, data.name, data.email);
      if (data.new_account) trackSignUp("google"); else trackLogin("google");
      await reminderPermission(st);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: formatApiError(e) };
    }
  };

  const register = async (email, password, name) => {
    try {
      const { data } = await api.post("/auth/register", { email, password, name });
      if (data.access_token) localStorage.setItem("fl_token", data.access_token);
      try { localStorage.setItem("fl_user", JSON.stringify(data)); } catch { /* ignore */ }
      setUser(data);
      await refreshStats();
      refreshSub();
      identifyUser(data.id, data.name, data.email);
      trackSignUp("email");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: formatApiError(e) };
    }
  };

  const logout = () => {
    try { localStorage.removeItem("fl_notif"); } catch { /* ignore */ }
    lastPlan.current = "";
    cancelReminders().catch(() => {});
    api.post("/auth/logout").catch(() => {});
    localStorage.removeItem("fl_token");
    setUser(false);
    setStats(null);
    setSub(null);
    try { localStorage.removeItem("fl_sub"); localStorage.removeItem("fl_user"); } catch { /* ignore */ }
  };

  const deleteAccount = async (password) => {
    try {
      await api.delete("/auth/account", { data: { password } });
      cancelReminders().catch(() => {});
      localStorage.removeItem("fl_token");
      setUser(false);
      setStats(null);
      setSub(null);
      try { localStorage.removeItem("fl_sub"); localStorage.removeItem("fl_user"); } catch { /* ignore */ }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: formatApiError(e) };
    }
  };

  return (
    <AuthContext.Provider value={{ user, stats, sub, subFailed, isPro: !!(sub && sub.pro), refreshSub, login, loginWithGoogle, register, logout, deleteAccount,refreshStats, setStats, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
