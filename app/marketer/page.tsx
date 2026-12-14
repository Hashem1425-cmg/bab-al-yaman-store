'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import CommissionsPanel from '@/components/CommissionsPanel';
import {
  buildStoreReferralUrl,
  copyTextToClipboard,
  getOwnMarketerCode,
  normalizeRefCode,
  setOwnMarketerCode,
} from '@/lib/referral';

export default function MarketerDashboardPage() {
  const [inputCode, setInputCode] = useState('');
  const [activeCode, setActiveCode] = useState('');
  const [copiedType, setCopiedType] = useState<'store' | 'dash' | null>(null);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeRefCode(params.get('code') || params.get('ref') || '');
    const saved = fromUrl || getOwnMarketerCode();
    if (saved) {
      setOwnMarketerCode(saved);
      setInputCode(saved);
      setActiveCode(saved);
    }
  }, []);

  const handleSaveCode = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = setOwnMarketerCode(inputCode);
    setInputCode(saved);
    setActiveCode(saved);
    if (saved && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('code', saved);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const storeReferralLink = activeCode ? buildStoreReferralUrl(activeCode) : '';
  const dashboardDirectLink = activeCode ? `${origin}/marketer?code=${encodeURIComponent(activeCode)}` : '';

  const handleCopy = async (text: string, type: 'store' | 'dash') => {
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    }
  };

  const whatsappShareHref = storeReferralLink
    ? `https://wa.me/?text=${encodeURIComponent(`تسوّق أفضل المنتجات من سوق باب اليمن الإلكتروني عبر رابطي الخاص: ${storeReferralLink}`)}`
    : '#';

  return (
    <main dir="rtl" className="min-h-screen bg-[#f4f4f6] pb-16 text-gray-900">
      <div className="mx-auto max-w-5xl space-y-5 px-4 pt-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-base font-black text-white">
              %
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-gray-900 sm:text-xl">
                لوحة المسوّق بالعمولة — سوق باب اليمن
              </h1>
              <p className="text-xs text-gray-500">
                اربح عمولة 5% على كل طلب يتم عبر رابط إحالتك العام أو روابط المنتجات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full border border-gray-300 bg-gray-50 px-3.5 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-100"
            >
              تصفّح المنتجات للتسويق
            </Link>
            <Link
              href="/vendor"
              className="rounded-full border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              لوحة التاجر
            </Link>
          </div>
        </header>

        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div>
            <h2 className="text-sm font-extrabold text-gray-900">1. رمز الإحالة المستقل الخاص بك</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              أدخل رمزك التسويقي (أحرف إنجليزية وأرقام مثل: ALI2026) لتفعيل رابطك وزر «سوّق للمنتج» في جميع البطاقات.
            </p>
          </div>

          <form onSubmit={handleSaveCode} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              dir="ltr"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="مثال: HASHEM5"
              className="w-full max-w-xs rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2 text-sm font-bold uppercase tracking-wider text-gray-900 focus:border-amber-500 focus:bg-white focus:outline-hidden"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-amber-600"
            >
              حفظ وتفعيل الرمز
            </button>
          </form>

          {activeCode && (
            <div className="grid gap-3 pt-2 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <p className="text-xs font-extrabold text-emerald-900">رابط إحالتك العام للمتجر</p>
                <p dir="ltr" className="mt-1 truncate rounded-lg bg-white px-2.5 py-1.5 text-xs font-mono text-gray-800 border border-emerald-200">
                  {storeReferralLink}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(storeReferralLink, 'store')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    {copiedType === 'store' ? '✓ تم نسخ الرابط' : 'نسخ رابط الإحالة'}
                  </button>
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
                  >
                    مشاركة واتساب
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <p className="text-xs font-extrabold text-amber-900">رابط لوحة تحكمك المباشر (احفظه لديك)</p>
                <p dir="ltr" className="mt-1 truncate rounded-lg bg-white px-2.5 py-1.5 text-xs font-mono text-gray-800 border border-amber-200">
                  {dashboardDirectLink}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(dashboardDirectLink, 'dash')}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    {copiedType === 'dash' ? '✓ تم نسخ رابط اللوحة' : 'نسخ رابط لوحتي'}
                  </button>
                  <Link
                    href="/"
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                  >
                    الذهاب لنسخ روابط المنتجات ←
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        <CommissionsPanel role="marketer" initialReferralCode={activeCode || undefined} />
      </div>
    </main>
  );
}
