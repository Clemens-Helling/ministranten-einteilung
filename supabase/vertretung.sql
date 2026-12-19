-- =====================================================================
-- Vertretung suchen: Minis fragen andere Minis an, diese nehmen an oder lehnen ab.
-- Bei Annahme wird die Einteilung automatisch getauscht.
-- Voraussetzung: abwesenheiten.sql (PIN-Prüfung) und mini.sql wurden schon ausgeführt.
-- Im Supabase SQL-Editor einmal ausführen. Mehrfaches Ausführen ist unkritisch.
-- =====================================================================

-- 1) Tabellen -----------------------------------------------------------
create table if not exists public.vertretungen (
  id bigint generated always as identity primary key,
  gottesdienst_id text not null,
  von_id text not null,           -- wer eine Vertretung sucht
  an_id text not null,            -- wer angefragt wurde
  status text not null default 'offen'
    check (status in ('offen', 'angenommen', 'abgelehnt', 'vergeben', 'zurueckgezogen')),
  gepusht boolean not null default false,          -- Push "Anfrage" an an_id verschickt
  antwort_gepusht boolean not null default false,  -- Push "Antwort" an von_id verschickt
  created_at timestamptz not null default now(),
  beantwortet_am timestamptz,
  unique (gottesdienst_id, von_id, an_id)
);
alter table public.vertretungen enable row level security;
drop policy if exists "Leiter lesen Vertretungen" on public.vertretungen;
create policy "Leiter lesen Vertretungen" on public.vertretungen for select to authenticated using (true);

-- Push-Abos der Geräte (nur über die Funktionen unten und die Edge Function erreichbar)
create table if not exists public.push_abos (
  endpoint text primary key,
  messdiener_id text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_abos enable row level security;
create index if not exists push_abos_mini_idx on public.push_abos (messdiener_id);

-- Push-Abos werden pro Gerät nachverfolgt; fehlgeschlagene Zustellungen bleiben retrybar.
create table if not exists public.push_delivery_queue (
  id bigint generated always as identity primary key,
  vertretung_id bigint not null references public.vertretungen(id) on delete cascade,
  event_type text not null check (event_type in ('anfrage', 'antwort')),
  recipient_id text not null,
  endpoint text not null references public.push_abos(endpoint) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'delivered', 'failed', 'cancelled')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_until timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  unique (vertretung_id, event_type, endpoint)
);
alter table public.push_delivery_queue enable row level security;
create index if not exists push_delivery_due_idx
  on public.push_delivery_queue (next_attempt_at, id) where status = 'pending';

