import { hasActiveSubscription, isApprovedByAdmin } from "@/lib/subscription";
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

interface StoreRecord {
  id: string;
  store_name: string;
  owner_name?: string | null;
  phone?: string | null;
  logo_url?: string | null;
  slug?: string | null;
  city?: string | null;
  plan_id?: string | null;
  subscription_status?: string | null;
  subscription_expires_at?: string | null;
  approval_status?: string | null;
  is_approved?: boolean | null;
}

const SUBSCRIPTION_TIERS = [
  { id: "starter", name: "باقة الانطلاقة", duration_days: 30, label: "5000 ر.ي / شهر" },
  { id: "business", name: "باقة الأعمال", duration_days: 180, label: "25000 ر.ي / 6 أشهر" },
  { id: "enterprise", name: "باقة كبار التجار", duration_days: 365, label: "50000 ر.ي / سنة" },
];

const LOCAL_STORES_KEY = "bab_alyaman_local_stores_v1";

function buildSlug(name: string): string {
  const clean = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${clean || "store"}-${Date.now().toString(36).slice(-4)}`;
}

function readLocalStores(): StoreRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalStores(stores: StoreRecord[]): void {
  try {
    localStorage.setItem(LOCAL_STORES_KEY, JSON.stringify(stores));
  } catch {
    // ignore
  }
}

export default function VendorPage() {
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>("");
  const [showCreateForm, setShowCreateForm] = useState<boolean>(true);

  const [storeName, setStoreName] = useState<string>("");
  const [ownerName, setOwnerName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [city, setCity] = useState<string>("صنعاء");

  const [creatingStore, setCreatingStore] = useState<boolean>(false);
  const [updatingPlan, setUpdatingPlan] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    const localList = readLocalStores();
    if (localList.length > 0) {
      setStores(localList);
      setSelectedStoreId((prev) => prev || localList[0].id);
    }

    (async () => {
      try {
        const { data, error } = await supabase
          .from("stores")
          .select("id, store_name, owner_name, phone, logo_url, slug, city, plan_id, subscription_status, subscription_expires_at")
          .order("created_at", { ascending: true });

        if (cancelled) return;
        if (!error && Array.isArray(data) && data.length > 0) {
          setStores(data as StoreRecord[]);
          setSelectedStoreId((prev) => prev || (data[0] as StoreRecord).id);
        }
      } catch {
        // fallback to local list
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMessage("يرجى اختيار ملف صورة صالح لشعار المتجر.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoPreview(reader.result);
        setErrorMessage("");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    const trimmedStore = storeName.trim();
    const trimmedOwner = ownerName.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedStore) {
      setErrorMessage("يرجى إدخال اسم المتجر.");
      return;
    }
    if (!trimmedOwner) {
      setErrorMessage("يرجى إدخال اسم مالك المتجر.");
      return;
    }
    if (!trimmedPhone) {
      setErrorMessage("يرجى إدخال رقم التلفون.");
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
    const chosenPlan = SUBSCRIPTION_TIERS.find((t) => t.id === selectedPlanId);
    if (!chosenPlan) {
      setErrorMessage("يرجى اختيار إحدى الباقات داخل نموذج الانضمام كتاجر.");
      return;
    }

    setCreatingStore(true);
    const expiresAt = new Date(Date.now() + chosenPlan.duration_days * 86400000).toISOString();
    const payload = {
      store_name: trimmedStore,
      owner_name: trimmedOwner,
      phone: trimmedPhone,
      logo_url: logoPreview || null,
      slug: buildSlug(trimmedStore),
      city: city.trim() || "صنعاء",
      plan_id: chosenPlan.id,
      subscription_status: "pending_approval",
      subscription_expires_at: expiresAt,
      approval_status: "pending",
      is_approved: false,
    };

    try {
      const { data, error } = await supabase
        .from("stores")
        .insert([payload])
        .select("id, store_name, owner_name, phone, logo_url, slug, city, plan_id, subscription_status, subscription_expires_at")
        .single();

      if (error) {
        const msg = error.message || "تعذر إنشاء المتجر";
        if (msg.toLowerCase().includes("invalid api key")) {
          const localRecord: StoreRecord = {
            id: "local-" + Date.now().toString(36),
            ...payload,
          };
          const updated = [...readLocalStores(), localRecord];
          writeLocalStores(updated);
          setStores((prev) => [...prev, localRecord]);
          setSelectedStoreId(localRecord.id);
          setStatusMessage("تم حفظ المتجر محلياً بنجاح (حدّث NEXT_PUBLIC_SUPABASE_ANON_KEY للمزامنة السحابية).");
        } else {
          setErrorMessage("تعذر إنشاء المتجر: " + msg);
        }
      } else if (data) {
        const created = data as StoreRecord;
        setStores((prev) => [...prev, created]);
        setSelectedStoreId(created.id);
        setStatusMessage("تم تسجيل المتجر وربط الباقة وهو بانتظار موافقة المدير.");
      }

      setStoreName("");
      setOwnerName("");
      setPhone("");
      setPassword("");
      setConfirmPassword("");
      setSelectedPlanId("");
      setLogoPreview("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "خطأ غير متوقع";
      setErrorMessage("تعذر إنشاء المتجر: " + message);
    } finally {
      setCreatingStore(false);
    }
  };

  const handleUpdatePlan = async (planId: string) => {
    if (!selectedStoreId) {
      setErrorMessage("يرجى اختيار متجر أولاً.");
      return;
    }
    const plan = SUBSCRIPTION_TIERS.find((t) => t.id === planId) || SUBSCRIPTION_TIERS[0];
    setUpdatingPlan(true);
    setErrorMessage("");
    setStatusMessage("");

    const expiresAt = new Date(Date.now() + plan.duration_days * 86400000).toISOString();
    try {
      const { error } = await supabase
        .from("stores")
        .update({
          plan_id: plan.id,
          subscription_status: "pending_approval",
          approval_status: "pending",
          is_approved: false,
          subscription_expires_at: expiresAt,
        })
        .eq("id", selectedStoreId);

      if (error) {
        if (error.message?.toLowerCase().includes("invalid api key")) {
          const updatedLocal = readLocalStores().map((s) =>
            s.id === selectedStoreId
              ? { ...s, plan_id: plan.id,
          subscription_status: "pending_approval",
          approval_status: "pending",
          is_approved: false, subscription_expires_at: expiresAt }
              : s
          );
          writeLocalStores(updatedLocal);
          setStores((prev) =>
            prev.map((s) =>
              s.id === selectedStoreId
                ? { ...s, plan_id: plan.id,
          subscription_status: "pending_approval",
          approval_status: "pending",
          is_approved: false, subscription_expires_at: expiresAt }
                : s
            )
          );
          setStatusMessage("تم تفعيل " + plan.name + " محلياً بنجاح.");
        } else {
          setErrorMessage("تعذر تحديث الباقة: " + error.message);
        }
      } else {
        setStores((prev) =>
          prev.map((s) =>
            s.id === selectedStoreId
              ? { ...s, plan_id: plan.id,
          subscription_status: "pending_approval",
          approval_status: "pending",
          is_approved: false, subscription_expires_at: expiresAt }
              : s
          )
        );
        setStatusMessage("تم تفعيل " + plan.name + " بنجاح.");
      }
    } finally {
      setUpdatingPlan(false);
    }
  };

  const activeStore = stores.find((s) => s.id === selectedStoreId) || null;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {activeStore?.logo_url ? (
              <img
                src={activeStore.logo_url}
                alt={activeStore.store_name}
                className="w-12 h-12 rounded-xl object-cover border border-slate-200"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-rose-600 text-white font-bold flex items-center justify-center text-lg">
                ب
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-slate-900">الانضمام كتاجر ولوحة البائع — سوق باب اليمن</h1>
              <p className="text-sm text-slate-500">تسجيل متجر جديد، بيانات المالك، شعار المتجر، وإدارة الباقات</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-100">
              واجهة المتجر
            </Link>
            <Link href="/marketer" className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700">
              الانضمام كمسوّق
            </Link>
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            {statusMessage}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm font-bold text-slate-700">
              المتاجر المسجلة ({stores.length} متجر)
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              {showCreateForm ? "إغلاق نموذج الانضمام" : "فتح نموذج الانضمام كتاجر"}
            </button>
          </div>

          {stores.length > 0 && (
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.store_name} {s.owner_name ? "— " + s.owner_name : ""} {s.city ? "(" + s.city + ")" : ""}
                </option>
              ))}
            </select>
          )}

          {showCreateForm && (
            <form onSubmit={handleCreateStore} className="rounded-2xl border border-rose-100 bg-rose-50/40 p-4 sm:p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">نموذج الانضمام كتاجر</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم المتجر *</label>
                  <input
                    type="text"
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="مثال: القليصي للعسل"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم مالك المتجر *</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="الاسم الثلاثي لمالك المتجر"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم التلفون *</label>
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
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">المدينة</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="صنعاء"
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

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">إضافة صورة شعار المتجر</label>
                <div className="flex flex-wrap items-center gap-4">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="block w-full sm:w-auto text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-rose-600 file:text-white hover:file:bg-rose-700"
                  />
                  {logoPreview && (
                    <img
                      src={logoPreview}
                      alt="معاينة شعار المتجر"
                      className="w-14 h-14 rounded-xl object-cover border border-slate-300 bg-white"
                    />
                  )}
                </div>
              </div>

              
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">اختر باقة الاشتراك *</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {SUBSCRIPTION_TIERS.map((tier, idx) => {
                    const checked = selectedPlanId === tier.id;
                    return (
                      <label
                        key={tier.id}
                        className={`p-3.5 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                          checked ? "border-rose-600 bg-rose-50" : "border-slate-200 bg-white hover:border-rose-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900">{tier.name}</span>
                          <input
                            type="radio"
                            name="vendorPlan"
                            value={tier.id}
                            required={idx === 0}
                            checked={checked}
                            onChange={() => setSelectedPlanId(tier.id)}
                          />
                        </div>
                        <span className="text-xs text-rose-700 font-semibold mt-1">{tier.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingStore}
                className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-60"
              >
                {creatingStore ? "جاري الحفظ..." : "حفظ وتفعيل المتجر"}
              </button>
            </form>
          )}
        </div>

        {activeStore && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">باقات الاشتراك للمتجر: {activeStore.store_name}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SUBSCRIPTION_TIERS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  disabled={updatingPlan}
                  onClick={() => handleUpdatePlan(tier.id)}
                  className="p-4 rounded-xl border border-slate-200 hover:border-rose-500 text-right transition"
                >
                  <div className="font-bold text-sm text-slate-900">{tier.name}</div>
                  <div className="text-xs text-rose-700 font-semibold mt-1">{tier.label}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
