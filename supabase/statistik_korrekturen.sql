-- Separate Korrekturen für Einteilungs- und Zuverlässigkeitsstatistik.
-- Positive Werte addieren zu den berechneten Zahlen, negative Werte ziehen ab.
-- Diese Tabelle bleibt unabhängig von Gottesdiensten und Anwesenheitseinträgen.

create table if not exists public.statistik_korrekturen (
  messdiener_id text primary key,
  einsatz_korrektur integer not null default 0,
  geplant_korrektur integer not null default 0,
  da_korrektur integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.statistik_korrekturen add column if not exists einsatz_korrektur integer not null default 0;
alter table public.statistik_korrekturen add column if not exists geplant_korrektur integer not null default 0;
alter table public.statistik_korrekturen add column if not exists da_korrektur integer not null default 0;
alter table public.statistik_korrekturen add column if not exists updated_at timestamptz not null default now();

alter table public.statistik_korrekturen enable row level security;
drop policy if exists "leiter verwalten statistikkorrekturen" on public.statistik_korrekturen;
create policy "leiter verwalten statistikkorrekturen"
  on public.statistik_korrekturen for all to authenticated
  using (true) with check (true);

revoke all on public.statistik_korrekturen from anon;
grant select, insert, update, delete on public.statistik_korrekturen to authenticated;