create or replace function public._push_enqueue_event(p_event_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v public.vertretungen; ziel text; art text;
begin
  select * into v from public.vertretungen where id = p_event_id;
  if not found then return; end if;

  if v.status = 'offen' and not v.gepusht then
    ziel := v.an_id;
    art := 'anfrage';
  elsif v.status in ('angenommen', 'abgelehnt') and not v.antwort_gepusht then
    ziel := v.von_id;
    art := 'antwort';
  else
    return;
  end if;

  insert into public.push_delivery_queue (vertretung_id, event_type, recipient_id, endpoint)
  select v.id, art, ziel, a.endpoint
    from public.push_abos a where a.messdiener_id = ziel
  on conflict (vertretung_id, event_type, endpoint) do nothing;
end $$;

create or replace function public._push_enqueue_pending_for_user(p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v record;
begin
  for v in
    select id from public.vertretungen
     where (an_id = p_id and status = 'offen' and not gepusht)
        or (von_id = p_id and status in ('angenommen', 'abgelehnt') and not antwort_gepusht)
  loop
    perform public._push_enqueue_event(v.id);
  end loop;
end $$;

-- 2) Hilfsfunktionen (nicht öffentlich aufrufbar) --------------------------
create or replace function public._sv_kurz(n text) returns text
language sql immutable as $$
  select case when position(' ' in trim(n)) > 0
              then split_part(trim(n), ' ', 1) || ' ' || upper(left(regexp_replace(trim(n), '^.*\s', ''), 1)) || '.'
              else trim(n) end
$$;

create or replace function public.push_claim_due(p_limit integer default 50, p_event_ids bigint[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v record; batch jsonb := '[]'::jsonb;
begin
  update public.push_delivery_queue q set status = 'cancelled', locked_until = null
    from public.vertretungen r
   where q.vertretung_id = r.id and q.status = 'pending'
     and ((q.event_type = 'anfrage' and r.status <> 'offen')
       or (q.event_type = 'antwort' and r.status not in ('angenommen', 'abgelehnt')));

  for v in
    select q.id, q.vertretung_id, q.event_type, q.endpoint, q.attempts,
           a.p256dh, a.auth, r.status,
           public._sv_kurz(mv.name) as von, public._sv_kurz(ma.name) as an,
           g.title as titel, g.date::text as datum, nullif(g.time::text, '') as zeit
      from public.push_delivery_queue q
      join public.push_abos a on a.endpoint = q.endpoint
      join public.vertretungen r on r.id = q.vertretung_id
      join public.gottesdienste g on g.id::text = r.gottesdienst_id
      join public.messdiener mv on mv.id::text = r.von_id
      join public.messdiener ma on ma.id::text = r.an_id
     where q.status = 'pending' and q.next_attempt_at <= now()
       and (q.locked_until is null or q.locked_until <= now())
       and (p_event_ids is null or q.vertretung_id = any(p_event_ids))
     order by q.next_attempt_at, q.id
     for update of q skip locked
     limit greatest(1, least(coalesce(p_limit, 50), 100))
  loop
    update public.push_delivery_queue
       set attempts = attempts + 1, locked_until = now() + interval '2 minutes'
     where id = v.id;
    batch := batch || jsonb_build_array(jsonb_build_object(
      'id', v.id, 'vertretung_id', v.vertretung_id, 'event_type', v.event_type, 'endpoint', v.endpoint,
      'p256dh', v.p256dh, 'auth', v.auth, 'status', v.status,
      'von', v.von, 'an', v.an, 'titel', v.titel, 'datum', v.datum, 'zeit', v.zeit
    ));
  end loop;
  return batch;
end $$;

create or replace function public.push_record_result(
  p_delivery_id bigint, p_success boolean, p_status_code integer default null, p_error text default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q public.push_delivery_queue; wait_seconds integer;
begin
  select * into q from public.push_delivery_queue where id = p_delivery_id for update;
  if not found or q.status <> 'pending' then return jsonb_build_object('ok', false); end if;

  if p_success then
    update public.push_delivery_queue
       set status = 'delivered', delivered_at = now(), locked_until = null, last_error = null
     where id = q.id;
    update public.vertretungen
       set gepusht = case when q.event_type = 'anfrage' then true else gepusht end,
           antwort_gepusht = case when q.event_type = 'antwort' then true else antwort_gepusht end
     where id = q.vertretung_id;
  elsif p_status_code in (404, 410) then
    delete from public.push_abos where endpoint = q.endpoint;
  else
    wait_seconds := least(21600, 30 * (2 ^ least(greatest(q.attempts - 1, 0), 10))::integer);
    update public.push_delivery_queue
       set status = case when q.attempts >= 8 then 'failed' else 'pending' end,
           next_attempt_at = now() + make_interval(secs => wait_seconds),
           locked_until = null,
           last_error = left(coalesce(p_error, 'HTTP ' || coalesce(p_status_code::text, 'unbekannt')), 500)
     where id = q.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._push_enqueue_event(bigint), public._push_enqueue_pending_for_user(text),
  public.push_claim_due(integer, bigint[]), public.push_record_result(bigint, boolean, integer, text) from public, anon, authenticated;
grant execute on function public.push_claim_due(integer, bigint[]),
  public.push_record_result(bigint, boolean, integer, text) to service_role;

-- In welcher Liste steht die Person bei diesem Gottesdienst? 'seniors' | 'juniors' | null
create or replace function public._sv_slot(gid text, pid text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.assignments a, jsonb_array_elements(coalesce(a.seniors, '[]'::jsonb)) e
                  where a.gottesdienst_id::text = gid and e ->> 'id' = pid) then 'seniors'
    when exists (select 1 from public.assignments a, jsonb_array_elements(coalesce(a.juniors, '[]'::jsonb)) e
                  where a.gottesdienst_id::text = gid and e ->> 'id' = pid) then 'juniors'
  end
$$;

create or replace function public._sv_absent(pid text, d date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.abwesenheiten where messdiener_id = pid and d between von and bis)
$$;

-- Datum des Gottesdienstes, wenn er noch bevorsteht, sonst null
create or replace function public._sv_datum(gid text) returns date
language sql stable security definer set search_path = public as $$
  select g.date::date from public.gottesdienste g
   where g.id::text = gid and g.date::date >= (now() at time zone 'Europe/Berlin')::date
$$;

-- Darf diese Person für diese Liste einspringen? (richtige Rolle, nicht schon eingeteilt, nicht abwesend)
create or replace function public._sv_eligible(gid text, pid text, slot text, d date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.messdiener m
                  where m.id::text = pid
                    and ((slot = 'seniors' and m.type = 'Senior') or (slot = 'juniors' and m.type = 'Junior')))
     and public._sv_slot(gid, pid) is null
     and not public._sv_absent(pid, d)
$$;

revoke all on function public._sv_slot(text, text), public._sv_absent(text, date),
  public._sv_datum(text), public._sv_eligible(text, text, text, date) from public, anon, authenticated;

-- 3) Wer kommt als Vertretung in Frage? ----------------------------------
create or replace function public.sub_candidates(p_id text, p_pin text, p_gid text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text; d date; slot text; dow int;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  d := public._sv_datum(p_gid);
  slot := public._sv_slot(p_gid, p_id);
  if d is null or slot is null then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  dow := extract(dow from d)::int;
  return jsonb_build_object('ok', true, 'kandidaten', (
    select coalesce(jsonb_agg(x order by (x ->> 'passt')::boolean desc, x ->> 'name'), '[]'::jsonb)
      from (
        select jsonb_build_object(
                 'id', m.id::text,
                 'name', public._sv_kurz(m.name),
                 'passt', (coalesce(jsonb_array_length(to_jsonb(m.days)), 0) = 0 or to_jsonb(m.days) @> to_jsonb(dow)),
                 'status', (select v.status from public.vertretungen v
                             where v.gottesdienst_id = p_gid and v.von_id = p_id and v.an_id = m.id::text)) as x
          from public.messdiener m
         where m.id::text <> p_id and public._sv_eligible(p_gid, m.id::text, slot, d)) t));
end $$;

-- 4) Anfrage verschicken ---------------------------------------------------
create or replace function public.sub_request(p_id text, p_pin text, p_gid text, p_an_ids jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text; d date; slot text; one text; n int := 0; new_req bigint;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  d := public._sv_datum(p_gid);
  slot := public._sv_slot(p_gid, p_id);
  if d is null or slot is null then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if jsonb_typeof(p_an_ids) <> 'array' then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  for one in select distinct value from jsonb_array_elements_text(p_an_ids) limit 10 loop
    if one <> p_id and public._sv_eligible(p_gid, one, slot, d) then
      new_req := null;
      insert into public.vertretungen (gottesdienst_id, von_id, an_id) values (p_gid, p_id, one)
      on conflict (gottesdienst_id, von_id, an_id) do update
        set status = 'offen', gepusht = false, antwort_gepusht = false, created_at = now(), beantwortet_am = null
        where public.vertretungen.status in ('abgelehnt', 'vergeben', 'zurueckgezogen')
      returning id into new_req;
      if new_req is not null then
        update public.push_delivery_queue
           set status = 'pending', attempts = 0, next_attempt_at = now(), locked_until = null,
               last_error = null, delivered_at = null
         where vertretung_id = new_req and event_type = 'anfrage';
        update public.push_delivery_queue
           set status = 'cancelled', locked_until = null
         where vertretung_id = new_req and event_type = 'antwort' and status = 'pending';
        perform public._push_enqueue_event(new_req);
      end if;
      n := n + 1;
    end if;
  end loop;
  if n = 0 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  return jsonb_build_object('ok', true, 'angefragt', n);
end $$;

-- 5) Eingang (an mich) und Ausgang (von mir) ------------------------------
create or replace function public.sub_inbox(p_id text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  return jsonb_build_object('ok', true,
    'eingang', (select coalesce(jsonb_agg(x order by x ->> 'datum', x ->> 'zeit'), '[]'::jsonb) from (
        select jsonb_build_object('id', v.id, 'gottesdienst_id', v.gottesdienst_id, 'von', public._sv_kurz(m.name), 'titel', g.title,
                                  'datum', g.date::text, 'zeit', nullif(g.time::text, '')) as x
          from public.vertretungen v
          join public.gottesdienste g on g.id::text = v.gottesdienst_id
          join public.messdiener m on m.id::text = v.von_id
         where v.an_id = p_id and v.status = 'offen'
           and g.date::date >= (now() at time zone 'Europe/Berlin')::date) t),
    'ausgang', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select jsonb_build_object('gottesdienst_id', v.gottesdienst_id, 'an', public._sv_kurz(m.name), 'status', v.status,
                                  'titel', g.title, 'datum', g.date::text, 'zeit', nullif(g.time::text, '')) as x
          from public.vertretungen v
          join public.gottesdienste g on g.id::text = v.gottesdienst_id
          join public.messdiener m on m.id::text = v.an_id
         where v.von_id = p_id and v.status <> 'zurueckgezogen'
           and g.date::date >= (now() at time zone 'Europe/Berlin')::date
         order by m.name) t));
end $$;

-- 6) Annehmen / Ablehnen -----------------------------------------------------
create or replace function public.sub_answer(p_id text, p_pin text, p_req bigint, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text; v public.vertretungen; d date; slot text; newp jsonb;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  select * into v from public.vertretungen where id = p_req and an_id = p_id for update;
  if not found or v.status <> 'offen' then return jsonb_build_object('ok', false, 'error', 'gone'); end if;

  if not p_accept then
    update public.vertretungen set status = 'abgelehnt', beantwortet_am = now() where id = v.id;
    update public.push_delivery_queue
       set status = 'pending', attempts = 0, next_attempt_at = now(), locked_until = null,
           last_error = null, delivered_at = null
     where vertretung_id = v.id and event_type = 'antwort';
    perform public._push_enqueue_event(v.id);
    return jsonb_build_object('ok', true, 'status', 'abgelehnt');
  end if;

  d := public._sv_datum(v.gottesdienst_id);
  slot := public._sv_slot(v.gottesdienst_id, v.von_id);
  if d is null or slot is null then
    update public.vertretungen set status = 'vergeben' where id = v.id;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  if public._sv_slot(v.gottesdienst_id, p_id) is not null then return jsonb_build_object('ok', false, 'error', 'already'); end if;
  if public._sv_absent(p_id, d) then return jsonb_build_object('ok', false, 'error', 'absent'); end if;
  if not public._sv_eligible(v.gottesdienst_id, p_id, slot, d) then return jsonb_build_object('ok', false, 'error', 'gone'); end if;

  select to_jsonb(m) into newp from public.messdiener m where m.id::text = p_id;
  update public.assignments a set
    seniors = case when slot = 'seniors' then
      (select coalesce(jsonb_agg(case when e ->> 'id' = v.von_id then newp else e end order by ord), '[]'::jsonb)
         from jsonb_array_elements(coalesce(a.seniors, '[]'::jsonb)) with ordinality t(e, ord)) else a.seniors end,
    juniors = case when slot = 'juniors' then
      (select coalesce(jsonb_agg(case when e ->> 'id' = v.von_id then newp else e end order by ord), '[]'::jsonb)
         from jsonb_array_elements(coalesce(a.juniors, '[]'::jsonb)) with ordinality t(e, ord)) else a.juniors end
   where a.gottesdienst_id::text = v.gottesdienst_id;

  update public.vertretungen set status = 'angenommen', beantwortet_am = now() where id = v.id;
  update public.push_delivery_queue
     set status = 'pending', attempts = 0, next_attempt_at = now(), locked_until = null,
         last_error = null, delivered_at = null
   where vertretung_id = v.id and event_type = 'antwort';
  perform public._push_enqueue_event(v.id);
  update public.vertretungen set status = 'vergeben'
   where gottesdienst_id = v.gottesdienst_id and von_id = v.von_id and status = 'offen' and id <> v.id;
  update public.push_delivery_queue q
     set status = 'cancelled', locked_until = null
    from public.vertretungen r
   where q.vertretung_id = r.id and r.gottesdienst_id = v.gottesdienst_id
     and r.von_id = v.von_id and r.status = 'vergeben'
     and q.event_type = 'anfrage' and q.status = 'pending';
  return jsonb_build_object('ok', true, 'status', 'angenommen');
end $$;

-- 7) Anfragen zurückziehen -----------------------------------------------------
create or replace function public.sub_cancel(p_id text, p_pin text, p_gid text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  update public.vertretungen set status = 'zurueckgezogen', beantwortet_am = now()
   where gottesdienst_id = p_gid and von_id = p_id and status = 'offen';
  update public.push_delivery_queue q
     set status = 'cancelled', locked_until = null
    from public.vertretungen v
   where q.vertretung_id = v.id and v.gottesdienst_id = p_gid
     and v.von_id = p_id and v.status = 'zurueckgezogen'
     and q.event_type = 'anfrage' and q.status = 'pending';
  return jsonb_build_object('ok', true);
end $$;

-- 8) Was muss per Push verschickt werden? (wird von der Edge Function "push" aufgerufen)
create or replace function public.sub_notify_info(p_id text, p_pin text, p_gid text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  return jsonb_build_object('ok', true, 'eintraege', (
    select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select jsonb_build_object(
               'id', v.id,
               'art', case when v.von_id = p_id then 'anfrage' else 'antwort' end,
               'von_id', v.von_id, 'von', public._sv_kurz(mv.name),
               'an_id', v.an_id, 'an', public._sv_kurz(ma.name),
               'status', v.status, 'titel', g.title, 'datum', g.date::text, 'zeit', nullif(g.time::text, '')) as x
        from public.vertretungen v
        join public.gottesdienste g on g.id::text = v.gottesdienst_id
        join public.messdiener mv on mv.id::text = v.von_id
        join public.messdiener ma on ma.id::text = v.an_id
       where v.gottesdienst_id = p_gid
         and ((v.von_id = p_id and v.status = 'offen' and not v.gepusht)
           or (v.an_id = p_id and v.status in ('angenommen', 'abgelehnt') and not v.antwort_gepusht))) t));
end $$;

-- 9) Push-Abo des Geräts speichern / entfernen ------------------------------------
create or replace function public.push_save(p_id text, p_pin text, p_endpoint text, p_p256dh text, p_auth text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  if coalesce(p_endpoint, '') !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    return jsonb_build_object('ok', false, 'error', 'format');
  end if;
  delete from public.push_delivery_queue where endpoint = p_endpoint and recipient_id <> p_id;
  insert into public.push_abos (endpoint, messdiener_id, p256dh, auth) values (p_endpoint, p_id, p_p256dh, p_auth)
  on conflict (endpoint) do update set messdiener_id = excluded.messdiener_id, p256dh = excluded.p256dh, auth = excluded.auth;
  perform public._push_enqueue_pending_for_user(p_id);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.push_remove(p_id text, p_pin text, p_endpoint text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk text;
begin
  chk := public._mini_pin_check(p_id, p_pin);
  if chk <> 'ok' then return jsonb_build_object('ok', false, 'error', chk); end if;
  delete from public.push_abos where endpoint = p_endpoint and messdiener_id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- 10) Rechte ---------------------------------------------------------------------
revoke all on function public.sub_candidates(text, text, text), public.sub_request(text, text, text, jsonb),
  public.sub_inbox(text, text), public.sub_answer(text, text, bigint, boolean), public.sub_cancel(text, text, text),
  public.sub_notify_info(text, text, text), public.push_save(text, text, text, text, text),
  public.push_remove(text, text, text) from public;
grant execute on function public.sub_candidates(text, text, text), public.sub_request(text, text, text, jsonb),
  public.sub_inbox(text, text), public.sub_answer(text, text, bigint, boolean), public.sub_cancel(text, text, text),
  public.sub_notify_info(text, text, text), public.push_save(text, text, text, text, text),
  public.push_remove(text, text, text) to anon, authenticated;
