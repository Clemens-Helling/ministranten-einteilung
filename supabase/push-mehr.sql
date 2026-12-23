-- =====================================================================
-- Push für Tausch-Vorschläge und bestätigte Einteilungen.
-- Voraussetzung: vertretung.sql, tauschboerse.sql und einteilung_statistik.sql.
-- Im Supabase SQL-Editor ausführen. Mehrfaches Ausführen ist unkritisch.
-- =====================================================================

-- Wann wurde der Anbieter über diesen Vorschlag benachrichtigt?
alter table public.tausch_vorschlaege add column if not exists gepusht_am timestamptz;

-- Wer wurde über welche bestätigte Einteilung schon benachrichtigt?
create table if not exists public.push_einteilung_gesendet (
  gottesdienst_id text not null,
  messdiener_id text not null,
  gesendet_am timestamptz not null default now(),
  primary key (gottesdienst_id, messdiener_id)
);
alter table public.push_einteilung_gesendet enable row level security;
revoke all on public.push_einteilung_gesendet from anon, authenticated;
grant select, insert, update, delete on public.push_einteilung_gesendet to service_role;
