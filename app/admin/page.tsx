"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { hasActiveSubscription } from "@/lib/subscription";

interface AdminStoreRecord {
  id: string;
  store_name: string;
  owner_name?: string | null;
  phone?: string | null;
  logo_url?: string | null;
  city?: string | null;
  plan_id?: string | null;
  subscription_status?: string | null;
  subscription_expires_at?: string | null;
  approval_status?: string | null;
  is_approved?: boolean | null;
}

const LOCAL_STORES_KEY = "bab_alyaman_local_stores_v1";
const ADMIN_PASS_KEY = "bab_alyaman_admin_pass_v1";
const ADMIN_AUTH_SESSION_KEY = "bab_alyaman_admin_unlocked_v1";
const DEFAULT_ADMIN_PASS = "hashem1425";

const PLAN_DAYS: Record<string, number> = {
  starter: 30,
  business: 180,
  enterprise: 365,
};

function readLocalStores(): AdminStoreRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalStores(stores: AdminStoreRecord[]): void {
  try {
    localStorage.setItem(LOCAL_STORES_KEY, JSON.stringify(stores));
  } catch {
    // ignore
  }
}

function getStoredAdminPassword(): string {
  try {
    const saved = localStorage.getItem(ADMIN_PASS_KEY);
    if (saved && saved.length > 0) return saved;
    localStorage.setItem(ADMIN_PASS_KEY, DEFAULT_ADMIN_PASS);
    return DEFAULT_ADMIN_PASS;
  } catch {
    return DEFAULT_ADMIN_PASS;
  }
}

function setStoredAdminPassword(nextPass: string): void {
  try {
    localStorage.setItem(ADMIN_PASS_KEY, nextPass);
  } catch {
    // ignore
  }
}

function mergeStores(remote: AdminStoreRecord[], local: AdminStoreRecord[]): AdminStoreRecord[] {
  const map = new Map<string, AdminStoreRecord>();
  for (const item of local) map.set(String(item.id), item);
  for (const item of remote) map.set(String(item.id), item);
  return Array.from(map.values());
}

