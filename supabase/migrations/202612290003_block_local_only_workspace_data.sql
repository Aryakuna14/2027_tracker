-- Journal and wellbeing records remain in IndexedDB. Enforce that rule at the
-- database boundary too, so direct table writes or older clients cannot put
-- them back into a cloud workspace payload.
alter table public.personal_workspaces
  add constraint personal_workspaces_excludes_local_only_collections
  check (
    not (payload ?| array['journal', 'checkins'])
    and (
      jsonb_typeof(payload->'records') is distinct from 'object'
      or not ((payload->'records') ?| array['journal', 'checkins'])
    )
  );
