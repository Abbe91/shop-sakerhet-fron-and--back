-- ─────────────────────────────────────────────────────────────────────────────
-- seed.sql — realistic test data for shop.sakerhetab.se
-- Run with the service_role (bypasses RLS), e.g. `supabase db reset` / psql.
-- Idempotent where practical (on conflict do nothing). Prices in öre.
-- Values mirror src/lib/pricing SEED_COEFFICIENTS — keep in sync.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

-- Price settings ---------------------------------------------------------------
insert into public.price_settings (id, tb, vat_rate, round_to_ore)
values (true, 0.5000, 0.2500, 1000)
on conflict (id) do update set tb = excluded.tb, vat_rate = excluded.vat_rate, round_to_ore = excluded.round_to_ore;

-- Thickness prices (öre/m²). *derived = confirm with Peter (see docs/TODO.md).
insert into public.thickness_prices (thickness_mm, cost_per_m2_ore, is_derived) values
  (4,  83200,  true),
  (6,  114500, false),
  (8,  145800, false),
  (10, 177100, true),
  (12, 208400, true)
on conflict (thickness_mm) do update
  set cost_per_m2_ore = excluded.cost_per_m2_ore, is_derived = excluded.is_derived;

-- Extras / add-ons (öre). Codes must match src/lib/pricing/types.ts AddOnId.
insert into public.extras (code, label, description, category, cost_ore, sort_order) values
  ('lackering',       'Pulverlackering (standardfärg)', 'RAL 9005 eller 9016', 'surface', 50000, 10),
  ('extraLack',       'Annan RAL-färg',                 'Tillägg för icke-standardfärg', 'surface', 50000, 20),
  ('galvning',        'Varmförzinkning + pulverlack',   '', 'surface', 30000, 30),
  ('gangjarn',        'Gångjärn (öppningsbart)',        'Gångjärnssats', 'hinge', 47300, 40),
  ('bygelHang',       'Hänglåsbeslag',                  'Bygel för hänglås', 'lock', 52500, 50),
  ('las',             'Cylinderlås',                    'Låscylinder med beslag', 'lock', 132500, 60),
  ('vinkelMontering', 'Vinkelmontering (smyg)',         'Vinkelbeslag för smygmontage', 'mounting', 52500, 70)
on conflict (code) do update
  set label = excluded.label, description = excluded.description,
      category = excluded.category, cost_ore = excluded.cost_ore, sort_order = excluded.sort_order;

-- Models -----------------------------------------------------------------------
insert into public.models (code, name, slug, short_desc, is_welded, requires_quote, sort_order) values
  ('A', 'Modell A – Rutor',             'modell-a-rutor',            'Kvadratiska hål, skuret ur en stålplåt.',   false, false, 10),
  ('B', 'Modell B – Liggande',          'modell-b-liggande',         'Liggande rektanglar, skuret ur en stålplåt.', false, false, 20),
  ('C', 'Modell C – Stående',           'modell-c-staende',          'Stående rektanglar, skuret ur en stålplåt.', false, false, 30),
  ('E', 'Modell E – Horisontella ribbor','modell-e-horisontella-ribbor','Breda horisontella slitsar – rent och modernt.', false, false, 35),
  ('F', 'Modell F – Vertikala ribbor',   'modell-f-vertikala-ribbor', 'Höga vertikala slitsar – klassisk känsla.',   false, false, 36),
  ('K', 'Modell K – Egendesignat galler','modell-k-egendesignat',    'Rita ditt eget galler. Pris enligt offert.', false, true,  50),
  ('S', 'Modell S – Smidesgaller',      'modell-s-smidesgaller',     'Smitt galler – den enda svetsade modellen. Pris enligt offert.', true, true, 60)
on conflict (code) do update
  set name = excluded.name, slug = excluded.slug, short_desc = excluded.short_desc,
      is_welded = excluded.is_welded, requires_quote = excluded.requires_quote, sort_order = excluded.sort_order;

-- Per-model options for the configurable models (A–D).
insert into public.model_options (model_code, kind, value, extra_code, sort_order)
select m.code, o.kind, o.value, o.extra_code, o.sort_order
from (values ('A'),('B'),('C'),('E'),('F')) as m(code)
cross join (values
  ('hinge_side','top','gangjarn',1),
  ('hinge_side','bottom','gangjarn',2),
  ('hinge_side','left','gangjarn',3),
  ('hinge_side','right','gangjarn',4),
  ('lock_type','cylinder','las',5),
  ('lock_type','padlock','bygelHang',6)
) as o(kind,value,extra_code,sort_order)
on conflict (model_code, kind, value) do nothing;

-- Settings (public = readable by anon, used in footer/pages) --------------------
insert into public.settings (key, value, is_public) values
  ('company', jsonb_build_object(
      'brandName','Säkerhetab','legalName','Säkerhetab','orgNumber','','vatNumber','',
      'email','info@sakerhetab.se','phone','031-21 05 10','since',1990,
      'parentCompany','MSXTRA','manufacturingPartner','Börjessons Plåt, Rönnäng',
      'installationArea','Göteborgsområdet','deliveryArea','Hela Sverige',
      'warrantyYears',3,'deliveryWeeks',4,'bankgiro',''), true),
  ('vat', jsonb_build_object('rate',0.25), true),
  ('installation', jsonb_build_object(
      'label','Göteborgsområdet',
      'prefixes', jsonb_build_array('40','41','42','43','44','45','46','47'),
      'priceOre', 150000), true)
on conflict (key) do update set value = excluded.value, is_public = excluded.is_public;

