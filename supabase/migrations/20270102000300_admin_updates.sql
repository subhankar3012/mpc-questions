-- Additive only. Confirm a verified authenticator and test on staging before rollout.
begin;
create table if not exists public.admin_deliveries (
  event_key text primary key,
  kind text not null,
  metrics jsonb not null default '{}',
  created_at timestamptz not null default now(),
  state text not null default 'queued' check(state in ('queued','sending','sent','retry','failed')),
  attempts int not null default 0,
  retry_at timestamptz not null default now(),
  sent_at timestamptz,
  history jsonb not null default '[]'
);
alter table public.admin_deliveries enable row level security;
grant select on public.admin_deliveries to authenticated;
grant select,insert,update on public.admin_deliveries to service_role;
do $$
begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='admin_deliveries' and policyname='read_mfa_deliveries') then
   create policy read_mfa_deliveries on public.admin_deliveries for select to authenticated using
    (public.is_admin(auth.uid()) and auth.jwt()->>'aal'='aal2' and
     auth.jwt()->'amr' @> '[{"method":"totp"}]'::jsonb);
 end if;
 if exists(select 1 from pg_publication where pubname='supabase_realtime' and not puballtables)
   and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='admin_deliveries') then
   alter publication supabase_realtime add table public.admin_deliveries;
 end if;
end $$;
create index if not exists mpc_delivery_due on public.admin_deliveries (retry_at) where state in ('queued','sending','retry');
create index if not exists mpc_delivery_recent on public.admin_deliveries (kind,created_at desc);
create index if not exists mpc_archive_filters on public.question_papers
 (department_id,semester,exam_year desc,approved_at desc,id) where status='approved';
create index if not exists mpc_archive_ocr_log on public.question_papers
 (ocr_job_status,ocr_updated_at desc nulls last,id) where status='approved';
create index if not exists mpc_archive_code_like on public.question_papers
 using gin (paper_code extensions.gin_trgm_ops) where status='approved';
create index if not exists mpc_archive_slug_like on public.question_papers
 using gin (slug extensions.gin_trgm_ops) where status='approved';
-- Restrict authenticated admin data access in addition to the existing permissive policies.
-- Preserve anonymous readers and the role lookup needed before a TOTP challenge.
do $$
declare target text;
begin
 foreach target in array array['question_papers','paper_images','paper_questions','site_settings',
  'departments','exam_types','semesters','syllabi','question_paper_reports','contact_submissions',
  'admin_audit_logs','paper_analysis','publishing_events','donation_settings','donation_confirmations',
  'docs','doc_sections','notices','notice_buttons'] loop
  if exists(select 1 from pg_class where oid=to_regclass('public.'||target) and relrowsecurity)
    and not exists(select 1 from pg_policies where schemaname='public' and tablename=target and policyname='mpc_admin_must_use_totp') then
   execute format($policy$
     create policy mpc_admin_must_use_totp on public.%I as restrictive for all to authenticated
     using (public.is_admin(auth.uid()) is false or
       (auth.jwt()->>'aal'='aal2' and auth.jwt()->'amr' @> '[{"method":"totp"}]'::jsonb))
   $policy$,target);
  end if;
 end loop;
end $$;
commit;
