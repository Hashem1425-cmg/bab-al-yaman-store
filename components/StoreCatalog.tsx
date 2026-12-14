'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';
import { ProductItem } from '@/lib/cart';

export interface CatalogProduct extends ProductItem {
  category?: string | null;
}

export default function StoreCatalog({ products }: { products: CatalogProduct[] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('الكل');
  const [selectedStore, setSelectedStore] = useState('الكل');

  const categories = useMemo(() => {
    const set = new Set<string>(['الكل']);
    for (const p of products) {
      if (p.category && p.category.trim()) {
        set.add(p.category.trim());
      }
    }
    return Array.from(set);
  }, [products]);

  const stores = useMemo(() => {
    const set = new Set<string>(['الكل']);
    for (const p of products) {
      if (p.store_name && p.store_name.trim()) {
        set.add(p.store_name.trim());
      }
    }
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.store_name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);

      const matchesCategory =
        selectedCategory === 'الكل' || (p.category || 'عام') === selectedCategory;

      const matchesStore =
        selectedStore === 'الكل' || (p.store_name || '') === selectedStore;

      return matchesQuery && matchesCategory && matchesStore;
    });
  }, [products, searchQuery, selectedCategory, selectedStore]);

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 text-gray-900 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-bold text-gray-700">بحث عن منتج</label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المنتج أو المتجر..."
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">التصنيف</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">المتجر</label>
            <select
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            >
              {stores.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-600">
          <span>
            النتائج المعروضة: <strong className="text-gray-900">{filteredProducts.length}</strong> من{' '}
            <strong className="text-gray-900">{products.length}</strong>
          </span>

          {(searchQuery || selectedCategory !== 'الكل' || selectedStore !== 'الكل') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('الكل');
                setSelectedStore('الكل');
              }}
              className="font-semibold text-emerald-700 hover:underline"
            >
              إعادة ضبط الفلاتر
            </button>
          )}
        </div>
      </section>

      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-700 shadow-sm">
          <p className="font-semibold">لا توجد منتجات مطابقة لخيارات البحث أو التصفية الحالية.</p>
          <Link
            href="/vendor"
            className="mt-3 inline-block rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            إضافة منتج من لوحة البائع
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
