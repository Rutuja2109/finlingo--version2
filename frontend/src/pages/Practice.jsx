import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, RefreshCw, Flame, Check, X } from "lucide-react";
import { api, formatApiError } from "@/lib/api";

// Practice trading, laid out like a real trading app: watchlist, stock page with a chart and Buy/Sell bar,
// holdings and orders. Prices are simulated and the money is practice money.
const TFS = [["1MIN", "1m"], ["5MIN", "5m"], ["15MIN", "15m"], ["30MIN", "30m"], ["1H", "1H"], ["1D", "1D"], ["1W", "1W"]];
const UP = "#10B981", DOWN = "#EF4444";
const inr = (n, d = 0) =>
  (n < 0 ? "−" : "") + "₹" + Math.abs(Number(n)).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (n, d = 0) => (n >= 0 ? "+" : "") + inr(n, d);
const pct = (n) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}%`;
const pdec = (p) => (p < 1000 ? 2 : 0);
const qty = (u) => (u < 1 ? u.toFixed(6) : u.toFixed(4));
const num = (v) => (v >= 1000 ? Math.round(v).toLocaleString("en-IN") : v.toFixed(1));
const tone = (n) => (n >= 0 ? "text-emerald-600" : "text-red-600");
const when = (t, tf) => {
  const d = new Date(t * 1000);
  const long = tf === "1D" || tf === "1W";
  const tm = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: long || tf === "1H" ? undefined : "2-digit", hour12: false });
  return long ? `${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${tm}` : tm;
};
const orderTime = (t) => new Date(t * 1000).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

function Spark({ data, up }) {
  const W = 64, H = 26;
  const mn = Math.min(...data), mx = Math.max(...data), r = mx - mn || 1;
  const d = data.map((v, i) => `${i ? "L" : "M"}${((i / (data.length - 1)) * W).toFixed(1)} ${(H - 2 - ((v - mn) / r) * (H - 4)).toFixed(1)}`).join("");
  return <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><path d={d} fill="none" stroke={up ? UP : DOWN} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

// Line chart you can drag across to read the price at any point, like a real app.
function PriceChart({ series, avg, hover, setHover }) {
  const W = 350, H = 230, pl = 4, pr = 56, pt = 12, pb = 10;
  const d = series.map((s) => s.p);
  if (d.length < 2) return <div className="h-[230px] grid place-items-center text-sm text-zinc-400">Loading chart…</div>;
  let mn = Math.min(...d), mx = Math.max(...d);
  if (mx === mn) { mx += 1; mn -= 1; }
  const minSpan = d[d.length - 1] * 0.005;
  if (mx - mn < minSpan) { const mid = (mx + mn) / 2; mx = mid + minSpan / 2; mn = mid - minSpan / 2; }
  const padv = (mx - mn) * 0.08; mn -= padv; mx += padv;
  const x = (i) => pl + ((W - pl - pr) * i) / (d.length - 1);
  const y = (v) => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
  const line = d.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const area = `${line}L${x(d.length - 1).toFixed(1)} ${H - pb}L${x(0).toFixed(1)} ${H - pb}Z`;
  const col = d[d.length - 1] >= d[0] ? UP : DOWN;
  const last = d[d.length - 1];
  const hi = hover == null ? null : Math.min(hover, d.length - 1);
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(d.length - 1, Math.round(((px - pl) / (W - pl - pr)) * (d.length - 1)))));
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Price chart" style={{ touchAction: "pan-y" }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); move(e); }} onPointerMove={(e) => (e.buttons || e.pointerType === "touch") && move(e)}
      onPointerUp={() => setHover(null)} onPointerCancel={() => setHover(null)} onPointerLeave={() => setHover(null)}>
      <defs>
        <linearGradient id="pt-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={col} stopOpacity=".22" /><stop offset="100%" stopColor={col} stopOpacity="0" /></linearGradient>
      </defs>
      {[0, 1, 2, 3].map((i) => {
        const v = mn + ((mx - mn) * i) / 3, yy = y(v);
        return (
          <g key={i}>
            <line x1={pl} x2={W - pr + 4} y1={yy} y2={yy} stroke="#f4f4f5" />
            <text x={W - pr + 8} y={yy + 4} fontSize="10.5" fill="#a1a1aa" fontWeight="600">{num(v)}</text>
          </g>
        );
      })}
      <line x1={pl} x2={W - pr + 4} y1={y(d[0])} y2={y(d[0])} stroke="#d4d4d8" strokeDasharray="3 4" />
      <path d={area} fill="url(#pt-area)" />
      <path d={line} fill="none" stroke={col} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {avg && avg > mn && avg < mx && (
        <g>
          <line x1={pl} x2={W - pr + 4} y1={y(avg)} y2={y(avg)} stroke="#18181b" strokeDasharray="5 4" />
          <rect x={W - pr + 2} y={y(avg) - 9} width={pr - 2} height="18" rx="5" fill="#18181b" />
          <text x={W - pr + 7} y={y(avg) + 4} fontSize="10" fill="#fff" fontWeight="800">Avg</text>
        </g>
      )}
      {hi == null ? (
        <g>
          <rect x={W - pr + 2} y={y(last) - 10} width={pr - 2} height="20" rx="6" fill={col} />
          <text x={W - pr + 7} y={y(last) + 4} fontSize="11" fill="#fff" fontWeight="800">{num(last)}</text>
          <circle cx={x(d.length - 1)} cy={y(last)} r="4" fill={col} />
        </g>
      ) : (
        <g>
          <line x1={x(hi)} x2={x(hi)} y1={pt} y2={H - pb} stroke="#71717a" strokeDasharray="3 3" />
          <circle cx={x(hi)} cy={y(d[hi])} r="5" fill="#fff" stroke={col} strokeWidth="2.5" />
        </g>
      )}
    </svg>
  );
}

function StockPage({ S, asset, tf, setTf, pos, series, onBack, onTrade }) {
  const [hover, setHover] = useState(null);
  const d = series.map((p) => p.p);
  const hi = hover != null && d.length ? Math.min(hover, d.length - 1) : null;
  const shown = hi != null ? d[hi] : asset.price;
  const base = d[0] ?? asset.price;
  const chg = shown - base, chgPct = base ? (chg / base) * 100 : 0;
  const lo = d.length ? Math.min(...d) : asset.price, high = d.length ? Math.max(...d) : asset.price;
  const at = high === lo ? 50 : ((asset.price - lo) / (high - lo)) * 100;
  const pnlPct = pos && pos.cost ? (pos.pnl / pos.cost) * 100 : 0;
  return (
    <div className="max-w-md mx-auto pb-44" data-testid="pt-detail">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={onBack} aria-label="Back to watchlist" data-testid="pt-back" className="w-10 h-10 -ml-2 grid place-items-center rounded-full active:bg-zinc-100"><ArrowLeft className="w-5 h-5" /></button>
        <div className="min-w-0">
          <div className="font-[Outfit] font-black text-lg leading-tight">{asset.short}</div>
          <div className="text-[12px] text-zinc-500 truncate">{asset.name}</div>
        </div>
      </div>

      <div className="px-1">
        <div className="font-[Outfit] font-black text-[32px] tracking-tight leading-none" data-testid="pt-price">{inr(shown, pdec(shown))}</div>
        <div className={`mt-1 text-[13.5px] font-bold ${tone(chg)}`}>
          {signed(chg, pdec(asset.price))} ({pct(chgPct)}) <span className="font-semibold text-zinc-400">{hi != null && series[hi] ? when(series[hi].t, tf) : "in this view"}</span>
        </div>
      </div>

      <div className="mt-2 -mx-1"><PriceChart series={series} avg={pos ? pos.cost / pos.units : null} hover={hover} setHover={setHover} /></div>
      <div className="flex justify-between mt-1 mb-4">
        {TFS.map(([k, label]) => (
          <button key={k} onClick={() => setTf(k)} data-t={k} className={`font-[Outfit] font-extrabold text-[12.5px] px-2.5 py-1.5 rounded-lg ${k === tf ? "bg-zinc-900 text-white" : "text-zinc-500"}`}>{label}</button>
        ))}
      </div>

      <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
        <div className="flex justify-between text-[12px] font-semibold text-zinc-500 mb-1.5"><span>Low {inr(lo, pdec(lo))}</span><span>High {inr(high, pdec(high))}</span></div>
        <div className="relative h-1.5 rounded-full bg-zinc-200">
          <span className="absolute top-1/2 w-3.5 h-3.5 -translate-y-1/2 rounded-full bg-zinc-900 border-2 border-white shadow" style={{ left: `calc(${at}% - 7px)` }} />
        </div>
        <div className="flex justify-between mt-3 text-[12.5px]">
          <div><div className="text-zinc-500">Open</div><b>{inr(base, pdec(base))}</b></div>
          <div className="text-center"><div className="text-zinc-500">Last</div><b>{inr(asset.price, pdec(asset.price))}</b></div>
          <div className="text-right"><div className="text-zinc-500">Day change</div><b className={tone(asset.change_pct)}>{pct(asset.change_pct)}</b></div>
        </div>
      </div>

      {pos && (
        <div className="mt-3 bg-white border border-zinc-200 rounded-2xl p-3.5" data-testid="pt-mypos">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold tracking-[.18em] uppercase text-zinc-500">Your position</span>
            <span className={`font-[Outfit] font-extrabold text-[13px] ${tone(pos.pnl)}`}>{signed(pos.pnl, 2)} ({pct(pnlPct)})</span>
          </div>
          <div className="grid grid-cols-3 gap-y-3 text-[12.5px]">
            <div><div className="text-zinc-500">Qty</div><b>{qty(pos.units)}</b></div>
            <div><div className="text-zinc-500">Avg price</div><b>{inr(pos.cost / pos.units, pdec(pos.cost / pos.units))}</b></div>
            <div className="text-right"><div className="text-zinc-500">Invested</div><b>{inr(pos.cost)}</b></div>
          </div>
        </div>
      )}

      <p className="mt-4 px-1 text-[12.5px] leading-relaxed text-zinc-500"><b className="text-zinc-700">About {asset.short}.</b> {asset.why}</p>

      <div className="fixed inset-x-0 bottom-[60px] lg:bottom-0 z-30 bg-white/95 backdrop-blur border-t border-zinc-200 px-4 py-2.5">
        <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
          <button data-testid="pt-sell" disabled={!pos} onClick={() => onTrade("sell")}
            className={`rounded-xl py-3 text-white font-[Outfit] font-black text-base ${pos ? "bg-red-500 active:scale-[.98]" : "bg-red-300"}`}>SELL</button>
          <button data-testid="pt-buy" onClick={() => onTrade("buy")} className="rounded-xl py-3 text-white font-[Outfit] font-black text-base bg-emerald-500 active:scale-[.98]">BUY</button>
        </div>
      </div>
    </div>
  );
}

function OrderSheet({ mode, asset, S, pos, onClose, onDone }) {
  const buy = mode === "buy";
  const [amt, setAmt] = useState(String(Math.max(S.min_buy, Math.min(10000, Math.floor(S.cash)))));
  const [sellPct, setSellPct] = useState(100);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const a = parseFloat(amt) || 0;
  const amount = buy ? a : ((pos?.value || 0) * sellPct) / 100;
  const units = amount / asset.price;
  const tooMuch = buy && a > S.cash + 1e-6, tooSmall = buy && a < S.min_buy;
  const go = async () => {
    setBusy(true); setErr("");
    try {
      const body = buy ? { asset: asset.id, side: "buy", amount: a } : { asset: asset.id, side: "sell", percent: sellPct };
      const { data } = await api.post("/practice/trade", body);
      onDone(data);
    } catch (e) { setErr(formatApiError(e)); setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-end justify-center" onClick={onClose}>
      <div className="bg-white rounded-t-[22px] w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()} data-testid="pt-sheet">
        <div className={`px-4 py-3 text-white flex items-center justify-between ${buy ? "bg-emerald-500" : "bg-red-500"}`}>
          <div><div className="font-[Outfit] font-black text-lg leading-tight">{buy ? "Buy" : "Sell"} {asset.short}</div><div className="text-[12px] opacity-90">Market order · {inr(asset.price, pdec(asset.price))}</div></div>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 grid place-items-center rounded-full bg-white/20"><X className="w-5 h-5" /></button>
        </div>
        <div className="px-4 pt-4 pb-5">
          {buy ? (
            <>
              <label className="text-[12px] font-bold text-zinc-500">Amount (₹)</label>
              <input value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1"))} inputMode="decimal" data-testid="pt-amount"
                className="w-full border-2 border-zinc-200 rounded-xl px-3 py-2.5 font-[Outfit] font-black text-2xl mt-1 outline-none focus:border-emerald-500" />
              <div className="flex gap-2 mt-2.5">
                {[5000, 10000, 25000, 50000].map((o) => <button key={o} onClick={() => setAmt(String(Math.min(o, Math.floor(S.cash))))} className="flex-1 border border-zinc-200 rounded-lg py-1.5 text-[12.5px] font-extrabold font-[Outfit]">{o >= 1000 ? `${o / 1000}k` : o}</button>)}
              </div>
            </>
          ) : (
            <>
              <label className="text-[12px] font-bold text-zinc-500">Quantity to sell</label>
              <div className="font-[Outfit] font-black text-2xl mt-1">{qty(units)} <span className="text-sm font-bold text-zinc-400">of {qty(pos?.units || 0)}</span></div>
              <div className="flex gap-2 mt-2.5">
                {[25, 50, 75, 100].map((o) => <button key={o} onClick={() => setSellPct(o)} className={`flex-1 border rounded-lg py-1.5 text-[12.5px] font-extrabold font-[Outfit] ${o === sellPct ? "border-red-500 bg-red-50 text-red-600" : "border-zinc-200"}`}>{o}%</button>)}
              </div>
            </>
          )}
          <div className="mt-4 rounded-xl bg-zinc-50 px-3 py-1 text-[13px]">
            <div className="flex justify-between py-2"><span className="text-zinc-500">Quantity</span><b>{qty(units)}</b></div>
            <div className="flex justify-between py-2 border-t border-zinc-200"><span className="text-zinc-500">{buy ? "Funds required" : "You receive"}</span><b>{inr(amount, 2)}</b></div>
            {buy && <div className="flex justify-between py-2 border-t border-zinc-200"><span className="text-zinc-500">Funds available</span><b>{inr(S.cash, 2)}</b></div>}
          </div>
          {tooMuch && <p className="text-red-600 text-[13px] mt-2">Not enough funds. You have {inr(S.cash)}.</p>}
          {tooSmall && !tooMuch && <p className="text-red-600 text-[13px] mt-2">Minimum order is {inr(S.min_buy)}.</p>}
          {err && <p className="text-red-600 text-[13px] mt-2">{err}</p>}
          <button id="pt-go" data-testid="pt-go" onClick={go} disabled={busy || tooMuch || tooSmall || (!buy && !pos)}
            className={`w-full mt-4 rounded-xl py-3.5 font-[Outfit] font-black text-base text-white disabled:opacity-50 ${buy ? "bg-emerald-500" : "bg-red-500"}`}>{buy ? "BUY" : "SELL"}</button>
        </div>
      </div>
    </div>
  );
}

export default function Practice() {
  const [S, setS] = useState(null);
  const [view, setView] = useState("watch");
  const [detail, setDetail] = useState(null);
  const [tf, setTf] = useState("1D");
  const [sheet, setSheet] = useState(null); // "buy" | "sell"
  const [toast, setToast] = useState(null);
  const [crashNote, setCrashNote] = useState(null);
  const [err, setErr] = useState("");
  const sel = detail || "nifty";
  const selRef = useRef(sel), tfRef = useRef(tf), inflight = useRef(false), seenResult = useRef(null);
  selRef.current = sel; tfRef.current = tf;

  const load = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const { data } = await api.get("/practice/state", { params: { asset: selRef.current, tf: tfRef.current } });
      setS(data); setErr("");
      const lr = data.last_result;
      if (lr && seenResult.current !== lr.at) {
        if (seenResult.current !== null || Date.now() - Date.parse(lr.at) < 60000) setCrashNote({ before: lr.before, after: lr.after });
        seenResult.current = lr.at;
      } else if (!lr && seenResult.current === null) seenResult.current = "";
    } catch (e) { setErr(formatApiError(e)); }
    inflight.current = false;
  }, []);

  const crashing = !!S?.scenario?.active;
  useEffect(() => {
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, crashing ? 700 : 1500);
    return () => clearInterval(iv);
  }, [load, crashing]);
  useEffect(() => { load(); }, [sel, tf, load]);
  useEffect(() => { if (!toast) return undefined; const id = setTimeout(() => setToast(null), 3500); return () => clearTimeout(id); }, [toast]);
  useEffect(() => { window.scrollTo?.(0, 0); }, [detail]);

  const onDone = (data) => {
    const { result, state } = data, asset = S.assets.find((x) => x.id === sel);
    setS((o) => ({ ...state, selected: o.selected }));
    setSheet(null);
    setToast({ side: result.side, text: `${result.side === "buy" ? "BUY" : "SELL"} ${asset.short} · ${inr(result.amount)}`, pnl: result.side === "sell" ? result.pnl : null });
    load();
  };
  const startCrash = async () => {
    try { const { data } = await api.post("/practice/scenario/start", { id: "crash" }); setS(data); setCrashNote(null); }
    catch (e) { setErr(formatApiError(e)); }
  };
  const resetAll = async () => {
    if (S && (S.positions.length || S.trades.length) && !window.confirm("Reset your practice money to ₹1,00,000 and clear your orders?")) return;
    const { data } = await api.post("/practice/reset");
    setS(data); setCrashNote(null); setDetail(null);
  };

  if (!S) return <div className="py-20 text-center text-zinc-500">{err || "Opening your practice account…"}</div>;

  const asset = S.assets.find((a) => a.id === sel);
  const pos = S.positions.find((p) => p.asset === sel);
  const series = S.selected.asset === sel ? S.selected.series : [];
  const invested = S.positions.reduce((s, p) => s + p.cost, 0);
  const current = S.positions.reduce((s, p) => s + p.value, 0);
  const pnlAll = S.total - S.start_cash;

  const body = detail && asset ? (
    <StockPage S={S} asset={asset} tf={tf} setTf={setTf} pos={pos} series={series} onBack={() => setDetail(null)} onTrade={setSheet} />
  ) : (
    <div className="max-w-md mx-auto pb-24" data-testid="practice-page">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-[Outfit] font-black text-2xl tracking-tight leading-tight">Practice</h1>
          <p className="text-[11px] font-bold tracking-[.14em] uppercase text-zinc-400">Practice money · simulated prices</p>
        </div>
        <button onClick={resetAll} data-testid="pt-reset" className="flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1.5 text-[12.5px] font-bold"><RefreshCw className="w-3.5 h-3.5" />Reset</button>
      </div>

      <div className="mt-3 bg-white border border-zinc-200 rounded-2xl p-4">
        <div className="text-[12px] font-semibold text-zinc-500">Total value</div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-[Outfit] font-black text-[28px] tracking-tight leading-tight" data-testid="pt-total">{inr(S.total)}</span>
          <span className={`text-[13px] font-bold ${tone(pnlAll)}`}>{signed(pnlAll)} ({pct((pnlAll / S.start_cash) * 100)})</span>
        </div>
        <div className="grid grid-cols-3 mt-3 pt-3 border-t border-zinc-100 text-[12.5px]">
          <div><div className="text-zinc-500">Funds</div><b data-testid="pt-cash">{inr(S.cash)}</b></div>
          <div className="text-center"><div className="text-zinc-500">Invested</div><b>{inr(invested)}</b></div>
          <div className="text-right"><div className="text-zinc-500">Current</div><b>{inr(current)}</b></div>
        </div>
      </div>

      {crashing && (
        <div className="mt-3 bg-zinc-900 text-white rounded-xl px-3 py-2 text-[13px] font-bold flex items-center gap-2" data-testid="pt-crash-banner">
          <Flame className="w-4 h-4 text-[#FF6B35]" /> Market crash replay · day {Math.min(10, Math.ceil((S.scenario.tick + 1) / 5))} of 10
        </div>
      )}
      {crashNote && !crashing && (
        <div className="mt-3 bg-amber-50 border border-amber-300 rounded-xl px-3 py-2.5 text-[13px] flex items-start gap-2" data-testid="pt-crash-note">
          <div className="flex-1"><b>Crash replay finished.</b> Portfolio {inr(crashNote.before)} → {inr(crashNote.after)} (<span className={tone(crashNote.after - crashNote.before)}>{signed(crashNote.after - crashNote.before)}</span>).</div>
          <button onClick={() => setCrashNote(null)} aria-label="Dismiss" className="text-zinc-400"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex border-b border-zinc-200 mt-4">
        {[["watch", "Watchlist"], ["hold", `Holdings${S.positions.length ? ` (${S.positions.length})` : ""}`], ["orders", "Orders"]].map(([v, label]) => (
          <button key={v} onClick={() => setView(v)} data-v={v}
            className={`flex-1 py-2.5 text-[13.5px] font-bold border-b-2 -mb-px ${view === v ? "border-[#FF6B35] text-zinc-900" : "border-transparent text-zinc-400"}`}>{label}</button>
        ))}
      </div>
      {err && <div className="mt-2 text-[12.5px] text-red-700 bg-red-50 rounded-xl px-3 py-2">{err}</div>}

      {view === "watch" && (
        <div>
          {S.assets.map((a) => {
            const held = S.positions.find((p) => p.asset === a.id);
            const up = a.change >= 0;
            return (
              <button key={a.id} onClick={() => { setDetail(a.id); }} data-testid={`pt-asset-${a.id}`}
                className="w-full flex items-center gap-3 py-3.5 border-b border-zinc-100 text-left active:bg-zinc-50">
                <div className="flex-1 min-w-0">
                  <div className="font-[Outfit] font-extrabold text-[15px] leading-tight flex items-center gap-1.5">{a.short}{held && <span className="text-[9.5px] font-black tracking-wide bg-zinc-900 text-white rounded px-1 py-0.5">HOLDING</span>}</div>
                  <div className="text-[12px] text-zinc-500 truncate">{a.name}</div>
                </div>
                <Spark data={a.spark} up={up} />
                <div className="text-right w-[104px]">
                  <div className={`font-[Outfit] font-extrabold text-[15px] ${up ? "text-emerald-600" : "text-red-600"}`}>{inr(a.price, pdec(a.price))}</div>
                  <div className="text-[12px] font-semibold text-zinc-500">{signed(a.change, pdec(a.price))} <span className={tone(a.change_pct)}>({pct(a.change_pct)})</span></div>
                </div>
              </button>
            );
          })}
          {!crashing && (
            <button onClick={startCrash} data-testid="pt-crash" className="mt-4 mx-auto flex items-center gap-1.5 text-[13px] font-bold text-zinc-500 border border-zinc-200 rounded-full px-3.5 py-2"><Flame className="w-4 h-4 text-red-500" />Replay a market crash</button>
          )}
        </div>
      )}

      {view === "hold" && (
        <div>
          {S.positions.length ? (
            <>
              <div className="grid grid-cols-3 py-3 text-[12.5px] border-b border-zinc-100">
                <div><div className="text-zinc-500">Invested</div><b>{inr(invested)}</b></div>
                <div className="text-center"><div className="text-zinc-500">Current</div><b>{inr(current)}</b></div>
                <div className="text-right"><div className="text-zinc-500">P&amp;L</div><b className={tone(current - invested)}>{signed(current - invested)}</b></div>
              </div>
              <div className="flex h-2 rounded-full overflow-hidden bg-zinc-100 my-3" aria-hidden="true">
                {[["cash", S.cash, "#d4d4d8"], ...S.positions.map((p) => [p.asset, p.value, S.assets.find((x) => x.id === p.asset).color])].map(([k, v, c]) => <div key={k} style={{ width: `${(v / S.total) * 100}%`, background: c }} />)}
              </div>
              {S.positions.map((p) => {
                const a = S.assets.find((x) => x.id === p.asset);
                return (
                  <button key={p.asset} onClick={() => setDetail(p.asset)} className="w-full flex items-center justify-between py-3.5 border-b border-zinc-100 text-left active:bg-zinc-50">
                    <div><div className="font-[Outfit] font-extrabold text-[15px]">{a.short}</div><div className="text-[12px] text-zinc-500">Qty {qty(p.units)} · Avg {inr(p.cost / p.units, pdec(p.cost / p.units))}</div></div>
                    <div className="text-right"><div className="font-[Outfit] font-extrabold text-[15px]">{inr(p.value)}</div><div className={`text-[12px] font-bold ${tone(p.pnl)}`}>{signed(p.pnl)} ({pct(p.cost ? (p.pnl / p.cost) * 100 : 0)})</div></div>
                  </button>
                );
              })}
            </>
          ) : (
            <div className="py-14 text-center text-zinc-500">
              <div className="font-[Outfit] font-extrabold text-zinc-800 mb-1">No holdings yet</div>
              <button onClick={() => setView("watch")} className="mt-2 text-[13px] font-bold text-[#FF6B35]">Go to watchlist</button>
            </div>
          )}
        </div>
      )}

      {view === "orders" && (
        <div>
          {S.trades.length ? S.trades.map((l, i) => (
            <div key={i} className="flex items-center gap-3 py-3 border-b border-zinc-100">
              <span className={`text-[11px] font-black rounded px-1.5 py-1 ${l.side === "buy" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{l.side === "buy" ? "BUY" : "SELL"}</span>
              <div className="flex-1 min-w-0">
                <div className="font-[Outfit] font-extrabold text-[14.5px]">{S.assets.find((x) => x.id === l.asset)?.short || l.name}</div>
                <div className="text-[12px] text-zinc-500">{orderTime(l.at)} · {inr(l.price, pdec(l.price))}</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-[14px]">{inr(l.amount)}</div>
                {l.side === "sell" ? <div className={`text-[12px] font-bold ${tone(l.pnl)}`}>P&amp;L {signed(l.pnl)}</div> : <div className="text-[11px] font-bold text-emerald-600">COMPLETE</div>}
              </div>
            </div>
          )) : <div className="py-14 text-center text-zinc-500 font-[Outfit] font-extrabold">No orders yet</div>}
        </div>
      )}
    </div>
  );

  return (
    <>
      {body}
      {sheet && asset && <OrderSheet mode={sheet} asset={asset} S={S} pos={pos} onClose={() => setSheet(null)} onDone={onDone} />}
      {toast && (
        <div className="fixed top-4 inset-x-4 z-[60] mx-auto max-w-sm bg-zinc-900 text-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-xl" role="status" data-testid="pt-toast">
          <span className="w-7 h-7 rounded-full bg-emerald-500 grid place-items-center shrink-0"><Check className="w-4 h-4" strokeWidth={3} /></span>
          <div className="text-sm"><div className="font-bold">Order executed</div><div className="text-white/80 text-[12.5px]">{toast.text}{toast.pnl != null && <> · P&amp;L <b className={toast.pnl >= 0 ? "text-emerald-400" : "text-red-400"}>{signed(toast.pnl)}</b></>}</div></div>
        </div>
      )}
    </>
  );
}
