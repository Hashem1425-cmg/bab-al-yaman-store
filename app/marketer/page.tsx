"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import CommissionsPanel from "@/components/CommissionsPanel";
import { captureVisitorReferralFromUrl } from "@/lib/referral";

interface MarketerProfile {
  name: string;
  phone: string;
  email: string;
  code: string;
  registeredAt: string;
}

const STORAGE_CODE_KEY = "bab_alyaman_marketer_code";
const STORAGE_PROFILE_KEY = "bab_alyaman_marketer_profile";

function buildCodeFromName(name: string): string {
  const ascii = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 6);
  const suffix = Math.floor(100 + Math.random() * 900);
  return (ascii || "MKT") + suffix;
}

export default function MarketerPage() {
  const [name, setName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");

  const [referralCode, setReferralCode] = useState<string>("");
  const [savedProfile, setSavedProfile] = useState<MarketerProfile | null>(null);
  const [origin, setOrigin] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string>("");

  useEffect(() => {
    captureVisitorReferralFromUrl();
    setOrigin(window.location.origin);

    const params = new URLSearchParams(window.location.search);
    const urlCode = (params.get("code") || "").trim().toUpperCase();

    try {
      const rawProfile = localStorage.getItem(STORAGE_PROFILE_KEY);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as MarketerProfile;
        setSavedProfile(parsed);
        setName(parsed.name || "");
        setPhone(parsed.phone || "");
        setEmail(parsed.email || "");
      }
    } catch {
      // ignore
    }

    const storedCode = (localStorage.getItem(STORAGE_CODE_KEY) || "").trim().toUpperCase();
    const activeCode = urlCode || storedCode;
    if (activeCode) {
      setReferralCode(activeCode);
      localStorage.setItem(STORAGE_CODE_KEY, activeCode);
    }
  }, []);

  const handleJoinMarketer = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMessage("يرجى إدخال الاسم.");
      return;
    }
    if (!trimmedPhone) {
      setErrorMessage("يرجى إدخال رقم الهاتف.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMessage("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    if (password.length < 4) {
      setErrorMessage("يرجى إدخال كلمة سر لا تقل عن 4 أحرف.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("كلمة السر وتأكيد كلمة السر غير متطابقين.");
      return;
    }

    const generatedCode = referralCode.trim().toUpperCase() || buildCodeFromName(trimmedName);
    const profile: MarketerProfile = {
      name: trimmedName,
      phone: trimmedPhone,
      email: trimmedEmail,
      code: generatedCode,
      registeredAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(STORAGE_CODE_KEY, generatedCode);
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }

    setReferralCode(generatedCode);
    setSavedProfile(profile);
    setPassword("");
    setConfirmPassword("");
    setSuccessMessage("تم تسجيل حساب المسوّق بالعمولة وتفعيل رمز الإحالة: " + generatedCode);
  };

  const shareLink = useMemo(() => {
    if (!referralCode) return "";
    const base = origin || (typeof window !== "undefined" ? window.location.origin : "");
    return `${base}/?ref=${encodeURIComponent(referralCode)}`;
  }, [origin, referralCode]);

  const handleCopyLink = async () => {
    if (!shareLink) return;
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage("تعذر النسخ تلقائياً؛ انسخ الرابط يدوياً.");
    }
  };

  const whatsappUrl = shareLink
    ? `https://wa.me/?text=${encodeURIComponent("تسوق من سوق باب اليمن عبر رابط الإحالة الخاص بي: " + shareLink)}`
    : "#";

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">الانضمام كمسوّق بالعمولة ولوحة الأرباح</h1>
            <p className="text-sm text-slate-500">سجّل بياناتك، واحصل على رابط إحالة تلقائي، وتابع عمولاتك</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-100">
              المتجر
            </Link>
            <Link href="/vendor" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-100">
              الانضمام كتاجر
            </Link>
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleJoinMarketer} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">نموذج الانضمام كمسوّق بالعمولة</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">الاسم *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="الاسم الكامل للمسوّق"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الهاتف *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="مثال: 7770001425"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">البريد الإلكتروني *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@domain.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">رمز الإحالة (اختياري - يُولّد تلقائياً)</label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="مثال: HASHEM5"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">كلمة السر *</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أدخل كلمة السر"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">تأكيد كلمة السر *</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد إدخال كلمة السر"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700"
          >
            إتمام الانضمام كمسوّق
          </button>
        </form>

        {referralCode && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                رابط الإحالة الخاص بك ({savedProfile?.name || referralCode})
              </h2>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                الرمز: {referralCode}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={shareLink}
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                {copied ? "✓ تم النسخ" : "نسخ الرابط"}
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold text-center hover:bg-emerald-700"
              >
                مشاركة واتساب
              </a>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <CommissionsPanel role="marketer" referralCode={referralCode || undefined} />
        </div>
      </div>
    </div>
  );
}
