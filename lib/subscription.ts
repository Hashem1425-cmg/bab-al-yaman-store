export interface SubscriptionStoreLike {
  id: string;
  plan_id?: string | null;
  subscription_status?: string | null;
  subscription_expires_at?: string | null;
  approval_status?: string | null;
  is_approved?: boolean | null;
}

export function isApprovedByAdmin(store: SubscriptionStoreLike | null | undefined): boolean {
  if (!store) return false;
  if (store.is_approved === true) return true;
  return store.approval_status === "approved";
}

export function hasActiveSubscription(store: SubscriptionStoreLike | null | undefined): boolean {
  if (!store) return false;
  if (!isApprovedByAdmin(store)) return false;
  if (!store.plan_id) return false;
  if (store.subscription_status !== "active") return false;
  if (!store.subscription_expires_at) return false;

  const expiresMs = new Date(store.subscription_expires_at).getTime();
  if (Number.isNaN(expiresMs)) return false;

  return expiresMs > Date.now();
}
