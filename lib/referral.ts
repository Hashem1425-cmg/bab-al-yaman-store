import { calculateMarketingCommission, type CartItem } from '@/lib/cart';

export const VISITOR_REF_KEY = 'bab_al_yaman_ref_code';
export const MARKETER_OWN_CODE_KEY = 'bab_al_yaman_marketer_code';

export function normalizeRefCode(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
}

export function getOwnMarketerCode(): string {
  if (typeof window === 'undefined') return '';
  return normalizeRefCode(window.localStorage.getItem(MARKETER_OWN_CODE_KEY) || '');
}

export function setOwnMarketerCode(code: string): string {
  const clean = normalizeRefCode(code);
  if (typeof window !== 'undefined') {
    if (clean) {
      window.localStorage.setItem(MARKETER_OWN_CODE_KEY, clean);
    } else {
      window.localStorage.removeItem(MARKETER_OWN_CODE_KEY);
    }
  }
  return clean;
}

export function captureVisitorReferralFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const ref = normalizeRefCode(params.get('ref') || '');
  if (ref) {
    window.localStorage.setItem(VISITOR_REF_KEY, ref);
    return ref;
  }
  return normalizeRefCode(window.localStorage.getItem(VISITOR_REF_KEY) || '');
}

export function buildStoreReferralUrl(code: string): string {
  const clean = normalizeRefCode(code);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return clean ? `${origin}/?ref=${encodeURIComponent(clean)}` : `${origin}/`;
}

export function buildProductReferralUrl(productId: string, code: string): string {
  const clean = normalizeRefCode(code);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const base = `${origin}/products/${encodeURIComponent(productId)}`;
  return clean ? `${base}?ref=${encodeURIComponent(clean)}` : base;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function buildOrderReferralPayload(items: CartItem[]) {
  const { commissionAmount, referralCode } = calculateMarketingCommission(items);

  return {
    referral_code: referralCode,
    marketing_commission: referralCode ? commissionAmount : 0,
  };
}
