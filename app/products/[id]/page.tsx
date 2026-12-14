import { Suspense } from 'react';
import Link from 'next/link';
import ProductDetailClient from '@/components/ProductDetailClient';

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

async function ProductContent({ params }: ProductPageProps) {
  const { id } = await params;
  return <ProductDetailClient productId={id} />;
}

export default function ProductDetailPage({ params }: ProductPageProps) {
  return (
    <main dir="rtl" className="min-h-screen bg-gray-100 p-4 text-gray-900 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <Link
            href="/"
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
          >
            ← العودة للمتجر
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/vendor"
              className="rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              لوحة البائع
            </Link>
            <Link
              href="/cart"
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              السلة
            </Link>
          </div>
        </header>

        <Suspense
          fallback={
            <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm font-bold text-gray-500 shadow-sm">
              جاري تحميل تفاصيل المنتج...
            </div>
          }
        >
          <ProductContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
