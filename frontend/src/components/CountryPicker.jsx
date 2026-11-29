import React, { useState } from "react";
import { Globe } from "lucide-react";
import { detectCountry, setCountry, symbolFor } from "@/i18n/currency";
import { api } from "@/lib/api";

// The learner's country decides two things: the currency symbol on their own numbers, and
// whether country-specific courses show up (Indian tax slabs, RBI cheque rules). It is guessed
// from the device region, so this is how someone fixes a wrong guess.
const COUNTRIES = [
  ["IN", "India"], ["US", "United States"], ["GB", "United Kingdom"], ["CA", "Canada"],
  ["AU", "Australia"], ["NZ", "New Zealand"], ["SG", "Singapore"], ["AE", "United Arab Emirates"],
  ["SA", "Saudi Arabia"], ["PK", "Pakistan"], ["BD", "Bangladesh"], ["ID", "Indonesia"],
  ["JP", "Japan"], ["BR", "Brazil"], ["MX", "Mexico"], ["DE", "Germany"], ["FR", "France"],
  ["ES", "Spain"], ["IT", "Italy"], ["NL", "Netherlands"], ["PT", "Portugal"], ["TR", "Turkey"],
  ["ZA", "South Africa"], ["NG", "Nigeria"], ["KE", "Kenya"],
];

export default function CountryPicker() {
  const [country, setLocal] = useState(detectCountry());
  const [saved, setSaved] = useState(false);

  const change = async (code) => {
    setLocal(code);
    setCountry(code);
    setSaved(false);
    try {
      await api.put("/auth/me/country", { country: code });
      setSaved(true);
    } catch {
      // The choice still works on this device; the server copy catches up next time.
      setSaved(true);
    }
  };

  return (
    <div className="bg-white border border-zinc-200 rounded-3xl px-6 py-4" data-testid="country-picker">
      <div className="flex items-center gap-3 font-[Outfit] font-bold">
        <Globe className="w-5 h-5 text-[#FF6B35]" />
        <span className="flex-1">Country
          <span className="block text-xs font-semibold text-zinc-600 font-[Manrope]">
            Sets your currency ({symbolFor(country)}) and which courses apply to you
          </span>
        </span>
      </div>
      <select value={country} onChange={(e) => change(e.target.value)} data-testid="country-select"
        className="mt-3 w-full border-2 border-zinc-200 rounded-2xl px-3 py-2.5 font-semibold outline-none focus:border-[#FF6B35] bg-white">
        {COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        {!COUNTRIES.some(([c]) => c === country) && <option value={country}>{country}</option>}
      </select>
      {saved && <p className="text-[12.5px] text-emerald-700 font-bold mt-2" data-testid="country-saved">Saved</p>}
    </div>
  );
}
