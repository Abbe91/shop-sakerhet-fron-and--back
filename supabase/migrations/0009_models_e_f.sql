-- ─────────────────────────────────────────────────────────────────────────────
-- 0009_models_e_f — correct the model list to match the main site
-- Remove model D (does not exist). Add E (Horisontella ribbor) and F (Vertikala
-- ribbor), both direct-purchase. A/B/C/E/F = direct; K/S = quote-only (link to main site).
-- ─────────────────────────────────────────────────────────────────────────────
begin;

delete from public.models where code = 'D'; -- cascades model_options

insert into public.models (code, name, slug, short_desc, is_welded, requires_quote, sort_order) values
  ('E', 'Modell E – Horisontella ribbor', 'modell-e-horisontella-ribbor', 'Breda horisontella slitsar – rent och modernt.', false, false, 35),
  ('F', 'Modell F – Vertikala ribbor',    'modell-f-vertikala-ribbor',    'Höga vertikala slitsar – klassisk känsla.',   false, false, 36)
on conflict (code) do update
  set name = excluded.name, slug = excluded.slug, short_desc = excluded.short_desc,
      is_welded = excluded.is_welded, requires_quote = excluded.requires_quote, sort_order = excluded.sort_order;

-- Options for E and F (hinge sides + lock types), mirroring A–C.
insert into public.model_options (model_code, kind, value, extra_code, sort_order)
select m.code, o.kind, o.value, o.extra_code, o.sort_order
from (values ('E'),('F')) as m(code)
cross join (values
  ('hinge_side','top','gangjarn',1),
  ('hinge_side','bottom','gangjarn',2),
  ('hinge_side','left','gangjarn',3),
  ('hinge_side','right','gangjarn',4),
  ('lock_type','cylinder','las',5),
  ('lock_type','padlock','bygelHang',6)
) as o(kind,value,extra_code,sort_order)
on conflict (model_code, kind, value) do nothing;

commit;
