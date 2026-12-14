'use client';

import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { addToCart, getEffectivePrice } from '@/lib/cart';
import { CatalogProduct } from '@/components/StoreCatalog';
import { useRouter } from 'next/navigation';
import { buildProductReferralUrl, captureVisitorReferralFromUrl, copyTextToClipboard, getOwnMarketerCode } from '@/lib/referral';

const COUPONS = [
  { id: 'c1', code: 'YEMEN50', discount: 'خصم 500 ر.ي', minOrder: 'على الطلبات فوق 5,000 ر.ي' },
  { id: 'c2', code: 'BAB100', discount: 'خصم 1,000 ر.ي', minOrder: 'على الطلبات فوق 15,000 ر.ي' },
  { id: 'c3', code: 'VIP200', discount: 'خصم 2,000 ر.ي', minOrder: 'على الطلبات فوق 30,000 ر.ي' },
];

export default function AliExpressStorefront({ products }: { products: CatalogProduct[] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('الكل');
  const [selectedStore, setSelectedStore] = useState('الكل');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const router = useRouter();
  const [copiedPromoId, setCopiedPromoId] = useState<string | null>(null);
  useEffect(() => { captureVisitorReferralFromUrl(); }, []);
  const handleMarketItem = async (productId: string | number) => {
    const code = getOwnMarketerCode();
    if (!code) {
      router.push('/marketer');
      return;
    }
    const url = buildProductReferralUrl(String(productId), code);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      const key = String(productId);
      setCopiedPromoId(key);
      setTimeout(() => setCopiedPromoId((prev) => (prev === key ? null : prev)), 1800);
    }
  };
  const [addedId, setAddedId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(['الكل']);
    for (const p of products) {
      if (p.category && p.category.trim()) set.add(p.category.trim());
    }
    return Array.from(set);
  }, [products]);

  const stores = useMemo(() => {
    const set = new Set<string>(['الكل']);
    for (const p of products) {
      if (p.store_name && p.store_name.trim()) set.add(p.store_name.trim());
    }
    return Array.from(set);
  }, [products]);

  const topDeals = useMemo(() => {
    const discounted = products.filter(
      (p) => p.discount_price !== null && p.discount_price > 0 && p.discount_price < p.base_price
    );
    return (discounted.length > 0 ? discounted : products).slice(0, 6);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.store_name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'الكل' || (p.category || 'عام') === selectedCategory;
      const matchesStore = selectedStore === 'الكل' || (p.store_name || '') === selectedStore;
      return matchesQuery && matchesCategory && matchesStore;
    });
  }, [products, searchQuery, selectedCategory, selectedStore]);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {}
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const handleQuickAdd = (product: CatalogProduct) => {
    addToCart(product, 1);
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1200);
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#f4f4f6] pb-24 text-gray-900">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white px-4 py-3 shadow-xs">
        <div className="mx-auto max-w-6xl space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#ff4747] text-sm font-extrabold text-white">
                ب
              </span>
              <div>
                <h1 className="text-base font-extrabold leading-tight text-gray-900 sm:text-lg">
                  سوق باب اليمن الإلكتروني
                </h1>
                <p className="text-[11px] text-gray-500">منصة تسوق عربية متعددة البائعين</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/vendor"
                className="rounded-full border border-gray-300 bg-gray-50 px-3 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-100"
              >
                لوحة البائع
              </Link>
              <Link
                href="/cart"
                className="rounded-full bg-[#ff4747] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#e63939]"
              >
                السلة
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border-2 border-gray-900 bg-white pr-3 pl-1 py-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن منتج، عسل، أو متجر..."
              className="w-full bg-transparent text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-2 text-xs font-bold text-gray-500"
              >
                مسح
              </button>
            )}
            <button
              type="button"
              className="rounded-full bg-gray-900 px-4 py-1.5 text-xs font-bold text-white"
            >
              بحث
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-4">
        <section className="overflow-hidden rounded-2xl bg-gradient-to-l from-[#ff2e4d] via-[#ff4747] to-[#ff7a2f] p-5 text-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-bold">
                عروض سوق باب اليمن اليوم
              </span>
              <h2 className="text-xl font-black sm:text-2xl">
                خصومات فورية وتشكيلة متنوعة من التجار
              </h2>
              <p className="text-xs text-white/90 sm:text-sm">
                اختر منتجاتك من أكثر من متجر وأتمم طلبك في سلة واحدة منظمة
              </p>
            </div>
            <a
              href="#all-products"
              className="w-fit rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#ff2e4d] shadow-xs hover:bg-gray-100"
            >
              تصفح المنتجات ↓
            </a>
          </div>
        </section>

        {topDeals.length > 0 && (
          <section className="rounded-2xl bg-gradient-to-b from-[#ff3b5c] to-[#ff1e42] p-3.5 text-white shadow-sm">
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold">عروض فورية مختارة</h2>
                <span className="rounded-md bg-gray-900 px-2 py-0.5 text-[10px] font-bold text-white">
                  الأكثر طلباً
                </span>
              </div>
              <a href="#all-products" className="text-xs font-bold text-white/95 hover:underline">
                الكل &lt;
              </a>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-1">
              {topDeals.map((item) => {
                const price = getEffectivePrice(item);
                const hasDiscount =
                  item.discount_price !== null &&
                  item.discount_price > 0 &&
                  item.discount_price < item.base_price;
                const discountPct = hasDiscount
                  ? Math.round(((item.base_price - price) / item.base_price) * 100)
                  : null;

                return (
                  <div
                    key={item.id}
                    className="w-40 shrink-0 rounded-xl bg-white p-2.5 text-gray-900 shadow-xs"
                  >
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="mb-2 h-24 w-full rounded-lg object-cover"
                      />
                    ) : (
                      <div className="mb-2 flex h-24 w-full items-center justify-center rounded-lg bg-gray-100 px-2 text-center text-[11px] font-bold text-gray-500">
                        {item.store_name || 'متجر باب اليمن'}
                      </div>
                    )}

                    <Link
                      href={`/products/${item.id}`}
                      className="block truncate text-xs font-bold text-gray-900 hover:text-[#ff2e4d]"
                    >
                      {item.title}
                    </Link>

                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-sm font-black text-[#ff2e4d]">
                        {price.toLocaleString('en-US')} ر.ي
                      </span>
                      {discountPct !== null && (
                        <span className="rounded bg-rose-100 px-1 py-0.5 text-[10px] font-bold text-[#ff2e4d]">
                          -{discountPct}%
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleQuickAdd(item)}
                      className="mt-2 w-full rounded-lg bg-[#ff2e4d] py-1.5 text-[11px] font-bold text-white hover:bg-[#e01e3c]"
                    >
                      {addedId === item.id ? 'تمت الإضافة ✓' : 'أضف للسلة'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="rounded-2xl bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-gray-900">قسائم وعروض المتسوقين</h2>
            <span className="text-[11px] text-gray-500">انسخ الكود واستخدمه عند الطلب</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {COUPONS.map((coupon) => (
              <div
                key={coupon.id}
                className="flex flex-col justify-between rounded-xl border border-rose-100 bg-rose-50/70 p-3"
              >
                <div>
                  <p className="text-base font-black text-[#ff2e4d]">{coupon.discount}</p>
                  <p className="text-[11px] text-gray-600">{coupon.minOrder}</p>
                  <p className="mt-1 text-xs font-bold text-gray-800">الكود: {coupon.code}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(coupon.code)}
                  className="mt-2.5 w-full rounded-full bg-[#ff2e4d] py-1.5 text-xs font-bold text-white hover:bg-[#e01e3c]"
                >
                  {copiedCode === coupon.code ? 'تم النسخ ✓' : 'نسخ الكود'}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section id="all-products" className="space-y-3 rounded-2xl bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-gray-900">
              جميع المنتجات ({filteredProducts.length})
            </h2>

            <select
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800"
            >
              {stores.map((st) => (
                <option key={st} value={st}>
                  المتجر: {st}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-gray-600 shadow-xs">
            لا توجد منتجات مطابقة لبحثك الحالي.
          </div>
        ) : (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {filteredProducts.map((product) => {
              const price = getEffectivePrice(product);
              const hasDiscount =
                product.discount_price !== null &&
                product.discount_price > 0 &&
                product.discount_price < product.base_price;

              return (
                <article
                  key={product.id}
                  className="flex flex-col justify-between rounded-xl border border-gray-100 bg-white p-3 shadow-xs"
                >
                  <div>
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.title}
                        className="mb-2 h-28 w-full rounded-lg object-cover"
                      />
                    ) : (
                      <div className="mb-2 flex h-28 w-full items-center justify-center rounded-lg bg-gray-100 px-2 text-center">
                        <span className="line-clamp-2 text-xs font-bold text-gray-600">
                          {product.store_name || 'متجر باب اليمن'}
                        </span>
                      </div>
                    )}

                    <button
                    type="button"
                    onClick={() => handleMarketItem(product.id)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                  >
                    {copiedPromoId === String(product.id) ? '✓ نُسخ' : 'سوّق للمنتج'}
                  </button>
                  <Link
                    href={`/products/${product.id}`}
                      className="line-clamp-2 text-sm font-bold text-gray-900 hover:text-[#ff2e4d]"
                    >
                      {product.title}
                    </Link>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="text-sm font-black text-[#ff2e4d]">
                        {price.toLocaleString('en-US')} ر.ي
                      </span>
                      {hasDiscount && (
                        <span className="text-[11px] text-gray-400 line-through">
                          {product.base_price.toLocaleString('en-US')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(product)}
                        className="flex-1 rounded-lg bg-[#ff2e4d] py-1.5 text-xs font-bold text-white hover:bg-[#e01e3c]"
                      >
                        {addedId === product.id ? 'أُضيف ✓' : 'أضف للسلة'}
                      </button>
                      <Link
                        href={`/products/${product.id}`}
                        className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[11px] font-bold text-gray-700 hover:bg-gray-100"
                      >
                        تفاصيل
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      <nav className="fixed right-0 bottom-0 left-0 z-30 border-t border-gray-200 bg-white px-2 py-2.5 shadow-md">
        <div className="mx-auto flex max-w-md items-center justify-around text-xs font-bold">
          <Link href="/" className="text-[#ff2e4d]">
            الرئيسية
          </Link>
          <a href="#all-products" className="text-gray-600">
            المتاجر
          </a>
          <Link href="/cart" className="text-gray-600">
            السلة
          </Link>
          <Link href="/vendor" className="text-gray-600">
            لوحة البائع
          </Link>
        </div>
      </nav>
    </div>
  );
}
