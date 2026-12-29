-- One private JSON workspace per authenticated user. Existing IndexedDB data is
-- not copied or deleted by this migration; initial sync must be an explicit merge.
create table if not exists public.personal_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

alter table public.personal_workspaces enable row level security;
alter table public.personal_workspaces force row level security;

create policy "workspace owner can read"
  on public.personal_workspaces for select to authenticated
  using (auth.uid() = user_id);
create policy "workspace owner can create"
  on public.personal_workspaces for insert to authenticated
  with check (auth.uid() = user_id);
create policy "workspace owner can update"
  on public.personal_workspaces for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workspace owner can delete"
  on public.personal_workspaces for delete to authenticated
  using (auth.uid() = user_id);

-- Compare-and-swap prevents silent last-write-wins loss. A caller must fetch and
-- reconcile the newer revision after SQLSTATE 40001 before trying again.
create or replace function public.save_personal_workspace(p_payload jsonb, p_expected_revision bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_revision bigint;
  next_revision bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Workspace payload must be a JSON object' using errcode = '22023';
  end if;

  select revision into current_revision
    from public.personal_workspaces where user_id = auth.uid() for update;

  if not found then
    if p_expected_revision <> 0 then
      raise exception 'Workspace changed on another device' using errcode = '40001';
    end if;
    insert into public.personal_workspaces(user_id, payload, revision)
      values (auth.uid(), p_payload, 1) on conflict (user_id) do nothing;
    if not found then
      raise exception 'Workspace changed on another device' using errcode = '40001';
    end if;
    return 1;
  end if;

  if current_revision <> p_expected_revision then
    raise exception 'Workspace changed on another device' using errcode = '40001';
  end if;
  next_revision := current_revision + 1;
  update public.personal_workspaces
    set payload = p_payload, revision = next_revision, updated_at = now()
    where user_id = auth.uid();
  return next_revision;
end;
$$;

revoke all on function public.save_personal_workspace(jsonb, bigint) from public;
grant execute on function public.save_personal_workspace(jsonb, bigint) to authenticated;
