-- Apply only after testing on a private PostgreSQL copy. No historical backfill.
create table if not exists public.scan_revisions (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid references public.question_papers(id),
  actor_id uuid,
  previous_pages jsonb,
  new_pages jsonb,
  saved_at timestamptz default now()
);
alter table public.scan_revisions enable row level security;
-- Hosted projects can grant service_role full table access by default.
revoke all on public.scan_revisions from public, anon, authenticated, service_role;
grant insert on public.scan_revisions to service_role;
create index if not exists scan_revisions_paper_saved_idx
  on public.scan_revisions(paper_id, saved_at);

create or replace function public.commit_scan_revision(
  target uuid, actor uuid, expected text[], staged jsonb
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  prior jsonb;
  old_keys text[];
  affected integer;
begin
  if public.is_admin(actor) is not true then raise exception 'Admin required'; end if;
  perform 1 from public.question_papers q where q.id = target
    and q.ocr_status is distinct from 'admin_verified'
    and q.ocr_job_status is distinct from 'ongoing'
    and coalesce(q.extracted_questions_html,'') = ''
    and coalesce(q.ocr_text,'') = '' and coalesce(q.ocr_html,'') = ''
    for update;
  if not found then raise exception 'Protected or missing paper'; end if;
  perform 1 from public.paper_images i where i.question_paper_id = target
    order by i.page_number for update;
  select jsonb_agg(to_jsonb(i) order by i.page_number),
         array_agg(i.storage_key order by i.page_number)
    into prior, old_keys from public.paper_images i where i.question_paper_id = target;
  if prior is null or old_keys is distinct from expected or
     jsonb_typeof(staged) is distinct from 'array' or
     jsonb_array_length(staged) is distinct from cardinality(old_keys) or
     exists (select 1 from public.paper_images i where i.question_paper_id = target
       and (i.ocr_status = 'admin_verified' or coalesce(i.ocr_text,'') <> '')) then
    raise exception 'Protected or stale scans';
  end if;
  if (select count(distinct page->>'storage_key') from jsonb_array_elements(staged) page)
       <> cardinality(expected) or exists (
    select 1 from jsonb_array_elements(staged) page
    where coalesce(page->>'storage_key','') !~ '^(question-papers|papers)/[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+[.]webp$'
      or coalesce((page->>'width')::integer,0) <= 0
      or coalesce((page->>'height')::integer,0) <= 0
      or coalesce((page->>'file_size')::bigint,0) <= 0
  ) then raise exception 'Invalid scan metadata'; end if;
  insert into public.scan_revisions(paper_id, actor_id, previous_pages, new_pages)
    values (target, actor, prior, staged);
  update public.paper_images i set storage_key = x.page->>'storage_key',
    width = (x.page->>'width')::integer, height = (x.page->>'height')::integer,
    file_size = (x.page->>'file_size')::bigint, mime_type = 'image/webp',
    original_filename = x.page->>'original_filename'
  from jsonb_array_elements(staged) with ordinality as x(page, pos)
  where i.question_paper_id = target and i.page_number = x.pos
    and i.storage_key = expected[i.page_number];
  get diagnostics affected = row_count;
  if affected <> cardinality(expected) then raise exception 'Incomplete revision'; end if;
  return true;
end;
$$;
revoke execute on function public.commit_scan_revision(uuid, uuid, text[], jsonb) from public, anon, authenticated;
grant execute on function public.commit_scan_revision(uuid, uuid, text[], jsonb) to service_role;

do $check$
declare role_name text;
begin
  if not (select relrowsecurity from pg_class where oid='public.scan_revisions'::regclass)
     or not has_table_privilege('service_role','public.scan_revisions','INSERT')
     or not has_function_privilege('service_role','public.commit_scan_revision(uuid,uuid,text[],jsonb)','EXECUTE')
     or (select prosecdef from pg_proc where oid='public.commit_scan_revision(uuid,uuid,text[],jsonb)'::regprocedure)
  then raise exception 'Revision setup failed'; end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if has_table_privilege(role_name,'public.scan_revisions','SELECT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
       or (role_name <> 'service_role' and
           (has_table_privilege(role_name,'public.scan_revisions','INSERT')
            or has_function_privilege(role_name,'public.commit_scan_revision(uuid,uuid,text[],jsonb)','EXECUTE')))
    then raise exception 'Unexpected scan privilege for %',role_name; end if;
  end loop;
end $check$;
