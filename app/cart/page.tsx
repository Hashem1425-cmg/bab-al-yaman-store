'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { setReferralCode } from '@/lib/cart';
import { buildOrderReferralPayload, captureVisitorReferralFromUrl } from '@/lib/referral';
import {
  CartItem,
  clearCart,
  getCart,
  getEffectivePrice,
  updateCartQty,
} from '@/lib/cart';

interface PromoRule {
  code: string;
  discountAmount: number;
  minSubtotal: number;
  label: string;
}

interface ConfirmedOrderSummary {
  orderId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: { title: string; quantity: number; unitPrice: number; storeName: string }[];
  subtotal: number;
  discount: number;
  finalTotal: number;
}

const PROMO_RULES: PromoRule[] = [
  { code: 'YEMEN50', discountAmount: 500, minSubtotal: 5000, label: 'خصم 500 ر.ي (فوق 5,000 ر.ي)' },
  { code: 'BAB100', discountAmount: 1000, minSubtotal: 15000, label: 'خصم 1,000 ر.ي (فوق 15,000 ر.ي)' },
  { code: 'VIP200', discountAmount: 2000, minSubtotal: 30000, label: 'خصم 2,000 ر.ي (فوق 30,000 ر.ي)' },
];

function buildWhatsAppOrderUrl(summary: ConfirmedOrderSummary) {
  const lines = [
    `*طلب جديد — سوق باب اليمن الإلكتروني*`,
    `رقم الطلب: ${summary.orderId}`,
    `الاسم: ${summary.customerName}`,
    `الهاتف: ${summary.customerPhone}`,
    `العنوان: ${summary.customerAddress}`,
    `------------------------`,
    `*المنتجات:*`,
    ...summary.items.map(
      (it, idx) =>
        `${idx + 1}. ${it.title} (${it.storeName}) × ${it.quantity} = ${(
          it.unitPrice * it.quantity
        ).toLocaleString('en-US')} ر.ي`
    ),
    `------------------------`,
    ...(summary.discount > 0
      ? [`الخصم: -${summary.discount.toLocaleString('en-US')} ر.ي`]
      : []),
    `*الإجمالي المستحق: ${summary.finalTotal.toLocaleString('en-US')} ر.ي*`,
  ];

  const encoded = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/?text=${encoded}`;
}

export default function CartPage() {
  useEffect(() => { captureVisitorReferralFromUrl(); }, []);
  const [items, setItems] = useState<CartItem[]>([]);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoRule | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedSummary, setConfirmedSummary] = useState<ConfirmedOrderSummary | null>(null);

  const syncCart = () => {
    const refCode = new URLSearchParams(window.location.search).get('ref');
      if (refCode) setReferralCode(refCode);
      setItems(getCart());
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        setItems(getCart());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + getEffectivePrice(item) * item.quantity, 0);
  }, [items]);

  const groupedByStore = useMemo(() => {
    const map = new Map<string, { storeName: string; items: CartItem[]; storeTotal: number }>();
    for (const item of items) {
      const key = item.store_id || item.store_name || 'default';
      const existing = map.get(key);
      const lineTotal = getEffectivePrice(item) * item.quantity;
      if (existing) {
        existing.items.push(item);
        existing.storeTotal += lineTotal;
      } else {
        map.set(key, {
          storeName: item.store_name || 'متجر باب اليمن',
          items: [item],
          storeTotal: lineTotal,
        });
      }
    }
    return Array.from(map.values());
  }, [items]);

  const discountValue = useMemo(() => {
    if (!appliedPromo) return 0;
    if (subtotal < appliedPromo.minSubtotal) return 0;
    return Math.min(appliedPromo.discountAmount, subtotal);
  }, [appliedPromo, subtotal]);

  const finalTotal = Math.max(0, subtotal - discountValue);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoFeedback(null);
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setAppliedPromo(null);
      return;
    }

    const found = PROMO_RULES.find((r) => r.code === clean);
    if (!found) {
      setAppliedPromo(null);
      setPromoFeedback({ type: 'err', text: 'كود الخصم غير صالح. جرّب YEMEN50 أو BAB100 أو VIP200.' });
      return;
    }

    if (subtotal < found.minSubtotal) {
      setAppliedPromo(null);
      setPromoFeedback({
        type: 'err',
        text: `هذا الكود يتطلب أن يكون مجموع السلة ${found.minSubtotal.toLocaleString('en-US')} ر.ي أو أكثر.`,
      });
      return;
    }

    setAppliedPromo(found);
    setPromoFeedback({ type: 'ok', text: `تم تطبيق ${found.label} بنجاح!` });
  };

  const handleQtyChange = (productId: string, nextQty: number) => {
    if (nextQty < 1) {
      updateCartQty(productId, 0);
      syncCart();
      return;
    }
    updateCartQty(productId, nextQty);
    syncCart();
  };

  const handleRemove = (productId: string) => {
    updateCartQty(productId, 0);
    syncCart();
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (items.length === 0) return;

    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      setErrorMsg('يرجى تعبئة الاسم الكامل ورقم الهاتف وعنوان التوصيل.');
      return;
    }

    setSubmitting(true);
    const { data: orderData, error: orderError } = await supabase
      .from('orders')
        .insert({
          ...buildOrderReferralPayload(items),
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_address: customerAddress.trim(),
        total_amount: finalTotal,
        status: 'pending',
      })
      .select('id')
      .single();

    if (orderError || !orderData) {
      setSubmitting(false);
      setErrorMsg('تعذر إتمام الطلب: ' + (orderError?.message || 'خطأ غير معروف'));
      return;
    }

    const orderItemsPayload = items.map((item) => ({
      order_id: orderData.id,
      product_id: item.id,
      store_id: item.store_id || null,
      title_snapshot: item.title,
      unit_price: getEffectivePrice(item),
      quantity: item.quantity,
    }));

    const { error: itemsError } = await supabase.from('order_items').insert(orderItemsPayload);
    setSubmitting(false);

    if (itemsError) {
      setErrorMsg('تم إنشاء الطلب لكن تعذر حفظ تفاصيل المنتجات: ' + itemsError.message);
      return;
    }

    const summary: ConfirmedOrderSummary = {
      orderId: orderData.id,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      items: items.map((it) => ({
        title: it.title,
        quantity: it.quantity,
        unitPrice: getEffectivePrice(it),
        storeName: it.store_name || 'متجر باب اليمن',
      })),
      subtotal,
      discount: discountValue,
      finalTotal,
    };

    clearCart();
    setItems([]);
    setAppliedPromo(null);
    setPromoInput('');
    setConfirmedSummary(summary);
  };

  return (
    <main dir="rtl" className="min-h-screen bg-[#f4f4f6] pb-20 text-gray-900">
      <div className="mx-auto max-w-4xl space-y-5 px-4 pt-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff4747] text-base font-black text-white">
              ب
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-gray-900 sm:text-xl">سلة التسوق وإتمام الطلب</h1>
              <p className="text-xs text-gray-500">سوق باب اليمن الإلكتروني</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full border border-gray-300 bg-gray-50 px-3.5 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-100"
            >
              متابعة التسوق
            </Link>
            <Link
              href="/vendor"
              className="rounded-full bg-gray-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
            >
              لوحة البائع
            </Link>
          </div>
        </header>

        {confirmedSummary && (
          <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 shadow-xs">
            <h2 className="text-base font-black">تم استلام طلبك بنجاح!</h2>
            <p className="text-xs sm:text-sm">
              رقم الطلب المرجعي: <strong className="font-mono">{confirmedSummary.orderId}</strong>
            </p>
            <p className="text-xs text-emerald-800">
              يمكنك إرسال نسخة فورية من فاتورة الطلب عبر واتساب للتأكيد والمتابعة السريعة:
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={buildWhatsAppOrderUrl(confirmedSummary)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full bg-[#25D366] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#1ebe5d]"
              >
                إرسال تفاصيل الطلب عبر واتساب
              </a>
              <Link
                href="/"
                className="inline-block rounded-full bg-[#ff4747] px-4 py-2 text-xs font-bold text-white hover:bg-[#e01e3c]"
              >
                العودة إلى المتجر
              </Link>
            </div>
          </section>
        )}

        {items.length === 0 ? (
          !confirmedSummary && (
            <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-xs">
              <p className="text-sm font-bold text-gray-700">سلة التسوق فارغة حالياً.</p>
              <Link
                href="/"
                className="inline-block rounded-full bg-[#ff4747] px-5 py-2 text-xs font-bold text-white hover:bg-[#e01e3c]"
              >
                تصفح المنتجات الآن
              </Link>
            </section>
          )
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <section className="space-y-4 lg:col-span-2">
              {groupedByStore.map((group) => (
                <div
                  key={group.storeName}
                  className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                    <h2 className="text-sm font-extrabold text-gray-900">{group.storeName}</h2>
                    <span className="text-xs font-bold text-gray-600">
                      مجموع المتجر: {group.storeTotal.toLocaleString('en-US')} ر.ي
                    </span>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {group.items.map((item) => {
                      const unitPrice = getEffectivePrice(item);
                      return (
                        <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="flex items-center gap-3">
                            {item.image_url ? (
                              <img
                                src={item.image_url}
                                alt={item.title}
                                className="h-14 w-14 rounded-xl border border-gray-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gray-100 text-[10px] font-bold text-gray-500">
                                منتج
                              </div>
                            )}

                            <div>
                              <p className="text-sm font-bold text-gray-900">{item.title}</p>
                              <p className="text-xs font-extrabold text-[#ff2e4d]">
                                {unitPrice.toLocaleString('en-US')} ر.ي
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleQtyChange(item.id, item.quantity - 1)}
                              className="h-7 w-7 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-900 hover:bg-gray-50"
                            >
                              -
                            </button>
                            <span className="w-6 text-center text-xs font-extrabold text-gray-900">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                              className="h-7 w-7 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-900 hover:bg-gray-50"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemove(item.id)}
                              className="mr-1 text-xs font-bold text-rose-600 hover:underline"
                            >
                              حذف
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="space-y-2.5 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                <h2 className="text-sm font-extrabold text-gray-900">قسيمة / كود الخصم</h2>
                <form onSubmit={handleApplyPromo} className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="أدخل الكود (مثال: YEMEN50)"
                    className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold uppercase text-gray-900"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-bold text-white hover:bg-gray-800"
                  >
                    تطبيق
                  </button>
                </form>

                {promoFeedback && (
                  <p
                    className={`text-xs font-bold ${
                      promoFeedback.type === 'ok' ? 'text-emerald-700' : 'text-[#ff2e4d]'
                    }`}
                  >
                    {promoFeedback.text}
                  </p>
                )}
              </div>
            </section>

            <aside className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
              <h2 className="text-base font-extrabold text-gray-900">ملخص الطلب</h2>

              <div className="space-y-2 border-b border-gray-100 pb-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-600">المجموع الفرعي</span>
                  <span className="font-bold text-gray-900">
                    {subtotal.toLocaleString('en-US')} ر.ي
                  </span>
                </div>
                {discountValue > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>الخصم ({appliedPromo?.code})</span>
                    <span className="font-bold">- {discountValue.toLocaleString('en-US')} ر.ي</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-gray-100 pt-2 text-sm font-black text-[#ff2e4d]">
                  <span>الإجمالي المستحق</span>
                  <span>{finalTotal.toLocaleString('en-US')} ر.ي</span>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs font-bold text-rose-900">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleCheckout} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">الاسم الكامل</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="اكتب اسمك الثلاثي"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">رقم الهاتف</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="مثال: 770000000"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">عنوان التوصيل</label>
                  <textarea
                    required
                    rows={2}
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="المدينة، الحي، وأقرب معلم"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#ff4747] py-2.5 text-sm font-extrabold text-white hover:bg-[#e01e3c] disabled:opacity-50"
                >
                  {submitting ? 'جاري تأكيد الطلب...' : 'تأكيد وإرسال الطلب'}
                </button>
              </form>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
