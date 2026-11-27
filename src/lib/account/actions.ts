'use server';

import { getSessionUser, getMyOrderDetail } from './queries';
import { approveDrawing, requestDrawingChanges, type ApprovalResult } from '@/lib/orders/approval.server';
import { recordConsent, unsubscribeByEmail } from '@/lib/marketing/consent';

/** Toggle the logged-in customer's newsletter subscription. Explicit, logged. */
export async function setMyMarketingConsent(subscribe: boolean): Promise<{ ok: boolean; error?: string }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: 'Du måste vara inloggad.' };
  if (subscribe) await recordConsent({ email: user.email, source: 'account' });
  else await unsubscribeByEmail(user.email, { kind: 'customer', id: user.id });
  return { ok: true };
}

/** Approve the current drawing for one of the logged-in customer's orders. */
export async function approveMyOrder(orderNumber: string): Promise<ApprovalResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: 'Du måste vara inloggad.' };
  const order = await getMyOrderDetail(orderNumber, user.email);
  if (!order) return { ok: false, error: 'Ordern hittades inte.' };
  return approveDrawing(order.orderId, { kind: 'customer', id: user.id });
}

/** Request changes to the current drawing. */
export async function requestChangesMyOrder(orderNumber: string, comment: string): Promise<ApprovalResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: 'Du måste vara inloggad.' };
  if (!comment.trim()) return { ok: false, error: 'Beskriv vilka ändringar du önskar.' };
  const order = await getMyOrderDetail(orderNumber, user.email);
  if (!order) return { ok: false, error: 'Ordern hittades inte.' };
  return requestDrawingChanges(order.orderId, { kind: 'customer', id: user.id }, comment);
}
