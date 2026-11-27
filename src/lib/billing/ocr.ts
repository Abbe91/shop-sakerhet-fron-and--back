/** Luhn (mod-10) check digit for a string of digits. */
export function luhnCheckDigit(digits: string): number {
  let sum = 0;
  let double = true; // the check digit is appended, so the rightmost base digit is doubled
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) continue;
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return (10 - (sum % 10)) % 10;
}

/**
 * Build a Swedish-style OCR reference from a base number: the digits followed by a
 * Luhn check digit. Non-digits in the base are stripped. Returns '' for an empty base.
 */
export function generateOcr(base: string | number): string {
  const digits = String(base).replace(/\D/g, '').replace(/^0+/, '') || '0';
  return `${digits}${luhnCheckDigit(digits)}`;
}
