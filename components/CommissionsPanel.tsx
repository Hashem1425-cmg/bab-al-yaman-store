'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  getOrderCommissionAmount,
  getOrderStoreSubtotal,
  groupCommissionsByMarketer,
  type CommissionOrderLike,
} from '@/lib/commissions';

export type CommissionPanelRole = 'admin' | 'marketer';

interface CommissionsPanelProps {
  role: CommissionPanelRole;
  initialReferralCode?: string;
}

interface CommissionOrderRow extends CommissionOrderLike {
  id: string;
  created_at?: string;
  store_id?: string | null;
  customer_name?: string | null;
  referral_code?: string | null;
  marketing_commission?: number | null;
  commission_status?: string | null;
  settled_at?: string | null;
  total_amount?: number | null;
}

export default function CommissionsPanel({
  role,
  initialReferralCode = '',
}: CommissionsPanelProps) {
  const [orders, setOrders] = useState<CommissionOrderRow[]>([]);
  const [storesMap, setStoresMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid'>('all');
  const [codeInput, setCodeInput] = useState(initialReferralCode);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (initialReferralCode) {
      setCodeInput(initialReferralCode);
    }
  }, [initialReferralCode]);

  const loadCommissions = useCallback(async () => {
    setLoading(true);
    setFeedback(null);

    const [{ data: ordersData, error: ordersErr }, { data: storesData }] = await Promise.all([
      supabase
        .from('orders')
        .select(
          'id, created_at, store_id, customer_name, total_amount, referral_code, marketing_commission, commission_status, settled_at'
        )
        .not('referral_code', 'is', null)
        .order('created_at', { ascending: false }),
      supabase.from('stores').select('id, store_name'),
    ]);

    if (ordersErr) {
      setFeedback({ type: 'err', text: `تعذر جلب بيانات العمولات: ${ordersErr.message}` });
      setOrders([]);
    } else {
      const validOrders = ((ordersData as CommissionOrderRow[]) || []).filter(
        (o) => o.referral_code && o.referral_code.trim().length > 0
      );
      setOrders(validOrders);
    }

    const sMap: Record<string, string> = {};
    for (const st of (storesData as Array<{ id: string; store_name: string }>) || []) {
      sMap[st.id] = st.store_name;
    }
    setStoresMap(sMap);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadCommissions();
  }, [loadCommissions]);

  const scopedOrders = useMemo(() => {
    const normalized = codeInput.trim().toLowerCase();
    return orders.filter((ord) => {
      if (role === 'marketer') {
        if (!normalized) return false;
        return (ord.referral_code || '').trim().toLowerCase() === normalized;
      }
      if (normalized && !(ord.referral_code || '').toLowerCase().includes(normalized)) {
        return false;
      }
      const isPaid = ord.commission_status === 'paid' || ord.commission_status === 'settled';
      if (statusFilter === 'pending' && isPaid) return false;
      if (statusFilter === 'paid' && !isPaid) return false;
      return true;
    });
  }, [orders, role, codeInput, statusFilter]);

  const totals = useMemo(() => {
    let pending = 0;
    let paid = 0;
    for (const ord of scopedOrders) {
      const amt = getOrderCommissionAmount(ord);
      if (ord.commission_status === 'paid' || ord.commission_status === 'settled') {
        paid += amt;
      } else {
        pending += amt;
      }
    }
    return {
      pending: Number(pending.toFixed(2)),
      paid: Number(paid.toFixed(2)),
      total: Number((pending + paid).toFixed(2)),
      count: scopedOrders.length,
    };
  }, [scopedOrders]);

  const marketerSummary = useMemo(() => groupCommissionsByMarketer(orders), [orders]);

  const handleSettleOrderCommission = async (orderId: string) => {
    if (role !== 'admin') return;
    setSettlingId(orderId);
    setFeedback(null);

    const { error } = await supabase
      .from('orders')
      .update({
        commission_status: 'paid',
        settled_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    setSettlingId(null);

    if (error) {
      setFeedback({ type: 'err', text: `فشل تأكيد السداد: ${error.message}` });
      return;
    }

    setFeedback({ type: 'ok', text: 'تم اعتماد سداد العمولة وتحديث حالة الطلب إلى مسددة.' });
    await loadCommissions();
  };

  return (
    <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
        <div>
          <h2 className="text-base font-extrabold text-gray-900">
            {role === 'admin' ? 'إدارة وتسوية عمولات التسويق (5%)' : 'تقارير عمولات المسوّق (5%)'}
          </h2>
          <p className="text-xs text-gray-500">
            {role === 'admin'
              ? 'متابعة مستحقات المسوّقين على المتاجر واعتماد السداد عند التسوية أو التجديد'
              : 'متابعة الطلبات المحالة عبر كود الإحالة وحالة سداد العمولات'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadCommissions}
          className="rounded-lg border border-gray-300 bg-gray-50 px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-100"
        >
          تحديث البيانات
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-bold ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            {role === 'marketer' ? 'كود الإحالة الخاص بك' : 'بحث بكود المسوّق'}
          </label>
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder={role === 'marketer' ? 'أدخل كود الإحالة...' : 'مثال: MKT10'}
            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {role === 'admin' && (
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">حالة العمولة</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'paid')}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-amber-500 focus:outline-none"
            >
              <option value="all">الكل</option>
              <option value="pending">بانتظار التسوية / التجديد</option>
              <option value="paid">مسددة</option>
            </select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-bold text-amber-800">قيد التسوية (5%)</p>
          <p className="mt-1 text-sm font-extrabold text-amber-950">
            {totals.pending.toLocaleString('en-US')} ر.ي
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-[11px] font-bold text-emerald-800">العمولات المسددة</p>
          <p className="mt-1 text-sm font-extrabold text-emerald-950">
            {totals.paid.toLocaleString('en-US')} ر.ي
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
          <p className="text-[11px] font-bold text-gray-600">إجمالي العمولات</p>
          <p className="mt-1 text-sm font-extrabold text-gray-900">
            {totals.total.toLocaleString('en-US')} ر.ي
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
          <p className="text-[11px] font-bold text-gray-600">عدد الطلبات المحالة</p>
          <p className="mt-1 text-sm font-extrabold text-gray-900">{totals.count}</p>
        </div>
      </div>

      {role === 'admin' && marketerSummary.length > 0 && (
        <div className="rounded-xl border border-gray-200 p-3">
          <p className="mb-2 text-xs font-extrabold text-gray-800">ملخص الأداء حسب كود المسوّق</p>
          <div className="flex flex-wrap gap-2">
            {marketerSummary.map((m) => (
              <button
                key={m.referralCode}
                type="button"
                onClick={() => setCodeInput(m.referralCode)}
                className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-right text-xs hover:border-amber-400 hover:bg-amber-50"
              >
                <span className="font-bold text-gray-900">{m.referralCode}</span>
                <span className="mx-1.5 text-gray-400">|</span>
                <span className="font-semibold text-amber-800">
                  معلق: {m.pendingAmount.toLocaleString('en-US')} ر.ي
                </span>
                <span className="mx-1.5 text-gray-400">|</span>
                <span className="text-gray-600">طلبات: {m.ordersCount}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="py-6 text-center text-xs text-gray-500">جاري تحميل سجل العمولات...</p>
      ) : role === 'marketer' && !codeInput.trim() ? (
        <p className="py-6 text-center text-xs text-gray-500">
          أدخل كود الإحالة الخاص بك لعرض تفاصيل الطلبات والعمولات المستحقة.
        </p>
      ) : scopedOrders.length === 0 ? (
        <p className="py-6 text-center text-xs text-gray-500">
          لا توجد طلبات إحالة مطابقة للبحث الحالي.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200 text-right text-xs">
            <thead className="bg-gray-50 font-bold text-gray-700">
              <tr>
                <th className="px-3 py-2">الطلب</th>
                <th className="px-3 py-2">المتجر</th>
                <th className="px-3 py-2">كود الإحالة</th>
                <th className="px-3 py-2">قيمة الطلب</th>
                <th className="px-3 py-2">العمولة (5%)</th>
                <th className="px-3 py-2">الحالة</th>
                {role === 'admin' && <th className="px-3 py-2">إجراء</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {scopedOrders.map((ord) => {
                const isPaid =
                  ord.commission_status === 'paid' || ord.commission_status === 'settled';
                const subtotal = getOrderStoreSubtotal(ord);
                const commission = getOrderCommissionAmount(ord);
                const storeName = ord.store_id
                  ? storesMap[ord.store_id] || ord.store_id.slice(0, 8)
                  : 'غير محدد';

                return (
                  <tr key={ord.id} className="hover:bg-gray-50/70">
                    <td className="px-3 py-2 font-mono text-[11px] text-gray-700">
                      #{ord.id.slice(0, 8)}
                    </td>
                    <td className="px-3 py-2 font-semibold text-gray-900">{storeName}</td>
                    <td className="px-3 py-2 font-bold text-amber-800">{ord.referral_code}</td>
                    <td className="px-3 py-2 text-gray-700">
                      {subtotal.toLocaleString('en-US')} ر.ي
                    </td>
                    <td className="px-3 py-2 font-extrabold text-gray-900">
                      {commission.toLocaleString('en-US')} ر.ي
                    </td>
                    <td className="px-3 py-2">
                      {isPaid ? (
                        <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          مسددة
                        </span>
                      ) : (
                        <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          مستحقة عند التجديد
                        </span>
                      )}
                    </td>
                    {role === 'admin' && (
                      <td className="px-3 py-2">
                        {isPaid ? (
                          <span className="text-[11px] text-gray-400">مكتملة</span>
                        ) : (
                          <button
                            type="button"
                            disabled={settlingId === ord.id}
                            onClick={() => handleSettleOrderCommission(ord.id)}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {settlingId === ord.id ? 'جاري السداد...' : 'تأكيد السداد'}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
