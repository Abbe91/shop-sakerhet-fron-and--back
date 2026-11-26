/**
 * Repair text that is UTF-8 wrongly decoded as Latin-1 ("mojibake"), e.g. a filename
 * "Skärmbild" that was stored as "SkÃ¤rmbild". Returns the input unchanged if it doesn't
 * look mis-encoded or if re-decoding would produce invalid UTF-8.
 */
export function repairMojibake(input: string): string {
  if (!input || !/Ã|Â|â€/.test(input)) return input;
  try {
    const repaired = Buffer.from(input, 'latin1').toString('utf8');
    if (repaired && !repaired.includes('�')) return repaired;
  } catch {
    /* fall through to original */
  }
  return input;
}
