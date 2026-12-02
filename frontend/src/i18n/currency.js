// Money shown in the learner's own currency instead of always rupees.
// The country comes from the device region (e.g. "pt-BR" -> BR); the learner can override it later.
const COUNTRY_CURRENCY = {
  IN: "INR", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", SG: "SGD", AE: "AED", SA: "SAR", EG: "EGP",
  PK: "PKR", BD: "BDT", ID: "IDR", JP: "JPY", CN: "CNY", RU: "RUB", BR: "BRL", PT: "EUR", ES: "EUR", FR: "EUR",
  DE: "EUR", IT: "EUR", NL: "EUR", MX: "MXN", AR: "ARS", CL: "CLP", CO: "COP", TR: "TRY", ZA: "ZAR", NG: "NGN", KE: "KES",
};

const KEY = "fl_country";

export function detectCountry() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved;
  } catch {
    /* ignore */
  }
  const loc = typeof navigator !== "undefined" ? navigator.language || "" : "";
  const m = loc.match(/[-_]([A-Za-z]{2})\b/);
  return (m ? m[1] : "IN").toUpperCase();
}

export function setCountry(code) {
  try {
    localStorage.setItem(KEY, String(code).toUpperCase());
  } catch {
    /* ignore */
  }
}

export const currencyFor = (country = detectCountry()) => COUNTRY_CURRENCY[country] || "USD";

// formatMoney(2500) -> "₹2,500" in India, "$2,500" in the US, "2.500 €" in Germany.
export function formatMoney(amount, { country, locale } = {}) {
  const loc = locale || (typeof navigator !== "undefined" ? navigator.language : "en");
  try {
    return new Intl.NumberFormat(loc, {
      style: "currency",
      currency: currencyFor(country),
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currencyFor(country)} ${Math.round(amount)}`;
  }
}

// Indian numbering groups by lakh and crore (1,00,000), everywhere else by thousand (100,000).
const NUMBER_LOCALE = { IN: "en-IN" };

const numberLocale = (country) => {
  if (NUMBER_LOCALE[country]) return NUMBER_LOCALE[country];
  return typeof navigator !== "undefined" ? navigator.language || "en" : "en";
};

// The bare symbol, pulled from Intl so we never keep our own table: "₹", "$", "€", "R$".
export function symbolFor(country = detectCountry()) {
  try {
    // The country's own locale, so each place gets its local sign (₦ rather than "NGN").
    return new Intl.NumberFormat(`en-${country}`, { style: "currency", currency: currencyFor(country), currencyDisplay: "narrowSymbol" })
      .formatToParts(1)
      .filter((p) => p.type === "currency")
      .map((p) => p.value)
      .join("") || "$";
  } catch {
    return "$";
  }
}

// A letter code such as "AED" needs a space before the number; a sign such as "€" does not.
const joinSym = (sym) => (/[A-Za-z]$/.test(sym) ? `${sym}\u00A0` : sym); // no-break space, so "Rp" never wraps away from its number

// money(1234) -> "₹1,234" in India, "$1,234" in the US. Amounts are the learner's own
// numbers (what they earn, spend or trade in the simulator), so nothing is converted:
// only the symbol and the grouping change.
export function money(amount, { country = detectCountry(), decimals = 0 } = {}) {
  const n = Number(amount) || 0;
  const body = Math.abs(n).toLocaleString(numberLocale(country), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${n < 0 ? "−" : ""}${joinSym(symbolFor(country))}${body}`;
}

// Short forms for charts and goal sliders: "₹1.16 Cr" in India, "$1.16M" elsewhere.
export function compactMoney(amount, { country = detectCountry(), units } = {}) {
  const n = Number(amount) || 0;
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  const sym = joinSym(symbolFor(country));
  const trim = (v) => v.toFixed(2).replace(/\.?0+$/, "");
  if (country === "IN") {
    const [lakh, crore] = units || ["L", "Cr"];
    if (a >= 1e7) return `${sign}${sym}${trim(a / 1e7)} ${crore}`;
    if (a >= 1e5) return `${sign}${sym}${trim(a / 1e5)} ${lakh}`;
  } else {
    if (a >= 1e9) return `${sign}${sym}${trim(a / 1e9)}B`;
    if (a >= 1e6) return `${sign}${sym}${trim(a / 1e6)}M`;
    if (a >= 1e4) return `${sign}${sym}${trim(a / 1e3)}K`;
  }
  return `${sign}${sym}${Math.round(a).toLocaleString(numberLocale(country))}`;
}