export default function AdminStoresPage() {
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [loginInput, setLoginInput] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");

  const [stores, setStores] = useState<AdminStoreRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyId, setBusyId] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const [currentPassInput, setCurrentPassInput] = useState<string>("");
  const [newPassInput, setNewPassInput] = useState<string>("");
  const [confirmNewPassInput, setConfirmNewPassInput] = useState<string>("");
  const [passwordNotice, setPasswordNotice] = useState<string>("");
  const [passwordError, setPasswordError] = useState<string>("");

  useEffect(() => {
    getStoredAdminPassword();
    try {
      if (sessionStorage.getItem(ADMIN_AUTH_SESSION_KEY) === "1") {
        setUnlocked(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadStores = async () => {
    setLoading(true);
    setErrorMessage("");
    const localList = readLocalStores();
    setStores(localList);

    try {
      const { data, error } = await supabase
        .from("stores")
        .select(
          "id, store_name, owner_name, phone, logo_url, city, plan_id, subscription_status, subscription_expires_at, approval_status, is_approved"
        )
        .order("created_at", { ascending: false });

      if (error) {
        if (!error.message?.toLowerCase().includes("invalid api key")) {
          setErrorMessage("تعذر جلب المتاجر من قاعدة البيانات: " + error.message);
        }
      } else if (Array.isArray(data)) {
        setStores(mergeStores(data as AdminStoreRecord[], localList));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطأ غير متوقع";
      setErrorMessage("تعذر تحميل المتاجر: " + msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (unlocked) {
      loadStores();
    }
  }, [unlocked]);

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = getStoredAdminPassword();
    if (loginInput === expected) {
      setUnlocked(true);
      setLoginInput("");
      setLoginError("");
      try {
        sessionStorage.setItem(ADMIN_AUTH_SESSION_KEY, "1");
      } catch {
        // ignore
      }
    } else {
      setLoginError("كلمة مرور الإدارة غير صحيحة.");
      setLoginInput("");
    }
  };

  const handleLockPanel = () => {
    setUnlocked(false);
    setLoginInput("");
    setLoginError("");
    try {
      sessionStorage.removeItem(ADMIN_AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordNotice("");

    const expected = getStoredAdminPassword();
    if (currentPassInput !== expected) {
      setPasswordError("كلمة المرور الحالية غير صحيحة.");
      setCurrentPassInput("");
      return;
    }
    if (newPassInput.trim().length < 4) {
      setPasswordError("يجب أن تتكون كلمة المرور الجديدة من 4 أحرف على الأقل.");
      return;
    }
    if (newPassInput !== confirmNewPassInput) {
      setPasswordError("كلمة المرور الجديدة وتأكيدها غير متطابقين.");
      return;
    }

    setStoredAdminPassword(newPassInput);
    setCurrentPassInput("");
    setNewPassInput("");
    setConfirmNewPassInput("");
    setPasswordNotice("تم تحديث كلمة مرور لوحة الإدارة بنجاح.");
  };

  const syncLocalStore = (id: string, updater: (item: AdminStoreRecord) => AdminStoreRecord | null) => {
    const currentLocal = readLocalStores();
    const nextLocal: AdminStoreRecord[] = [];
    for (const item of currentLocal) {
      if (String(item.id) === String(id)) {
        const updated = updater(item);
        if (updated) nextLocal.push(updated);
      } else {
        nextLocal.push(item);
      }
    }
    writeLocalStores(nextLocal);
  };

  const handleApproveStore = async (store: AdminStoreRecord) => {
    setBusyId(store.id);
    setErrorMessage("");
    setStatusMessage("");

    const planKey = store.plan_id || "starter";
    const days = PLAN_DAYS[planKey] || 30;
    const expiresAt =
      store.subscription_expires_at && new Date(store.subscription_expires_at).getTime() > Date.now()
        ? store.subscription_expires_at
        : new Date(Date.now() + days * 86400000).toISOString();

    const patch = {
      plan_id: planKey,
      approval_status: "approved",
      is_approved: true,
      subscription_status: "active",
      subscription_expires_at: expiresAt,
    };

    try {
      const { error } = await supabase.from("stores").update(patch).eq("id", store.id);
      const isInvalidKey = Boolean(error?.message?.toLowerCase().includes("invalid api key"));

      if (error && !isInvalidKey) {
        setErrorMessage("تعذر اعتماد المتجر: " + error.message);
        return;
      }

      syncLocalStore(store.id, (item) => ({ ...item, ...patch }));
      setStores((prev) => prev.map((item) => (item.id === store.id ? { ...item, ...patch } : item)));
      setStatusMessage(
        isInvalidKey
          ? `تمت الموافقة على المتجر "${store.store_name}" وتفعيله محلياً.`
          : `تمت الموافقة على المتجر "${store.store_name}" وتفعيله بنجاح.`
      );
    } finally {
      setBusyId("");
    }
  };

  const handleRejectStore = async (store: AdminStoreRecord) => {
    setBusyId(store.id);
    setErrorMessage("");
    setStatusMessage("");

    const patch = {
      approval_status: "rejected",
      is_approved: false,
      subscription_status: "rejected",
    };

    try {
      const { error } = await supabase.from("stores").update(patch).eq("id", store.id);
      const isInvalidKey = Boolean(error?.message?.toLowerCase().includes("invalid api key"));

      if (error && !isInvalidKey) {
        setErrorMessage("تعذر رفض المتجر: " + error.message);
        return;
      }

      syncLocalStore(store.id, (item) => ({ ...item, ...patch }));
      setStores((prev) => prev.map((item) => (item.id === store.id ? { ...item, ...patch } : item)));
      setStatusMessage(`تم رفض المتجر "${store.store_name}" ومنع ظهوره في الواجهة الرئيسية.`);
    } finally {
      setBusyId("");
    }
  };

  const handleDeleteStore = async (store: AdminStoreRecord) => {
    const confirmed =
      typeof window !== "undefined"
        ? window.confirm(`هل أنت متأكد من حذف المتجر "${store.store_name}" نهائياً؟`)
        : true;
    if (!confirmed) return;

    setBusyId(store.id);
    setErrorMessage("");
    setStatusMessage("");

    try {
      const { error } = await supabase.from("stores").delete().eq("id", store.id);
      const isInvalidKey = Boolean(error?.message?.toLowerCase().includes("invalid api key"));

      if (error && !isInvalidKey) {
        setErrorMessage("تعذر حذف المتجر: " + error.message);
        return;
      }

      syncLocalStore(store.id, () => null);
      setStores((prev) => prev.filter((item) => item.id !== store.id));
      setStatusMessage(`تم حذف المتجر "${store.store_name}" بنجاح.`);
    } finally {
      setBusyId("");
    }
  };

  if (!unlocked) {
    return (
      <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">دخول لوحة الإدارة</h1>
            <p className="text-sm text-slate-500 mt-1">أدخل كلمة مرور المدير للوصول إلى إدارة المتاجر</p>
          </div>

          {loginError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
              {loginError}
            </div>
          )}

          <form onSubmit={handleUnlockSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-login-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                كلمة المرور
              </label>
              <input
                id="admin-login-password"
                type="password"
                required
                autoComplete="current-password"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800"
            >
              دخول
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 flex justify-between text-xs">
            <Link href="/" className="font-semibold text-slate-600 hover:text-slate-900">
              العودة إلى الواجهة الرئيسية
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">إدارة المتاجر — صلاحيات المدير</h1>
            <p className="text-sm text-slate-500">الموافقة على طلبات المتاجر، رفضها، أو حذفها نهائياً</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadStores}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-100"
            >
              تحديث القائمة
            </button>
            <button
              type="button"
              onClick={handleLockPanel}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-100"
            >
              قفل اللوحة
            </button>
            <Link href="/vendor" className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-100">
              صفحة التجار
            </Link>
            <Link href="/" className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700">
              الواجهة الرئيسية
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
          <div className="text-sm font-bold text-slate-700">إجمالي المتاجر ({stores.length})</div>

          {loading ? (
            <p className="text-sm text-slate-500">جاري تحميل المتاجر...</p>
          ) : stores.length === 0 ? (
            <p className="text-sm text-slate-500">لا توجد متاجر مسجلة حالياً.</p>
          ) : (
            <div className="space-y-3">
              {stores.map((store) => {
                const isBusy = busyId === store.id;
                const liveInHome = hasActiveSubscription(store);
                const stateLabel =
                  store.approval_status === "rejected"
                    ? "مرفوض"
                    : liveInHome
                    ? "معتمد ومفعّل"
                    : "بانتظار موافقة المدير";

                const badgeStyle =
                  store.approval_status === "rejected"
                    ? "bg-rose-100 text-rose-800"
                    : liveInHome
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800";

                return (
                  <div
                    key={store.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50"
                  >
                    <div className="flex items-center gap-3">
                      {store.logo_url ? (
                        <img
                          src={store.logo_url}
                          alt={store.store_name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-800 text-white font-bold flex items-center justify-center">
                          {store.store_name?.slice(0, 1) || "م"}
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{store.store_name}</span>
                          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${badgeStyle}`}>
                            {stateLabel}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          المالك: {store.owner_name || "غير محدد"} | الهاتف: {store.phone || "غير محدد"} | الباقة: {store.plan_id || "بدون باقة"}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApproveStore(store)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                      >
                        موافقة وتفعيل
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRejectStore(store)}
                        className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-50"
                      >
                        رفض المتجر
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteStore(store)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
                      >
                        حذف نهائي
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <form onSubmit={handleChangePassword} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">تغيير كلمة مرور لوحة الإدارة</h2>
            <p className="text-xs text-slate-500 mt-0.5">يتم حفظ كلمة المرور الجديدة وتفريغ الحقول دون عرضها في أي حقل</p>
          </div>

          {passwordError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
              {passwordError}
            </div>
          )}

          {passwordNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
              {passwordNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="current-admin-pass" className="block text-xs font-bold text-slate-700 mb-1.5">
                كلمة المرور الحالية *
              </label>
              <input
                id="current-admin-pass"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassInput}
                onChange={(e) => setCurrentPassInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="new-admin-pass" className="block text-xs font-bold text-slate-700 mb-1.5">
                كلمة المرور الجديدة *
              </label>
              <input
                id="new-admin-pass"
                type="password"
                required
                autoComplete="new-password"
                value={newPassInput}
                onChange={(e) => setNewPassInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="confirm-admin-pass" className="block text-xs font-bold text-slate-700 mb-1.5">
                تأكيد كلمة المرور الجديدة *
              </label>
              <input
                id="confirm-admin-pass"
                type="password"
                required
                autoComplete="new-password"
                value={confirmNewPassInput}
                onChange={(e) => setConfirmNewPassInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800"
          >
            حفظ كلمة المرور الجديدة
          </button>
        </form>
      </div>
    </div>
  );
}
