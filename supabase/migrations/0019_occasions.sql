-- ─────────────────────────────────────────────────────────────────────────────
-- 0019_occasions — editable marketing-occasion calendar (dates computed in code).
-- rule = a builtin occasion key (date computed per year) or 'custom' with custom_date.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create table public.occasions (
  key          text primary key,
  name         text not null,
  rule         text not null default '',   -- builtin key, or 'custom'
  custom_date  date,                        -- used when rule = 'custom'
  template_key text not null default '',
  remind_days  integer not null default 30 check (remind_days >= 0),
  enabled      boolean not null default true,
  created_by   uuid references public.admin_users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger occasions_updated_at before update on public.occasions
  for each row execute function public.set_updated_at();

alter table public.occasions enable row level security;
create policy occasions_admin_all on public.occasions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.occasions (key, name, rule, template_key) values
  ('alla_hjartans','Alla hjärtans dag','alla_hjartans','nyhet'),
  ('pask','Påsk','pask','nyhet'),
  ('valborg','Valborg','valborg','nyhet'),
  ('mors_dag','Mors dag','mors_dag','nyhet'),
  ('semesterstart','Semesterstart (inbrottsrisk)','semesterstart','semester'),
  ('midsommar','Midsommar','midsommar','semester'),
  ('skolstart','Skolstart','skolstart','morkerinbrott'),
  ('tidsomstallning','Mörkerinbrott (tidsomställning)','tidsomstallning','morkerinbrott'),
  ('halloween','Halloween','halloween','morkerinbrott'),
  ('fars_dag','Fars dag','fars_dag','nyhet'),
  ('black_friday','Black Friday','black_friday','black_friday'),
  ('cyber_monday','Cyber Monday','cyber_monday','black_friday'),
  ('jul','Jul','jul','jul'),
  ('mellandagsrea','Mellandagsrea','mellandagsrea','jul'),
  ('nyar','Nyår','nyar','jul')
on conflict (key) do nothing;

commit;