-- Email templates (Swedish). Bodies are placeholders; edit in admin (Phase 6). -----
insert into public.email_templates (key, subject, body) values
  ('order_received',   'Vi har tagit emot din order',          'Hej {{name}}, vi har tagit emot din order {{order_number}}.'),
  ('drawing_ready',    'Din ritning är klar för godkännande',  'Hej {{name}}, din produktionsritning för {{order_number}} är klar att godkänna.'),
  ('drawing_approved', 'Tack – ritningen är godkänd',          'Hej {{name}}, tack för att du godkänt ritningen för {{order_number}}.'),
  ('payment_request',  'Dags att betala din order',            'Hej {{name}}, din order {{order_number}} är klar för betalning.'),
  ('payment_received', 'Vi har mottagit din betalning',        'Hej {{name}}, vi har mottagit betalningen för {{order_number}}.'),
  ('in_production',    'Din order är i produktion',            'Hej {{name}}, din order {{order_number}} är nu i produktion.'),
  ('shipped',          'Din order har skickats',               'Hej {{name}}, din order {{order_number}} har skickats. Spårning: {{tracking}}.'),
  ('delivered',        'Din order har levererats',             'Hej {{name}}, din order {{order_number}} har levererats.'),
  ('quote_sent',       'Din offert från Säkerhetab',           'Hej {{name}}, här är din offert {{quote_number}}.'),
  ('admin_new_order',  'Ny order: {{order_number}}',           'En ny order {{order_number}} har lagts.'),
  ('admin_new_quote',  'Ny offertförfrågan: {{quote_number}}', 'En ny offertförfrågan {{quote_number}} har inkommit.'),
  ('consultation_received', 'Tack – vi kontaktar dig',          'Hej {{name}}, vi har tagit emot din förfrågan {{quote_number}} och kontaktar dig inom kort.'),
  ('admin_new_consultation', 'Ny rådgivning: {{quote_number}}', 'En ny rådgivningsförfrågan {{quote_number}} har inkommit.'),
  ('consultation_confirm', 'Bekräfta din specifikation',       'Hej {{name}}, bekräfta din specifikation för {{quote_number}} via länken: {{confirm_url}}')
on conflict (key) do nothing;

-- Content pages ----------------------------------------------------------------
insert into public.content_pages (slug, title, body, is_published) values
  ('home-hero', 'Startsida hero', jsonb_build_object('heading','Måttbeställda fönstergaller i stål'), true),
  ('faq', 'Vanliga frågor', jsonb_build_object('items', jsonb_build_array(
      jsonb_build_object('q','Säljer ni standardmått?','a','Nej, varje galler tillverkas efter dina mått.'),
      jsonb_build_object('q','Hur lång är leveranstiden?','a','Cirka 4 veckor efter godkänd ritning och betalning.')
    )), true)
on conflict (slug) do nothing;

-- Shipping rules (table-rate sample) -------------------------------------------
insert into public.shipping_rules (name, zone, min_weight_g, max_weight_g, price_ore, sort_order) values
  ('Standard – upp till 30 kg', 'SE', 0, 30000, 49500, 10),
  ('Stor/tung – över 30 kg',    'SE', 30001, null, 99500, 20)
on conflict do nothing;

-- Discount code sample ---------------------------------------------------------
insert into public.discount_codes (code, kind, value, customer_scope, is_active) values
  ('VALKOMMEN10', 'percent', 10, 'any', true)
on conflict (code) do nothing;

-- Customers (guest/no auth user) -----------------------------------------------
insert into public.customers (id, type, full_name, email, phone, company_name, org_number) values
  ('11111111-1111-1111-1111-111111111111', 'private',  'Anna Privat',       'anna.privat@example.com', '0700000001', '', ''),
  ('22222222-2222-2222-2222-222222222222', 'business', 'Byggföretaget AB',  'bygg@foretag.example.com', '0700000002', 'Byggföretaget AB', '556000-0000')
on conflict (id) do nothing;

-- Sample orders — one in every status, with an item and an event -----------------
do $$
declare
  st   public.order_status;
  priv uuid := '11111111-1111-1111-1111-111111111111';
  bus  uuid := '22222222-2222-2222-2222-222222222222';
  cust uuid;
  is_bus boolean;
  oid  uuid;
  n    int := 0;
begin
  -- Only seed if we haven't already (avoid piling up on re-run).
  if exists (select 1 from public.orders limit 1) then
    return;
  end if;

  for st in select unnest(enum_range(null::public.order_status)) loop
    n := n + 1;
    is_bus := (n % 2 = 0);
    cust := case when is_bus then bus else priv end;

    insert into public.orders (
      customer_id, type, status, customer_snapshot,
      subtotal_ore, vat_ore, total_ore, terms_accepted, angerratt_ack, placed_at
    ) values (
      cust,
      (case when is_bus then 'business' else 'private' end)::public.customer_type,
      st,
      jsonb_build_object('name', case when is_bus then 'Byggföretaget AB' else 'Anna Privat' end),
      329600, 82400, 412000, true, true,
      case when st = 'draft' then null else now() end
    )
    returning id into oid;

    insert into public.order_items (
      order_id, model_code, config, quantity,
      unit_incl_moms_ore, unit_ex_moms_ore, line_total_ore
    ) values (
      oid, 'A',
      jsonb_build_object('widthMm',1000,'heightMm',1000,'thicknessMm',6,
                         'quantity',1,'addOns',jsonb_build_array('lackering')),
      1, 412000, 329600, 412000
    );

    insert into public.order_events (order_id, from_status, to_status, actor, note)
    values (oid, null, st, '{"kind":"system"}'::jsonb, 'Seed: order i status ' || st);
  end loop;
end $$;

commit;
