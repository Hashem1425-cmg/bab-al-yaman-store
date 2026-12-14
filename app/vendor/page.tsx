'use client';

import { getVendorPendingCommission, type CommissionOrderLike } from '@/lib/commissions';
const SUBSCRIPTION_TIERS = [
  { id: "starter", name_ar: "باقة الانطلاقة", price_yer: 5000, duration_days: 30, max_products: 20 },
  { id: "business", name_ar: "باقة الأعمال", price_yer: 25000, duration_days: 180, max_products: 100 },
  { id: "vip", name_ar: "باقة كبار التجار", price_yer: 50000, duration_days: 365, max_products: null },
] as const;

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { processStudioImage } from '@/lib/product-image';
import CommissionsPanel from '@/components/CommissionsPanel';

interface StoreRow {
  id: string;
  store_name: string;
  slug: string;
  city: string | null;
}

interface ProductRow {
  id: string;
  store_id: string;
  title: string;
  category: string | null;
  base_price: number;
  discount_price: number | null;
  stock_qty: number;
  image_url: string | null;
  is_active: boolean;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  store_id: string | null;
  title_snapshot: string;
  unit_price: number;
  quantity: number;
}

interface OrderRow {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  total_amount: number;
  status: string;
  created_at: string;
  items: OrderItemRow[];
}

const SUGGESTED_CATEGORIES = [
  'عسل ومنتجات نحل',
  'إلكترونيات وإكسسوارات',
  'أزياء وموضة',
  'مستلزمات المنزل',
  'عناية وجمال',
  'عام',
];

const ORDER_STATUSES: { value: string; label: string; badgeClass: string }[] = [
  { value: 'pending', label: 'قيد الانتظار', badgeClass: 'bg-amber-100 text-amber-900' },
  { value: 'processing', label: 'قيد التجهيز', badgeClass: 'bg-blue-100 text-blue-900' },
  { value: 'delivered', label: 'تم التوصيل', badgeClass: 'bg-emerald-100 text-emerald-900' },
  { value: 'cancelled', label: 'ملغي', badgeClass: 'bg-rose-100 text-rose-900' },
];

function getStatusMeta(status: string) {
  return (
    ORDER_STATUSES.find((s) => s.value === status) || {
      value: status,
      label: status || 'قيد الانتظار',
      badgeClass: 'bg-gray-100 text-gray-800',
    }
  );
}

