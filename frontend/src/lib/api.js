import axios from "axios";
import { detectCountry } from "@/i18n/currency";

const DEFAULT_BACKEND_URL = "https://finlingo-api.onrender.com";
const BASE = (process.env.REACT_APP_BACKEND_URL || DEFAULT_BACKEND_URL).replace(/\/+$/, "");
export const API = `${BASE}/api`;
export const PRIVACY_URL = `${BASE}/privacy`;
export const TERMS_URL = `${BASE}/terms`;
export const DELETE_INFO_URL = `${BASE}/delete-account`;

export const api = axios.create({
  baseURL: API,
  withCredentials: false,
  headers: { "Content-Type": "application/json" },
  timeout: 90000, // a sleeping free-tier server can take about a minute to wake
});

// Tell the UI when a request has been pending a while, so it can show a "waking up" message.
// A request sent with `skipSlow: true` never raises the banner: it is a background refresh behind
// a screen the learner can already use.
let pending = 0;
let slowTimer = null;
const emitSlow = (slow) => window.dispatchEvent(new CustomEvent("fl:slow", { detail: slow }));
const requestStarted = (silent) => {
  pending += 1;
  if (!silent && !slowTimer) slowTimer = setTimeout(() => emitSlow(true), 4000);
};
const requestEnded = () => {
  pending = Math.max(0, pending - 1);
  if (pending === 0) {
    clearTimeout(slowTimer);
    slowTimer = null;
    emitSlow(false);
  }
};

// Attach bearer token if available (fallback to cookies if blocked)
api.interceptors.request.use((config) => {
  requestStarted(config.skipSlow);
  const token = localStorage.getItem("fl_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Lets the server count days (streak, daily goal) on the learner's own clock.
  config.headers["X-TZ-Offset"] = String(new Date().getTimezoneOffset());
  // Which language the lessons should come back in (the server keeps English where a lesson is not translated yet).
  try { config.headers["X-Lang"] = localStorage.getItem("fl_lang") || "en"; } catch { /* ignore */ }
  // Where the learner is: decides their currency symbol and hides courses that only apply elsewhere
  // (Indian tax slabs, RBI cheque rules). Unknown is fine; the server then shows everything.
  try { config.headers["X-Country"] = detectCountry(); } catch { /* ignore */ }
  return config;
}, (error) => { requestEnded(); return Promise.reject(error); });

api.interceptors.response.use(
  (res) => {
    requestEnded();
    // The server renews a login that is getting old; keep the fresh one so the learner stays signed in.
    const fresh = res.headers && res.headers["x-new-token"];
    if (fresh) { try { localStorage.setItem("fl_token", fresh); } catch { /* ignore */ } }
    return res;
  },
  (error) => { requestEnded(); return Promise.reject(error); },
);

// The free server sleeps after 15 minutes without traffic and takes about a minute to wake.
// Poke it the moment the app opens, so the waking happens while the learner is still looking at
// the first screen rather than after they tap something. Fire and forget: no interceptors, no
// banner, and a failure here changes nothing (the next real request wakes the server instead).
let warmed = false;
export function warmUp() {
  if (warmed) return;
  warmed = true;
  try {
    fetch(`${API}/health`, { method: "GET", cache: "no-store" }).catch(() => {});
  } catch {
    // no fetch or no network yet: nothing to do
  }
}

export function formatApiError(err) {
  const d = err?.response?.data?.detail;
  if (d == null) return err?.message || "Something went wrong.";
  if (typeof d === "string") return d;
  if (Array.isArray(d))
    return d.map((e) => (e?.msg ? e.msg : JSON.stringify(e))).join(" ");
  return String(d);
}
