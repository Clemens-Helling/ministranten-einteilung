-- Leiter können ein eigenes Mini-Profil verknüpfen und nur dessen
-- Abwesenheiten in der Leiter-App verwalten.
-- Voraussetzungen: abwesenheiten.sql und rollen.sql wurden ausgeführt.

create table if not exists public.leiter_mini_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  messdiener_id text not null unique
);

alter table public.leiter_mini_links enable row level security;
revoke all on public.leiter_mini_links from public, anon, authenticated;

create or replace function public.leiter_mini_link()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select messdiener_id
    from public.leiter_mini_links
   where user_id = auth.uid();
$$;

-- Eine direkte Tabellenänderung bleibt auch dann unmöglich, wenn jemand die
-- bisherigen permissiven Leiter-Policies auf anderen Tabellen umgehen sollte.
drop policy if exists "leiter nur verknuepftes mini" on public.abwesenheiten;
create policy "leiter nur verknuepftes mini"
  on public.abwesenheiten as restrictive for all to authenticated
  using (
    public.my_role() = 'admin'
    or public.leiter_mini_link() = abwesenheiten.messdiener_id
  )
  with check (
    public.my_role() = 'admin'
    or public.leiter_mini_link() = abwesenheiten.messdiener_id
  );

create or replace function public.leiter_mini_link_set(p_messdiener_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_messdiener_id is null or not exists (
    select 1 from public.messdiener where id::text = p_messdiener_id
  ) then
    return jsonb_build_object('ok', false, 'error', 'notfound');
  end if;

  insert into public.leiter_mini_links (user_id, messdiener_id)
  values (auth.uid(), p_messdiener_id)
  on conflict (user_id) do update
    set messdiener_id = excluded.messdiener_id;

  return jsonb_build_object('ok', true, 'messdiener_id', p_messdiener_id);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'taken');
end;
$$;

create or replace function public.leiter_mini_abwesenheit_add(
  p_von date, p_bis date, p_grund text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  linked_id text;
  inserted public.abwesenheiten%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  select messdiener_id into linked_id
    from public.leiter_mini_links where user_id = auth.uid();
  if linked_id is null then
    return jsonb_build_object('ok', false, 'error', 'nolink');
  end if;

  if p_von is null or p_bis is null or p_bis < p_von
     or p_bis < current_date or p_bis - p_von > 366 then
    return jsonb_build_object('ok', false, 'error', 'dates');
  end if;
  p_grund := nullif(trim(coalesce(p_grund, '')), '');
  if p_grund is null or char_length(p_grund) > 100 then
    return jsonb_build_object('ok', false, 'error', 'grund');
  end if;
  if (select count(*) from public.abwesenheiten
       where messdiener_id = linked_id and bis >= current_date) >= 50 then
    return jsonb_build_object('ok', false, 'error', 'limit');
  end if;

  insert into public.abwesenheiten (messdiener_id, von, bis, grund)
  values (linked_id, p_von, p_bis, p_grund)
  returning * into inserted;
  return jsonb_build_object('ok', true, 'absence', to_jsonb(inserted));
end;
$$;

create or replace function public.leiter_mini_abwesenheit_delete(p_abs_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  linked_id text;
  deleted_count integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  select messdiener_id into linked_id
    from public.leiter_mini_links where user_id = auth.uid();
  if linked_id is null then
    return jsonb_build_object('ok', false, 'error', 'nolink');
  end if;

  delete from public.abwesenheiten
   where id = p_abs_id and messdiener_id = linked_id;
  get diagnostics deleted_count = row_count;
  if deleted_count = 0 then
    return jsonb_build_object('ok', false, 'error', 'notfound');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.leiter_mini_link() from public, anon;
revoke all on function public.leiter_mini_link_set(text) from public, anon;
revoke all on function public.leiter_mini_abwesenheit_add(date, date, text) from public, anon;
revoke all on function public.leiter_mini_abwesenheit_delete(bigint) from public, anon;
grant execute on function public.leiter_mini_link() to authenticated;
grant execute on function public.leiter_mini_link_set(text) to authenticated;
grant execute on function public.leiter_mini_abwesenheit_add(date, date, text) to authenticated;
grant execute on function public.leiter_mini_abwesenheit_delete(bigint) to authenticated;
