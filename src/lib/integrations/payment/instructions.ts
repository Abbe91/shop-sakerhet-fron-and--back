import { formatKronor } from '@/lib/money';

/** Pure payment-instruction text (shown at checkout-completion and on the order page). */
export function manualInstructions(amountOre: number, orderNumber: string, bankgiro: string): string {
  const bg = bankgiro || '[bankgiro anges]';
  return `Betala ${formatKronor(amountOre)} till bankgiro ${bg}. Ange ordernummer ${orderNumber} som meddelande. Produktionen startar när betalningen registrerats.`;
}

export function invoiceInstructions(orderNumber: string): string {
  return `En faktura skickas till din e-post/adress med 30 dagars betalningsvillkor. Produktionen startar enligt överenskommelse. Ordernummer ${orderNumber}.`;
}

export function paymentInstructions(
  provider: string,
  amountOre: number,
  orderNumber: string,
  bankgiro: string,
): string {
  return provider === 'invoice' ? invoiceInstructions(orderNumber) : manualInstructions(amountOre, orderNumber, bankgiro);
}
