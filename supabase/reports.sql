-- 6 verified people reporting someone hides them from Discover until the owner decides.
alter table public.reports add column kind text not null default 'other'
  check (kind in ('fake','harassment','scam','nude','underage','other'));
grant insert (kind) on public.reports to authenticated;
create table private.hidden (user_id uuid primary key references auth.users (id) on delete cascade, at timestamptz not null default now());

create function private.limit_reports() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'report limit';
  end if;
  return new;
end $$;
create trigger limit_reports before insert on public.reports for each row execute function private.limit_reports();

create function private.auto_hide() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.admins where user_id = new.reported_id) then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.reported_id::text, 2));
  -- only verified people count, and nobody whose earlier report about this person was dismissed
  if (select count(distinct r.reporter_id) from public.reports r join public.profiles p on p.id = r.reporter_id
      where r.reported_id = new.reported_id and r.resolved_at is null and p.is_verified
        and not exists (select 1 from public.reports d where d.reporter_id = r.reporter_id
                        and d.reported_id = r.reported_id and d.resolved_at is not null)) >= 6 then
    insert into private.hidden (user_id) values (new.reported_id) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger auto_hide after insert on public.reports for each row execute function private.auto_hide();

drop function public.admin_reports();
create function public.admin_reports() returns table (id bigint, reason text, created_at timestamptz, reported_id uuid, name text, photo text, times bigint, kind text, hidden boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
    select r.id, r.reason, r.created_at, r.reported_id, p.name, p.thumb_url,
           (select count(distinct x.reporter_id) from public.reports x where x.reported_id = r.reported_id),
           r.kind, exists (select 1 from private.hidden h where h.user_id = r.reported_id)
    from public.reports r join public.profiles p on p.id = r.reported_id
    where r.resolved_at is null
    order by (r.kind in ('underage','scam')) desc, r.created_at desc limit 100;
end $$;
revoke all on function public.admin_reports() from public, anon;
grant execute on function public.admin_reports() to authenticated;

-- dismissing clears every open report about that person and shows them again
create or replace function public.admin_resolve(p_id bigint, p_suspend boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid;
begin
  perform private.require_admin();
  select reported_id into who from public.reports where id = p_id;
  if who is null then return; end if;
  if p_suspend then
    if exists (select 1 from private.admins where user_id = who) then raise exception 'cannot suspend an admin'; end if;
    insert into private.suspended (user_id) values (who) on conflict do nothing;
  end if;
  update public.reports set resolved_at = now() where reported_id = who and resolved_at is null;
  delete from private.hidden where user_id = who;
end $$;

do $$
declare def text := pg_get_functiondef('private.score_candidates(uuid,text)'::regprocedure);
begin
  if position('private.hidden' in def) = 0 then
    if position('and not private.is_blocked(me, p.id)' in def) = 0 then raise exception 'feed function changed'; end if;
    execute replace(def, 'and not private.is_blocked(me, p.id)',
      'and not private.is_blocked(me, p.id) and not exists (select 1 from private.hidden h where h.user_id = p.id)');
  end if;
end $$;
