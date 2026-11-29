import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Link } from "react-router-dom";
import { LogOut, Trash2, Shield, Award, Crown } from "lucide-react";
import { PRIVACY_URL, TERMS_URL } from "@/lib/api";
import LanguagePicker from "@/components/LanguagePicker";
import CountryPicker from "@/components/CountryPicker";
import { useTranslation } from "react-i18next";

export default function Account() {
  const { t } = useTranslation();
  const { user, logout, deleteAccount, sub, isPro } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const onDelete = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    const res = await deleteAccount(password);
    setBusy(false);
    if (res.ok) window.location.replace("/login");
    else setErr(res.error);
  };

  return (
    <div className="max-w-xl mx-auto pb-24">
      <h1 className="font-[Outfit] font-black text-3xl tracking-tight mb-6">{t("account.account")}</h1>

      <Link to="/achievements" data-testid="account-awards" className="flex items-center gap-3 bg-white border border-zinc-200 rounded-3xl px-6 py-4 mb-4 font-[Outfit] font-bold">
        <Award className="w-5 h-5 text-[#FF6B35]" /> {t("account.your_awards")} </Link>

      {user?.role === "admin" && (
        <Link to="/admin" data-testid="account-admin" className="flex items-center gap-3 bg-zinc-900 text-white rounded-3xl px-6 py-4 mb-4 font-[Outfit] font-bold">
          <Shield className="w-5 h-5 text-[#FF6B35]" /> {t("account.admin_tools_give_pro_ai_lab")} </Link>
      )}

      {/* Off until native speakers have checked the translations. Turn on with REACT_APP_SHOW_LANGUAGE_PICKER=1 when building. */}
      {process.env.REACT_APP_SHOW_LANGUAGE_PICKER === "1" && <div className="mb-4"><LanguagePicker /></div>}

      <div className="mb-4"><CountryPicker /></div>

      <Link to="/pro" data-testid="account-plan" className="flex items-center gap-3 bg-amber-50 border-2 border-amber-300 rounded-3xl px-6 py-4 mb-4 font-[Outfit] font-bold">
        <Crown className="w-5 h-5 text-amber-600" />
        <span className="flex-1">{isPro ? t("account.finlearn_pro") : t("account.free_plan")}<span className="block text-xs font-semibold text-zinc-600 font-[Manrope]">{isPro ? (sub?.admin ? t("account.admin_access") : sub?.until ? `Active until ${new Date(sub.until).toLocaleDateString()}` : t("account.active")) : t("account.one_plan_every_feature_49_a")}</span></span>
      </Link>

      <div className="bg-white border border-zinc-200 rounded-3xl p-6 mb-4">
        <p className="uppercase tracking-[0.2em] text-xs font-bold text-zinc-500 mb-1">{t("account.signed_in_as")}</p>
        <p className="font-[Outfit] font-bold text-xl">{user?.name}</p>
        <p className="text-sm text-zinc-500">{user?.email}</p>
        <button
          onClick={() => { logout(); window.location.replace("/login"); }}
          data-testid="account-logout"
          className="mt-5 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 text-white font-[Outfit] font-bold"
        >
          <LogOut className="w-4 h-4" /> {t("account.log_out")} </button>
      </div>

      <div className="bg-white border border-zinc-200 rounded-3xl p-6 mb-4">
        <p className="uppercase tracking-[0.2em] text-xs font-bold text-zinc-500 mb-2">{t("account.about")}</p>
        <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" data-testid="account-privacy"
          className="inline-flex items-center gap-2 font-[Outfit] font-bold text-[#FF6B35] hover:underline">
          <Shield className="w-4 h-4" /> {t("account.privacy_policy")} </a>
        <br />
        <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" data-testid="account-terms"
          className="inline-flex items-center gap-2 font-[Outfit] font-bold text-[#FF6B35] hover:underline mt-2">
          <Shield className="w-4 h-4" /> {t("account.terms_and_subscription_terms")} </a>
        <p className="text-xs text-zinc-500 mt-3">{t("account.finlearn_is_for_education_only_and")}</p>
      </div>

      {user?.role !== "admin" && (
        <div className="bg-white border border-red-200 rounded-3xl p-6">
          <p className="uppercase tracking-[0.2em] text-xs font-bold text-red-600 mb-1">{t("account.danger_zone")}</p>
          <h2 className="font-[Outfit] font-bold text-xl mb-1">{t("account.delete_account")}</h2>
          <p className="text-sm text-zinc-500 mb-4">{t("account.permanently_deletes_your_account_progres")}</p>
          {!confirming ? (
            <button
              onClick={() => setConfirming(true)}
              data-testid="account-delete-start"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-red-300 text-red-600 font-[Outfit] font-bold hover:bg-red-50"
            >
              <Trash2 className="w-4 h-4" /> {t("account.delete_my_account")} </button>
          ) : (
            <form onSubmit={onDelete}>
              <label className="block text-xs uppercase tracking-[0.2em] font-semibold text-zinc-500 mb-1.5">{t("account.confirm_your_password")}</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("account.leave_blank_if_you_signed_in")}
                className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-200 mb-3"
                data-testid="account-delete-password"
              />
              {err && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-3">{err}</div>
              )}
              <div className="flex gap-3">
                <button
                  type="submit" disabled={busy}
                  data-testid="account-delete-confirm"
                  className="px-5 py-3 rounded-xl bg-red-600 text-white font-[Outfit] font-bold disabled:opacity-60"
                >
                  {busy ? t("account.deleting") : t("account.yes_delete_everything")}
                </button>
                <button
                  type="button"
                  onClick={() => { setConfirming(false); setPassword(""); setErr(""); }}
                  className="px-5 py-3 rounded-xl bg-zinc-100 font-[Outfit] font-bold"
                >{t("account.cancel")}</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
