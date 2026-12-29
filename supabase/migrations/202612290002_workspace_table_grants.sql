-- The original workspace migration adds RLS policies; these SQL grants let the
-- authenticated PostgREST role reach the table so those policies can be applied.
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.personal_workspaces to authenticated;
revoke all on table public.personal_workspaces from anon;
