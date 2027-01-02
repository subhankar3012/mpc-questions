-- Append-only delivery evidence. Never store hook URLs, tokens, request bodies or emails.
create table if not exists public.publishing_events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid,
  source text,
  event_type text,
  recorded_at timestamptz default clock_timestamp(),
  deployment_id text,
  completed_at timestamptz,
  constraint publishing_event_fields check (
    attempt_id is not null and source is not null and source in ('admin','ocr')
    and event_type is not null and event_type in
      ('attempted','queued','rejected','unconfirmed','deployed','build_failed')
    and recorded_at is not null
    and case when event_type in ('deployed','build_failed')
      then completed_at is not null and nullif(btrim(deployment_id),'') is not null
      else completed_at is null and deployment_id is null end
  ),
  unique(attempt_id,event_type)
);
create unique index if not exists publishing_one_hook_result
  on public.publishing_events(attempt_id) where event_type in ('queued','rejected','unconfirmed');
create unique index if not exists publishing_one_build_result
  on public.publishing_events(attempt_id) where event_type in ('deployed','build_failed');
create index if not exists publishing_events_recent
  on public.publishing_events(event_type,recorded_at desc);
alter table public.publishing_events enable row level security;
revoke all on public.publishing_events from public,anon,authenticated,service_role;
grant insert(attempt_id,source,event_type,deployment_id,completed_at) on public.publishing_events to service_role;
grant select on public.publishing_events to authenticated;
do $check$
begin
  if not exists (select from pg_policies where schemaname='public'
    and tablename='publishing_events' and policyname='Publishing editors read') then
    create policy "Publishing editors read" on public.publishing_events
    for select to authenticated using ((select public.mpc_editor_allowed()));
  end if;
  if has_table_privilege('anon','public.publishing_events','select')
    or has_any_column_privilege('authenticated','public.publishing_events','insert,update')
    or has_table_privilege('service_role','public.publishing_events','select,update,delete,truncate')
    or not has_column_privilege('service_role','public.publishing_events','event_type','insert')
  then raise exception 'Unexpected publishing grants'; end if;
end $check$;
