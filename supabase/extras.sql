-- swapping the main photo needs the position rule to be checked at the end of the statement
alter table public.photos drop constraint photos_user_id_position_key;
alter table public.photos add constraint photos_user_id_position_key unique (user_id, position) deferrable initially immediate;

create function public.set_main_photo(p_photo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); old smallint;
begin
  select position into old from public.photos where id = p_photo and user_id = me;
  if old is null or old = 0 then return; end if;
  update public.photos set position = case when id = p_photo then 0 else old end
    where user_id = me and (id = p_photo or position = 0);
  -- a different main photo has not been verified
  update public.profiles set is_verified = false where id = me;
end $$;

create function public.clear_my_location() returns void
language sql security definer set search_path = '' as $$
  update public.profile_private set location = null where user_id = auth.uid();
$$;
revoke all on function public.set_main_photo(uuid), public.clear_my_location() from public, anon;
grant execute on function public.set_main_photo(uuid), public.clear_my_location() to authenticated;

-- people who have not shared a location stay visible
do $$
declare def text := pg_get_functiondef('private.score_candidates(uuid,text)'::regprocedure);
begin
  if position('v.location is null or cp.location is null or' in def) = 0 then
    if position('(v.location is null or extensions.st_dwithin' in def) = 0 then raise exception 'feed function changed'; end if;
    execute replace(def, '(v.location is null or extensions.st_dwithin', '(v.location is null or cp.location is null or extensions.st_dwithin');
  end if;
end $$;
