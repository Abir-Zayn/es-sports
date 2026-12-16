-- Signed-in users can create their own team again. 20261110040000_staff_run_teams (never merged to main) took this right
-- away on the live database, while the app kept its Create team screen, so every attempt failed with 42501.
-- create_team checks the caller itself and makes them the owner.
grant execute on function public.create_team(uuid, text, text, text, text, text, text) to authenticated;
