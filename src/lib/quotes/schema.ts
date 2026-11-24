import { z } from 'zod';

/** Quote request from the shop (models K/S and out-of-range configs). */
export const quoteSchema = z.object({
  modelCode: z.string().regex(/^[A-Z]$/),
  name: z.string().trim().min(1, 'Ange ditt namn').max(100),
  email: z.string().trim().email('Ange en giltig e-postadress').max(254),
  phone: z.string().trim().max(40).default(''),
  companyName: z.string().trim().max(150).default(''),
  orgNumber: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v === '' || /^\d{6}-?\d{4}$/.test(v), 'Ogiltigt organisationsnummer')
    .default(''),
  widthMm: z.number().int().min(100).max(10000).optional(),
  heightMm: z.number().int().min(100).max(10000).optional(),
  quantity: z.number().int().min(1).max(1000).optional(),
  message: z.string().trim().max(5000).default(''),
  /** Optional /designa import reference (quote_requests.id in the main project). */
  designRef: z.string().uuid().optional(),
});

export type QuoteInput = z.infer<typeof quoteSchema>;
