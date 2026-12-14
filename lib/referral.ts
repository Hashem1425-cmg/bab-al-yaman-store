import { calculateMarketingCommission, type CartItem } from '@/lib/cart';

export function buildOrderReferralPayload(items: CartItem[]) {
  const { commissionAmount, referralCode } = calculateMarketingCommission(items);

  return {
    referral_code: referralCode,
    marketing_commission: referralCode ? commissionAmount : 0,
  };
}
