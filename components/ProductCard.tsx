'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { addToCart, getEffectivePrice, ProductItem } from '@/lib/cart';
import { useRouter } from 'next/navigation';
import { buildProductReferralUrl, captureVisitorReferralFromUrl, copyTextToClipboard, getOwnMarketerCode } from '@/lib/referral';

export default function ProductCard({ product }: { product: ProductItem }) {
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState(false);
  useEffect(() => { captureVisitorReferralFromUrl(); }, []);
  const price = getEffectivePrice(product);
  const hasDiscount =
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.base_price;

  const handleMarketProduct = async () => {
    const code = getOwnMarketerCode();
    if (!code) {
      router.push('/marketer');
      return;
    }
    const url = buildProductReferralUrl(String(product.id), code);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedPromo(true);
      setTimeout(() => setCopiedPromo(false), 1800);
    }
  };

  const handleAdd = () => {
    addToCart(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-4 text-gray-900 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
            {product.store_name || 'متجر باب اليمن'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleMarketProduct}
          className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
        >
          {copiedPromo ? '✓ نُسخ' : 'سوّق للمنتج'}
        </button>
        <Link
          href={`/products/${product.id}`}
          className="block text-base font-bold text-gray-900 hover:text-emerald-700"
        >
          {product.title}
        </Link>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-extrabold text-emerald-700">
            {price.toLocaleString('en-US')} ر.ي
          </span>
          {hasDiscount && (
            <span className="text-xs text-gray-400 line-through">
              {product.base_price.toLocaleString('en-US')}
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleAdd}
            className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 active:scale-[0.99]"
          >
            {added ? 'تمت الإضافة ✓' : 'أضف إلى السلة'}
          </button>
          <Link
            href={`/products/${product.id}`}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
          >
            التفاصيل
          </Link>
        </div>
      </div>
    </div>
  );
}
