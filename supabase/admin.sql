-- A photo's thumbnail must be the photo itself, and a plain file in the owner's folder.
create or replace function private.check_photo() returns trigger
language plpgsql set search_path = '' as $$
declare prefix text := 'https://yubwryodyittwkqavifn.supabase.co/storage/v1/object/public/profile-photos/' || new.user_id || '/';
begin
  if not starts_with(new.url, prefix) or substr(new.url, length(prefix) + 1) !~ '^[A-Za-z0-9_-]+\.webp$' then
    raise exception 'photo must be in your own storage folder';
  end if;
  if new.thumb_url is not null and new.thumb_url <> new.url then
    raise exception 'thumbnail must be the same picture';
  end if;
  return new;
end $$;

-- the real number of likes, not only the 20 previews
create function public.get_likes_count() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.likes l
  where l.liked_id = auth.uid() and not private.is_blocked(l.liker_id, l.liked_id)
    and not exists (select 1 from public.likes x where x.liker_id = l.liked_id and x.liked_id = l.liker_id);
$$;

-- reports: who reviews them, and suspending (can be undone)
create table private.admins (user_id uuid primary key references auth.users (id) on delete cascade);
create table private.suspended (user_id uuid primary key references auth.users (id) on delete cascade, at timestamptz not null default now());
alter table public.reports add column resolved_at timestamptz;

-- a suspended person is treated like a blocked one by everyone else
create or replace function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
      or (a is distinct from b and exists (select 1 from private.suspended s where s.user_id in (a, b)));
$$;

create function private.require_admin() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.admins where user_id = auth.uid()) then raise exception 'not allowed'; end if;
end $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = auth.uid());
$$;

create function public.admin_reports() returns table (id bigint, reason text, created_at timestamptz, reported_id uuid, name text, photo text, times bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
    select r.id, r.reason, r.created_at, r.reported_id, p.name, p.thumb_url,
           (select count(distinct x.reporter_id) from public.reports x where x.reported_id = r.reported_id)
    from public.reports r join public.profiles p on p.id = r.reported_id
    where r.resolved_at is null order by r.created_at desc limit 100;
end $$;

create function public.admin_resolve(p_id bigint, p_suspend boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid;
begin
  perform private.require_admin();
  select reported_id into who from public.reports where id = p_id;
  if who is null then return; end if;
  if p_suspend then
    if exists (select 1 from private.admins where user_id = who) then raise exception 'cannot suspend an admin'; end if;
    insert into private.suspended (user_id) values (who) on conflict do nothing;
    update public.reports set resolved_at = now() where reported_id = who and resolved_at is null;
  else
    update public.reports set resolved_at = now() where id = p_id;
  end if;
end $$;

create function public.admin_suspended() returns table (user_id uuid, name text, photo text, at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query select s.user_id, p.name, p.thumb_url, s.at from private.suspended s
    left join public.profiles p on p.id = s.user_id order by s.at desc;
end $$;

create function public.admin_unsuspend(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from private.suspended where user_id = p_user;
end $$;

-- the notification sender (server only) asks who the admins' devices are
create function public.admin_devices() returns table (token text, lang text)
language sql stable security definer set search_path = '' as $$
  select t.token, t.lang from public.push_tokens t join private.admins a on a.user_id = t.user_id;
$$;

revoke all on function private.require_admin() from public, anon, authenticated;
revoke all on function public.get_likes_count(), public.is_admin(), public.admin_reports(), public.admin_resolve(bigint, boolean),
  public.admin_suspended(), public.admin_unsuspend(uuid), public.admin_devices() from public, anon, authenticated;
grant execute on function public.get_likes_count(), public.is_admin(), public.admin_reports(), public.admin_resolve(bigint, boolean),
  public.admin_suspended(), public.admin_unsuspend(uuid) to authenticated;
grant execute on function public.admin_devices() to service_role;

create trigger push_report after insert on public.reports for each row execute function private.send_push();
