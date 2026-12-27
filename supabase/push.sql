-- Phone notification addresses. Nobody can read this table from the app.
create table public.push_tokens (
  token text primary key check (char_length(token) between 20 and 4096),
  user_id uuid not null references auth.users (id) on delete cascade,
  lang text not null default 'en' check (lang in ('en', 'ar')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

create function public.save_push_token(p_token text, p_lang text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  insert into public.push_tokens (token, user_id, lang) values (p_token, me, p_lang)
  on conflict (token) do update set user_id = me, lang = excluded.lang, updated_at = now();
  delete from public.push_tokens where user_id = me and token not in
    (select token from public.push_tokens where user_id = me order by updated_at desc limit 5);
end $$;

create function public.remove_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;
revoke all on function public.save_push_token(text, text), public.remove_push_token(text) from public, anon;
grant execute on function public.save_push_token(text, text), public.remove_push_token(text) to authenticated;

-- each event is sent once, even if someone calls the sender again
create table private.push_sent (event text primary key, at timestamptz not null default now());
create function public.claim_push(p_event text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.push_sent where at < now() - interval '1 day';
  insert into private.push_sent (event) values (p_event) on conflict do nothing;
  return found;
end $$;
revoke all on function public.claim_push(text) from public, anon, authenticated;
grant execute on function public.claim_push(text) to service_role;

create extension if not exists pg_net;

create function private.send_push() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://yubwryodyittwkqavifn.supabase.co/functions/v1/push',
    body := jsonb_build_object('table', tg_table_name, 'id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb);
  return new;
exception when others then
  return new; -- a notification problem must never block a message or a like
end $$;

create trigger push_message after insert on public.messages for each row execute function private.send_push();
create trigger push_notification after insert on public.notifications for each row
  when (new.type in ('like', 'match')) execute function private.send_push();
