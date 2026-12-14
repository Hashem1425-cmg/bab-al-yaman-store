export interface ProductItem {
  id: string;
  store_id: string;
  store_name?: string;
  title: string;
  base_price: number;
  discount_price: number | null;
  image_url?: string | null;
}

export interface CartItem extends ProductItem {
  quantity: number;
}

const CART_STORAGE_KEY = 'bab_al_yemen_cart_v1';

export function getCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event('cart-updated'));
}

export function addToCart(product: ProductItem, qty = 1): CartItem[] {
  const current = getCart();
  const existingIndex = current.findIndex((item) => item.id === product.id);
  if (existingIndex > -1) {
    current[existingIndex].quantity += qty;
  } else {
    current.push({ ...product, quantity: qty });
  }
  saveCart(current);
  return current;
}

export function updateCartQty(productId: string, quantity: number): CartItem[] {
  const current = getCart();
  const updated =
    quantity <= 0
      ? current.filter((item) => item.id !== productId)
      : current.map((item) => (item.id === productId ? { ...item, quantity } : item));
  saveCart(updated);
  return updated;
}

export function clearCart(): void {
  saveCart([]);
}

export function getEffectivePrice(item: Pick<ProductItem, 'base_price' | 'discount_price'>): number {
  return item.discount_price !== null && item.discount_price > 0
    ? item.discount_price
    : item.base_price;
}

export function groupCartByStore(items: CartItem[]) {
  const map = new Map<string, { storeId: string; storeName: string; items: CartItem[]; subtotal: number }>();
  for (const item of items) {
    const storeId = item.store_id || 'default-store';
    const storeName = item.store_name || 'متجر في سوق باب اليمن';
    const price = getEffectivePrice(item);
    const lineTotal = price * item.quantity;

    const existing = map.get(storeId);
    if (existing) {
      existing.items.push(item);
      existing.subtotal += lineTotal;
    } else {
      map.set(storeId, {
        storeId,
        storeName,
        items: [item],
        subtotal: lineTotal,
      });
    }
  }
  return Array.from(map.values());
}
