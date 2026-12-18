-- Token rotation stays open after a tournament is closed: it only revokes a leaked overlay URL.
-- begin_tournament_change refuses closed tournaments (ET014), so this checks sign-in, lock and owner itself.
-- Every other streaming write keeps refusing a closed tournament with ET014, like the rest of the tournament.

create or replace function public.rotate_tournament_overlay_token(p_tournament uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in to manage streaming' using errcode = '42501';
  end if;
  perform 1 from public.tournaments where id = p_tournament and deleted_at is null for update;
  if not found then
    raise exception 'This tournament could not be found' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.tournament_staff
    where tournament_id = p_tournament and user_id = (select auth.uid()) and role = 'owner'
  ) then
    raise exception 'Only the tournament owner can manage streaming' using errcode = '42501';
  end if;
  update public.tournament_stream_tokens
     set overlay_token = encode(extensions.gen_random_bytes(24), 'hex'), rotated_at = now()
   where tournament_id = p_tournament
  returning overlay_token into v_token;
  if v_token is null then
    raise exception 'Streaming is not set up for this tournament' using errcode = 'P0002';
  end if;
  return v_token;
end;
$$;
