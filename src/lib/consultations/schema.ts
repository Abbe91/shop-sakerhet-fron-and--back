import { z } from 'zod';
import { checkoutItemSchema } from '@/lib/orders/checkoutSchema';

export const consultationSchema = z.object({
  config: checkoutItemSchema,
  modelName: z.string().trim().max(120).default(''),
  name: z.string().trim().min(1, 'Ange ditt namn').max(100),
  email: z.string().trim().email('Ange en giltig e-postadress').max(254),
  phone: z.string().trim().max(40).default(''),
  preferredContactTime: z.string().trim().max(120).default(''),
  note: z.string().trim().max(5000).default(''),
  /** Storage path in the private consultation-uploads bucket (optional). */
  photoPath: z.string().trim().max(300).default(''),
  marketingConsent: z.boolean().default(false),
});

export type ConsultationInput = z.infer<typeof consultationSchema>;

export type ConsultationResult =
  | { ok: true; quoteNumber: string }
  | { ok: false; error: string };
