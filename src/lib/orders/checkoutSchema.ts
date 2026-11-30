import { z } from 'zod';
import { ADD_ON_IDS, VALID_THICKNESSES } from '@/lib/pricing/types';

export const checkoutItemSchema = z.object({
  modelCode: z.string().regex(/^[A-Z]$/),
  widthMm: z.number().int().min(100).max(10000),
  heightMm: z.number().int().min(100).max(10000),
  thicknessMm: z.number().refine((v) => (VALID_THICKNESSES as readonly number[]).includes(v)),
  quantity: z.number().int().min(1).max(1000),
  openable: z.boolean().default(false),
  hingeSide: z.enum(['top', 'bottom', 'left', 'right']).nullable().default(null),
  openingDirection: z.enum(['out', 'in']).nullable().default(null),
  lockType: z.enum(['cylinder', 'padlock']).nullable().default(null),
  mounting: z.string().max(40).default('wall'),
  vinkeljarn: z.array(z.enum(['top', 'right', 'bottom', 'left'])).default([]),
  placement: z.string().max(20).default('outdoor'),
  wallMaterial: z.string().max(40).default(''),
  screwHoleMm: z.number().int().min(1).max(50).default(11),
  surface: z.string().max(40).default('svart'),
  ralCode: z.string().max(20).nullable().default(null),
  extraRustProtection: z.boolean().default(false),
  addOns: z.array(z.enum(ADD_ON_IDS)).default([]),
});

export type CheckoutItemInput = z.infer<typeof checkoutItemSchema>;

const addressSchema = z.object({
  name: z.string().trim().min(1).max(120),
  line1: z.string().trim().min(1).max(160),
  line2: z.string().trim().max(160).default(''),
  postcode: z.string().trim().regex(/^\d{3}\s?\d{2}$/, 'Ogiltigt postnummer'),
  city: z.string().trim().min(1).max(100),
  country: z.string().trim().default('SE'),
});

export const checkoutSchema = z
  .object({
    customerType: z.enum(['private', 'business']),
    name: z.string().trim().min(1, 'Ange namn').max(100),
    email: z.string().trim().email('Ange en giltig e-postadress').max(254),
    phone: z.string().trim().max(40).default(''),
    companyName: z.string().trim().max(150).default(''),
    orgNumber: z.string().trim().max(20).default(''),
    reference: z.string().trim().max(120).default(''),
    deliveryAddress: addressSchema,
    wantsInstallation: z.boolean().default(false),
    discountCode: z.string().trim().max(40).default(''),
    marketingConsent: z.boolean().default(false),
    utmCampaign: z.string().trim().max(60).default(''),
    paymentMethod: z.enum(['online', 'invoice']).default('online'),
    specConfirmed: z.literal(true, {
      errorMap: () => ({ message: 'Du måste bekräfta att du kontrollerat måtten och godkänner specifikationen' }),
    }),
    termsAccepted: z.literal(true, { errorMap: () => ({ message: 'Du måste acceptera köpvillkoren' }) }),
    angerrattAck: z.literal(true, {
      errorMap: () => ({ message: 'Du måste bekräfta att ångerrätten inte gäller måttbeställda varor' }),
    }),
    items: z.array(checkoutItemSchema).min(1, 'Varukorgen är tom'),
  })
  .refine((d) => d.customerType !== 'business' || d.companyName.length > 0, {
    message: 'Ange företagsnamn',
    path: ['companyName'],
  });

export type CheckoutInput = z.infer<typeof checkoutSchema>;
