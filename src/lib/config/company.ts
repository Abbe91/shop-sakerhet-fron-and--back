/**
 * Company settings — SEED DEFAULTS ONLY.
 *
 * At runtime these are editable in admin → Settings (DB `settings` table, Phase 6).
 * Never hard-code these values in components; read them from here (and later from the DB)
 * so they can change without a deploy. Org number and legal name are NOT final
 * (mission §0) — see docs/TODO.md.
 */
export const company = {
  brandName: 'Säkerhetab',
  // TODO(sakerhetab): final legal company name not confirmed — see docs/TODO.md.
  legalName: 'Säkerhetab',
  // TODO(sakerhetab): org number not final — see docs/TODO.md.
  orgNumber: '',
  vatNumber: '',
  since: 1990,
  parentCompany: 'MSXTRA',
  parentSince: 1990,
  manufacturingPartner: 'Börjessons Plåt, Rönnäng',
  email: 'info@sakerhetab.se',
  phoneDisplay: '031-21 05 10',
  // Business rules surfaced in copy — all editable later.
  vatRate: 0.25,
  warrantyYears: 3,
  deliveryWeeks: 4,
  // Installation/site visits only in the Gothenburg area for now (mission §0).
  installationArea: 'Göteborgsområdet',
  // Delivery across all of Sweden.
  deliveryArea: 'Hela Sverige',
  approvedForFskatt: true,
  mainSiteUrl: 'https://sakerhetab.se',
  designerUrl: 'https://sakerhetab.se/designa',
  bankgiro: '',
} as const;

export type Company = typeof company;
