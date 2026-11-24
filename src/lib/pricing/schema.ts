import { z } from 'zod';
import { ADD_ON_IDS, GRILLE_LIMITS, VALID_THICKNESSES } from './types';

/**
 * Zod schema for an incoming price request. Validation at the boundary (mission §4.1).
 * Width/height use the default grille limits; per-model limits are additionally enforced
 * by the configurator/API against the `models` table.
 */
export const priceRequestSchema = z.object({
  widthMm: z
    .number()
    .int()
    .min(GRILLE_LIMITS.minWidthMm)
    .max(GRILLE_LIMITS.maxWidthMm),
  heightMm: z
    .number()
    .int()
    .min(GRILLE_LIMITS.minHeightMm)
    .max(GRILLE_LIMITS.maxHeightMm),
  thicknessMm: z
    .number()
    .refine((v) => (VALID_THICKNESSES as readonly number[]).includes(v), {
      message: 'thicknessMm must be one of 4, 6, 8, 10, 12',
    }),
  quantity: z.number().int().min(1).max(GRILLE_LIMITS.maxQuantity),
  addOns: z.array(z.enum(ADD_ON_IDS)).default([]),
  /** Freight in öre; optional, non-negative integer. */
  freightOre: z.number().int().min(0).optional(),
});

export type PriceRequestInput = z.infer<typeof priceRequestSchema>;
