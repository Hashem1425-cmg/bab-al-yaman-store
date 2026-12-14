'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { addToCart, getEffectivePrice, updateCartQty } from '@/lib/cart';
import { captureVisitorReferralFromUrl } from '@/lib/referral';

export interface ProductDetailData {
  id: string;
  store_id: string;
  store_name: string;
  store_city?: string | null;
  title: string;
  category?: string | null;
  base_price: number;
  discount_price: number | null;
  stock_qty?: number;
  image_url: string | null;
}

interface ProductDetailClientProps {
  product?: ProductDetailData | null;
  productId?: string;
}

interface RawDetailRow {
  id: string;
  store_id: string;
  title: string;
  category: string | null;
  base_price: number | string;
  discount_price: number | string | null;
  stock_qty: number | null;
  image_url: string | null;
  stores:
    | { store_name: string; city?: string | null }
    | { store_name: string; city?: string | null }[]
    | null;
}

export default function ProductDetailClient({
  product: initialProduct = null,
  productId,
}: ProductDetailClientProps) {
  useEffect(() => { captureVisitorReferralFromUrl(); }, []);
  const [product, setProduct] = useState<ProductDetailData | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct && Boolean(productId));
  const [qty, setQty] = useState(1);
  const [addedMsg, setAddedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialProduct || !productId) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from('products')
        .select('id, store_id, title, category, base_price, discount_price, stock_qty, image_url, stores(store_name, city)')
        .eq('id', productId)
        .single();

      if (!active) return;
      if (data) {
        const row = data as RawDetailRow;
        const storeObj = Array.isArray(row.stores) ? row.stores[0] : row.stores;
        setProduct({
          id: row.id,
          store_id: row.store_id,
          store_name: storeObj?.store_name || 'متجر باب اليمن',
          store_city: storeObj?.city || null,
          title: row.title,
          category: row.category || 'عام',
          base_price: Number(row.base_price),
          discount_price: row.discount_price !== null ? Number(row.discount_price) : null,
          stock_qty: row.stock_qty ?? 10,
          image_url: row.image_url,
        });
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [initialProduct, productId]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm font-bold text-gray-500 shadow-sm">
        جاري تحميل تفاصيل المنتج...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-bold text-gray-700">تعذر العثور على المنتج المطلوب.</p>
        <Link
          href="/"
          className="inline-block rounded-xl bg-[#ff4747] px-4 py-2 text-xs font-extrabold text-white"
        >
          العودة إلى المتجر
        </Link>
      </div>
    );
  }

  const effectivePrice = getEffectivePrice(product);
  const hasDiscount =
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.base_price;
  const pct = hasDiscount
    ? Math.round(
        ((product.base_price - Number(product.discount_price)) / product.base_price) * 100
      )
    : null;

  const handleAddToCart = () => {
    const safeQty = Math.max(1, qty);
    addToCart({
      id: product.id,
      store_id: product.store_id,
      store_name: product.store_name,
      title: product.title,
      base_price: product.base_price,
      discount_price: product.discount_price,
      image_url: product.image_url,
    });
    if (safeQty > 1) {
      updateCartQty(product.id, safeQty);
    }
    setAddedMsg(`تمت إضافة (${safeQty}) من "${product.title}" إلى السلة.`);
    setTimeout(() => setAddedMsg(null), 2500);
  };

  return (
    <section className="grid grid-cols-1 gap-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:grid-cols-2">
      <div>
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.title}
            className="h-72 w-full rounded-xl border border-gray-100 object-cover sm:h-80"
          />
        ) : (
          <div className="flex h-72 w-full items-center justify-center rounded-xl bg-gray-100 text-sm font-bold text-gray-400 sm:h-80">
            لا توجد صورة للمنتج
          </div>
        )}
      </div>

      <div className="flex flex-col justify-between space-y-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-500">
            <span>{product.store_name}</span>
            {product.store_city && <span>• {product.store_city}</span>}
            {product.category && <span>• {product.category}</span>}
          </div>

          <h1 className="text-xl font-black text-gray-900 sm:text-2xl">{product.title}</h1>

          <div className="flex items-baseline gap-2.5 pt-1">
            <span className="text-2xl font-black text-[#ff2e4d]">
              {effectivePrice.toLocaleString('en-US')} ر.ي
            </span>
            {hasDiscount && (
              <>
                <span className="text-sm text-gray-400 line-through">
                  {product.base_price.toLocaleString('en-US')}
                </span>
                <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-extrabold text-[#ff2e4d]">
                  خصم {pct}%
                </span>
              </>
            )}
          </div>

          {typeof product.stock_qty === 'number' && (
            <p className="text-xs font-semibold text-gray-600">
              الكمية المتوفرة: {product.stock_qty}
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-gray-100 pt-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-gray-700">الكمية:</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="h-8 w-8 rounded-lg border border-gray-300 bg-white text-sm font-bold"
            >
              -
            </button>
            <span className="w-8 text-center text-sm font-black">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              className="h-8 w-8 rounded-lg border border-gray-300 bg-white text-sm font-bold"
            >
              +
            </button>
          </div>

          {addedMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-bold text-emerald-900">
              {addedMsg}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleAddToCart}
              className="flex-1 rounded-xl bg-[#ff4747] py-3 text-sm font-extrabold text-white hover:bg-[#e01e3c]"
            >
              أضف إلى السلة
            </button>
            <Link
              href="/cart"
              className="rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-xs font-extrabold text-gray-900 hover:bg-gray-100"
            >
              الذهاب للسلة
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