function buildSlug(name: string) {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'store'}-${Date.now().toString(36)}`;
}

function formatYemenWhatsAppPhone(rawPhone: string) {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00967')) return digits.slice(2);
  if (digits.startsWith('967')) return digits;
  if (digits.startsWith('0')) return `967${digits.slice(1)}`;
  return `967${digits}`;
}

function buildVendorCustomerWhatsAppUrl(order: OrderRow, storeName: string, subtotal: number) {
  const phone = formatYemenWhatsAppPhone(order.customer_phone);
  const statusLabel = getStatusMeta(order.status).label;
  const lines = [
    `مرحباً *${order.customer_name}*، معك *${storeName}* عبر سوق باب اليمن الإلكتروني.`,
    `بخصوص طلبك رقم: ${order.id}`,
    `حالة الطلب الحالية: *${statusLabel}*`,
    `المنتجات: ${order.items.map((i) => `${i.title_snapshot} (×${i.quantity})`).join('، ')}`,
    `المبلغ: *${(subtotal || Number(order.total_amount)).toLocaleString('en-US')} ر.ي*`,
    `عنوان التوصيل: ${order.customer_address}`,
  ];
  const encoded = encodeURIComponent(lines.join('\n'));
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export default function VendorDashboardPage() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [showNewStoreForm, setShowNewStoreForm] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCity, setNewStoreCity] = useState('صنعاء');
  const [creatingStore, setCreatingStore] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('عسل ومنتجات نحل');
  const [basePrice, setBasePrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [stockQty, setStockQty] = useState('15');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("starter");
  const [updatingPlan, setUpdatingPlan] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeStore = useMemo(() => {
    return stores.find((s) => s.id === selectedStoreId) || null;
  }, [stores, selectedStoreId]);

  const activePlan = useMemo(() => {
    const pid = (activeStore as { plan_id?: string | null } | null)?.plan_id || "starter";
    return SUBSCRIPTION_TIERS.find((t) => t.id === pid) || SUBSCRIPTION_TIERS[0];
  }, [activeStore]);
  const vendorCommissionSummary = useMemo(() => {
    const storeOrders = (typeof orders !== "undefined" ? orders : []) as CommissionOrderLike[];
    const filtered = selectedStoreId
      ? storeOrders.filter((o) => !o.store_id || o.store_id === selectedStoreId)
      : storeOrders;
    return getVendorPendingCommission(filtered);
  }, [orders, selectedStoreId]);
  const isProductLimitReached =
    typeof activePlan.max_products === "number" && products.length >= activePlan.max_products;

  const activeStoreName = activeStore?.store_name || 'متجر باب اليمن';

  const parsedBase = Number(basePrice) || 0;
  const parsedDiscount = discountPrice ? Number(discountPrice) : null;
  const hasValidDiscount =
    parsedDiscount !== null && parsedDiscount > 0 && parsedBase > 0 && parsedDiscount < parsedBase;
  const effectivePreviewPrice = hasValidDiscount ? parsedDiscount : parsedBase;
  const discountPercentage = hasValidDiscount
    ? Math.round(((parsedBase - parsedDiscount) / parsedBase) * 100)
    : null;

  const refreshStores = async (preferredId?: string) => {
    const { data } = await supabase
      .from('stores')
      .select('id, store_name, slug, city, plan_id, subscription_status, subscription_expires_at')
      .order('created_at', { ascending: true });
    const list = (data as StoreRow[] | null) ?? [];
    setStores(list);
    if (preferredId && list.some((s) => s.id === preferredId)) {
      setSelectedStoreId(preferredId);
    } else if (list.length > 0 && !selectedStoreId) {
      setSelectedStoreId(list[0].id);
    }
  };

  const refreshProducts = async (storeId: string) => {
    const { data } = await supabase
      .from('products')
      .select('id, store_id, title, category, base_price, discount_price, stock_qty, image_url, is_active')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    setProducts((data as ProductRow[] | null) ?? []);
  };

  const refreshOrdersForStore = async (storeId: string) => {
    const { data: itemsData } = await supabase
      .from('order_items')
      .select('id, order_id, store_id, title_snapshot, unit_price, quantity')
      .eq('store_id', storeId);

    const storeItems = (itemsData as OrderItemRow[] | null) ?? [];
    if (storeItems.length === 0) {
      setOrders([]);
      return;
    }

    const orderIds = Array.from(new Set(storeItems.map((i) => i.order_id)));
    const { data: ordersData } = await supabase
      .from('orders')
      .select('id, store_id, customer_name, customer_phone, customer_address, total_amount, status, created_at, referral_code, marketing_commission, commission_status')
      .in('id', orderIds)
      .order('created_at', { ascending: false });

    const rawOrders = (ordersData as Omit<OrderRow, 'items'>[] | null) ?? [];
    const grouped: OrderRow[] = rawOrders.map((ord) => ({
      ...ord,
      items: storeItems.filter((it) => it.order_id === ord.id),
    }));

    setOrders(grouped);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('stores')
        .select('id, store_name, slug, city')
        .order('created_at', { ascending: true });
      if (cancelled) return;
      const list = (data as StoreRow[] | null) ?? [];
      setStores(list);
      if (list.length > 0) {
        setSelectedStoreId((prev) => prev || list[0].id);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedStoreId) return;
    let cancelled = false;
    (async () => {
      const { data: prodData } = await supabase
        .from('products')
        .select('id, store_id, title, category, base_price, discount_price, stock_qty, image_url, is_active')
        .eq('store_id', selectedStoreId)
        .order('created_at', { ascending: false });
      if (!cancelled) {
        setProducts((prodData as ProductRow[] | null) ?? []);
      }

      const { data: itemsData } = await supabase
        .from('order_items')
        .select('id, order_id, store_id, title_snapshot, unit_price, quantity')
        .eq('store_id', selectedStoreId);
      if (cancelled) return;

      const storeItems = (itemsData as OrderItemRow[] | null) ?? [];
      if (storeItems.length === 0) {
        setOrders([]);
        return;
      }

      const orderIds = Array.from(new Set(storeItems.map((i) => i.order_id)));
      const { data: ordersData } = await supabase
        .from('orders')
        .select('id, store_id, customer_name, customer_phone, customer_address, total_amount, status, created_at, referral_code, marketing_commission, commission_status')
        .in('id', orderIds)
        .order('created_at', { ascending: false });
      if (cancelled) return;

      const rawOrders = (ordersData as Omit<OrderRow, 'items'>[] | null) ?? [];
      const grouped: OrderRow[] = rawOrders.map((ord) => ({
        ...ord,
        items: storeItems.filter((it) => it.order_id === ord.id),
      }));
      setOrders(grouped);
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedStoreId]);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!newStoreName.trim()) {
      setMessage({ type: 'err', text: 'يرجى إدخال اسم المتجر الجديد.' });
      return;
    }

    setCreatingStore(true);
    const { data, error } = await supabase
      .from('stores')
      .insert({
        store_name: newStoreName.trim(),
        slug: buildSlug(newStoreName),
        city: newStoreCity.trim() || 'صنعاء',
      })
      .select('id, store_name, slug, city')
      .single();
    setCreatingStore(false);

    if (error || !data) {
      setMessage({ type: 'err', text: 'تعذر إنشاء المتجر: ' + (error?.message || '') });
      return;
    }

    setNewStoreName('');
    setShowNewStoreForm(false);
    setMessage({ type: 'ok', text: `تم إنشاء المتجر "${data.store_name}" وتفعيله كمتجر نشط!` });
    await refreshStores(data.id);
  };

  const handleStudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMessage(null);
    setUploadingImage(true);
    try {
      const result = await processStudioImage(file);
      setImageUrl(result.uploadUrl);
      setMessage({ type: 'ok', text: 'تم تجهيز صورة المنتج من الاستوديو بنجاح.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل الصورة من الاستوديو';
      setMessage({ type: 'err', text: msg });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    if (isProductLimitReached) {
      e.preventDefault();
      setMessage({
        type: "err",
        text: `وصلت للحد الأقصى للمنتجات (${activePlan.max_products}) في ${activePlan.name_ar}. قم بترقية الباقة لإضافة المزيد.`,
      });
      return;
    }
    e.preventDefault();
    setMessage(null);
    if (!selectedStoreId || !title.trim() || parsedBase <= 0) {
      setMessage({ type: 'err', text: 'يرجى اختيار المتجر وإدخال اسم المنتج والسعر الأساسي.' });
      return;
    }

    setSaving(true);
    const { error } = await supabase.from('products').insert({
      store_id: selectedStoreId,
      title: title.trim(),
      category: category.trim() || 'عام',
      base_price: parsedBase,
      discount_price: hasValidDiscount ? parsedDiscount : null,
      stock_qty: Math.max(0, Number(stockQty) || 0),
      image_url: imageUrl.trim() || null,
      is_active: isActive,
    });
    setSaving(false);

    if (error) {
      setMessage({ type: 'err', text: 'تعذر إضافة المنتج: ' + error.message });
      return;
    }

    setTitle('');
    setBasePrice('');
    setDiscountPrice('');
    setStockQty('15');
    setImageUrl('');
    setIsActive(true);
    setMessage({ type: 'ok', text: 'تم نشر المنتج بنجاح في المتجر!' });
    await refreshProducts(selectedStoreId);
    await refreshOrdersForStore(selectedStoreId);
  };

  
  const handleChangeSubscriptionPlan = async (planId: string) => {
      await supabase
        .from('orders')
        .update({ commission_status: 'paid', settled_at: new Date().toISOString() })
        .eq('store_id', selectedStoreId)
        .neq('commission_status', 'paid')
        .gt('marketing_commission', 0);
    if (!selectedStoreId) return;
      const plan = SUBSCRIPTION_TIERS.find((t) => t.id === planId) || SUBSCRIPTION_TIERS[0];
    setUpdatingPlan(true);
    const expiresAt = new Date(Date.now() + plan.duration_days * 86400000).toISOString();
    const { error } = await supabase
      .from("stores")
      .update({
        plan_id: plan.id,
        subscription_status: "active",
        subscription_expires_at: expiresAt,
      })
      .eq("id", selectedStoreId);
    setUpdatingPlan(false);
    if (error) {
      setMessage({ type: "err", text: "تعذر تحديث الباقة: " + error.message });
      return;
    }
    setSelectedPlanId(plan.id);
    setMessage({ type: "ok", text: `تم تفعيل ${plan.name_ar} (${plan.price_yer.toLocaleString("en-US")} ر.ي).` });
    await refreshStores(selectedStoreId);
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: string) => {
    setUpdatingOrderId(orderId);
    setMessage(null);
    const { error } = await supabase
      .from('orders')
      .update({ status: nextStatus })
      .eq('id', orderId);
    setUpdatingOrderId(null);

    if (error) {
      setMessage({ type: 'err', text: 'تعذر تحديث حالة الطلب: ' + error.message });
      return;
    }

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    setMessage({
      type: 'ok',
      text: `تم تحديث حالة الطلب إلى "${getStatusMeta(nextStatus).label}".`,
    });
  };

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  return (
    <main dir="rtl" className="min-h-screen bg-[#f4f4f6] pb-16 text-gray-900">
      <div className="mx-auto max-w-5xl space-y-5 px-4 pt-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff4747] text-base font-black text-white">
              ب
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-gray-900 sm:text-xl">
                لوحة تحكم البائع — سوق باب اليمن
              </h1>
              <p className="text-xs text-gray-500">إدارة المتاجر، المنتجات، صور الاستوديو، وحالات الطلبات</p>
            </div>
{/* بطاقة مستحقات عمولة التسويق 5% عند التجديد */}

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full border border-gray-300 bg-gray-50 px-3.5 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-100"
            >
              واجهة المتجر
            </Link>
            <Link
              href="/cart"
              className="rounded-full bg-[#ff4747] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#e63939]"
            >
              السلة
            </Link>
          </div>
      </div>
        </header>
          {message && (
            <div className={message.type === "ok" ? "rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 sm:text-sm" : "rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-900 sm:text-sm"}>
              {message.text}
            </div>
          )}

          <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-gray-700">
              المتجر النشط ({stores.length} متجر)
            </label>
            <button
              type="button"
              onClick={() => setShowNewStoreForm((v) => !v)}
              className="rounded-full bg-gray-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
            >
              {showNewStoreForm ? 'إغلاق نموذج المتجر' : '+ إضافة متجر جديد'}
            </button>
          </div>

          <select
            value={selectedStoreId}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-900"
          >
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.store_name} {s.city ? `(${s.city})` : ''}
              </option>
            ))}
          </select>

          {showNewStoreForm && (
            <form
              onSubmit={handleCreateStore}
              className="space-y-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3.5"
            >
              <h2 className="text-sm font-extrabold text-gray-900">إنشاء متجر جديد في المنصة</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={newStoreName}
                  onChange={(e) => setNewStoreName(e.target.value)}
                  placeholder="اسم المتجر (مثال: القليصي للعسل)"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                />
                <input
                  type="text"
                  value={newStoreCity}
                  onChange={(e) => setNewStoreCity(e.target.value)}
                  placeholder="المدينة (مثال: صنعاء)"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                />
              </div>
              <button
                type="submit"
                disabled={creatingStore}
                className="rounded-xl bg-[#ff4747] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#e01e3c] disabled:opacity-50"
              >
                {creatingStore ? 'جاري إنشاء المتجر...' : 'حفظ وتفعيل المتجر'}
              </button>
            </form>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-gray-900">
                طلبات المتجر ({filteredOrders.length})
              </h2>
              <p className="text-xs text-gray-500">تتبع الطلبات وتحديث حالتها ومراسلة العميل عبر واتساب</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  statusFilter === 'all'
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                الكل ({orders.length})
              </button>
              {ORDER_STATUSES.map((st) => (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setStatusFilter(st.value)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    statusFilter === st.value
                      ? 'bg-[#ff4747] text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-6 text-center text-xs font-semibold text-gray-500">
              لا توجد طلبات مسجلة لهذا المتجر ضمن الحالة المختارة حالياً.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const meta = getStatusMeta(order.status);
                const storeSubtotal = order.items.reduce(
                  (sum, it) => sum + Number(it.unit_price) * Number(it.quantity),
                  0
                );
                const whatsappHref = buildVendorCustomerWhatsAppUrl(
                  order,
                  activeStoreName,
                  storeSubtotal
                );

                return (
                  <div
                    key={order.id}
                    className="space-y-3 rounded-xl border border-gray-200 bg-gray-50/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-gray-900">
                            {order.customer_name}
                          </span>
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-gray-600">
                          الهاتف: {order.customer_phone} — العنوان: {order.customer_address}
                        </p>
                      </div>

                      <div className="text-left">
                        <p className="text-sm font-black text-[#ff2e4d]">
                          {(storeSubtotal || Number(order.total_amount)).toLocaleString('en-US')} ر.ي
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {new Date(order.created_at).toLocaleDateString('ar-YE')}
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-gray-200/70 rounded-lg bg-white px-3 py-1 text-xs">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between py-1.5">
                          <span className="font-semibold text-gray-800">
                            {item.title_snapshot} × {item.quantity}
                          </span>
                          <span className="font-bold text-gray-700">
                            {(Number(item.unit_price) * Number(item.quantity)).toLocaleString('en-US')} ر.ي
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-700">تحديث الحالة:</span>
                        {ORDER_STATUSES.map((st) => {
                          const isCurrent = order.status === st.value;
                          return (
                            <button
                              key={st.value}
                              type="button"
                              disabled={isCurrent || updatingOrderId === order.id}
                              onClick={() => handleUpdateOrderStatus(order.id, st.value)}
                              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                                isCurrent
                                  ? 'cursor-default bg-gray-900 text-white'
                                  : 'border border-gray-300 bg-white text-gray-800 hover:bg-gray-100 disabled:opacity-50'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>

                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#1ebe5d]"
                      >
                        مراسلة العميل واتساب
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs lg:col-span-2">
            <form onSubmit={handleAddProduct} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-gray-900">إضافة منتج جديد</h2>
                {discountPercentage !== null && (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-black text-[#ff2e4d]">
                    خصم {discountPercentage}%
                  </span>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700">اسم المنتج</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: عسل سدر يمني فاخر 1 كجم"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">التصنيف</label>
                  <input
                    type="text"
                    list="category-options"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="اختر أو اكتب تصنيفاً"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                  />
                  <datalist id="category-options">
                    {SUGGESTED_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">الكمية المتوفرة</label>
                  <input
                    type="number"
                    min="0"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">السعر الأساسي (ر.ي)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    placeholder="مثال: 45000"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-700">سعر الخصم (اختياري)</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    placeholder="مثال: 39000"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-dashed border-gray-300 bg-gray-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-gray-800">صورة المنتج من الاستوديو</span>
                  <label className="cursor-pointer rounded-full bg-gray-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-gray-800">
                    {uploadingImage ? 'جاري التجهيز...' : 'اختيار من الاستوديو'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleStudioFileChange}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="أو الصق رابط صورة مباشر https://..."
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
                />

                {imageUrl && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-semibold text-emerald-700">الصورة جاهزة للمعاينة والنشر</span>
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="text-xs font-bold text-[#ff2e4d] hover:underline"
                    >
                      إزالة الصورة
                    </button>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-gray-800">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#ff4747]"
                />
                نشر المنتج مباشرة في واجهة المتجر بعد الحفظ
              </label>

              <button
                type="submit"
                disabled={saving || uploadingImage}
                className="w-full rounded-xl bg-[#ff4747] py-3 text-sm font-extrabold text-white shadow-xs hover:bg-[#e01e3c] disabled:opacity-50"
              >
                {saving ? 'جاري نشر المنتج...' : 'نشر المنتج في المتجر'}
              </button>
            </form>
          </section>

          <aside className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <h2 className="text-sm font-extrabold text-gray-900">معاينة بطاقة المنتج</h2>
            <p className="text-[11px] text-gray-500">هكذا سيظهر المنتج للمتسوقين في الواجهة</p>

            <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-xs">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={title || 'معاينة المنتج'}
                  className="mb-2.5 h-36 w-full rounded-lg object-cover"
                />
              ) : (
                <div className="mb-2.5 flex h-36 w-full items-center justify-center rounded-lg bg-gray-100 px-2 text-center text-xs font-bold text-gray-500">
                  اختر صورة من الاستوديو للمعاينة
                </div>
              )}

              <p className="text-[11px] font-semibold text-gray-500">{activeStoreName}</p>
              <p className="mt-0.5 line-clamp-2 text-sm font-bold text-gray-900">
                {title.trim() || 'اسم المنتج سيظهر هنا'}
              </p>

              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-base font-black text-[#ff2e4d]">
                  {effectivePreviewPrice > 0 ? `${effectivePreviewPrice.toLocaleString('en-US')} ر.ي` : '0 ر.ي'}
                </span>
                {hasValidDiscount && (
                  <>
                    <span className="text-xs text-gray-400 line-through">
                      {parsedBase.toLocaleString('en-US')}
                    </span>
                    <span className="rounded bg-rose-100 px-1 py-0.5 text-[10px] font-bold text-[#ff2e4d]">
                      -{discountPercentage}%
                    </span>
                  </>
                )}
              </div>

              <div className="mt-3 rounded-lg bg-[#ff2e4d] py-1.5 text-center text-xs font-bold text-white">
                أضف للسلة
              </div>
            </div>
          </aside>
        </div>

        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <h2 className="mb-3 font-extrabold text-gray-900">منتجات المتجر ({products.length})</h2>
          <div className="divide-y divide-gray-100">
            {products.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="flex items-center gap-3">
                  {p.image_url ? (
                    <img
                      src={p.image_url}
                      alt={p.title}
                      className="h-12 w-12 rounded-lg border border-gray-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100 text-[10px] font-bold text-gray-500">
                      بدون صورة
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-gray-900">{p.title}</p>
                    <p className="text-xs text-gray-500">
                      {p.category || 'عام'} • المخزون: {p.stock_qty} •{' '}
                      {p.is_active ? 'نشط' : 'مخفي'}
                    </p>
                  </div>
                </div>
                <span className="font-extrabold text-[#ff2e4d]">
                  {(p.discount_price ?? p.base_price).toLocaleString('en-US')} ر.ي
                </span>
              </div>
            ))}
          </div>
        </section>
        <CommissionsPanel role="admin" />

      </div>
    </main>
  );
}
