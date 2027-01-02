begin;
-- Only the current caller can be checked. No user identifiers leave this function.
create or replace function public.mpc_editor_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
 select coalesce(public.is_admin(auth.uid()) and (
   auth.jwt()->>'aal' = 'aal2' or
   (auth.jwt()->>'aal' = 'aal1' and not exists (
     select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified'
   ))
 ), false)
$$;
revoke all on function public.mpc_editor_allowed() from public,anon,authenticated,service_role;
grant execute on function public.mpc_editor_allowed() to authenticated;
alter table public.site_settings add column if not exists ads_enabled boolean default false;
create table if not exists public.paper_analysis (
 paper_id uuid primary key references public.question_papers(id),
 syllabus_id uuid references public.syllabi(id),
 overview text, exam_pattern text, unit_mapping text, topics text, preparation_notes text,
 status text default 'draft' check(status in ('draft','reviewed','published')),
 reviewed_by uuid, reviewed_at timestamptz, source_hash text, rejection_reason text,
 updated_at timestamptz default now()
);
alter table public.paper_analysis enable row level security;
revoke all on public.paper_analysis from public, anon, authenticated, service_role;
grant select (paper_id,syllabus_id,overview,exam_pattern,unit_mapping,topics,preparation_notes,status) on public.paper_analysis to anon;
grant select (paper_id,syllabus_id,overview,exam_pattern,unit_mapping,topics,preparation_notes,status,updated_at,rejection_reason) on public.paper_analysis to authenticated;
grant insert (paper_id,syllabus_id,overview,exam_pattern,unit_mapping,topics,preparation_notes,status,source_hash,rejection_reason),
      update (paper_id,syllabus_id,overview,exam_pattern,unit_mapping,topics,preparation_notes,status,source_hash,rejection_reason) on public.paper_analysis to authenticated;
create index if not exists paper_analysis_syllabus_idx on public.paper_analysis(syllabus_id);
do $$
begin
 if not exists(select from pg_policies where schemaname='public' and tablename='paper_analysis' and policyname='Published only') then
 create policy "Published only" on public.paper_analysis for select to anon,authenticated using
 (status='published' and exists(select from public.question_papers p where p.id=paper_id and p.status='approved'));
 end if;
 if not exists(select from pg_policies where schemaname='public' and tablename='paper_analysis' and policyname='Analysis editors') then
 create policy "Analysis editors" on public.paper_analysis for all to authenticated using((select public.mpc_editor_allowed())) with check((select public.mpc_editor_allowed()));
 end if;
end $$;

-- Queue derived from approved source rows, including future uploads.
create or replace view public.mpc_analysis_queue with (security_invoker=true) as
 select p.id,p.title,p.slug,p.department_id,p.semester,p.exam_year,p.subject_name,p.ocr_text,p.extracted_questions_html,
 md5(jsonb_build_array(p.ocr_text,p.extracted_questions_html,p.title,p.semester,p.exam_year,p.department_id)::text) source_hash
 from public.question_papers p where p.status='approved' and (select public.mpc_editor_allowed());
revoke all on public.mpc_analysis_queue from public,anon,authenticated,service_role;
grant select on public.mpc_analysis_queue to authenticated;

create or replace function public.mpc_analysis_guard() returns trigger language plpgsql set search_path='' as $$
declare src record; body text;
begin
 if not public.mpc_editor_allowed() then raise exception 'Editor verification required'; end if;
 if tg_op='UPDATE' and new.paper_id is distinct from old.paper_id then raise exception 'Paper cannot change'; end if;
 select * into src from public.mpc_analysis_queue where id=new.paper_id;
 if not found or new.source_hash is distinct from src.source_hash or nullif(trim(coalesce(nullif(src.ocr_text,''),regexp_replace(src.extracted_questions_html,'<[^>]*>',' ','g'))),'') is null then
 raise exception 'Missing or stale paper text'; end if;
 if new.syllabus_id is not null and not exists (select from public.public_syllabi s where s.id=new.syllabus_id and s.department_id=src.department_id and (s.semester is null or s.semester=src.semester)) then raise exception 'Check syllabus'; end if;
 new.updated_at=clock_timestamp();
 if new.status='draft' then new.reviewed_by=null; new.reviewed_at=null; return new; end if;
 if new.status is null or new.rejection_reason is not null or nullif(trim(new.overview),'') is null or nullif(trim(new.topics),'') is null or nullif(trim(new.preparation_notes),'') is null then raise exception 'Review and complete the study notes';end if;
 if new.status='reviewed' then new.reviewed_by=auth.uid();new.reviewed_at=now();return new;end if;
 if tg_op='INSERT' or old.status<>'reviewed' or (to_jsonb(new)-'status'-'updated_at') is distinct from (to_jsonb(old)-'status'-'updated_at') then raise exception 'Review this revision before publication';end if;
 perform pg_advisory_xact_lock(20261228);
 body=lower(concat_ws(' ',new.overview,new.exam_pattern,new.topics,new.unit_mapping,new.preparation_notes));
 if exists (
 with words as (select distinct w from regexp_split_to_table(body,'[[:space:][:punct:]]+') w where length(w)>1),
 candidates as (select a.paper_id,lower(concat_ws(' ',a.overview,a.exam_pattern,a.topics,a.unit_mapping,a.preparation_notes)) txt from public.paper_analysis a where a.paper_id<>new.paper_id)
 select from candidates c where body=c.txt or
 (with other as (select distinct w from regexp_split_to_table(c.txt,'[[:space:][:punct:]]+') w where length(w)>1)
 select (select count(*) from (select * from words intersect select * from other) i)::numeric /
 nullif((select count(*) from (select * from words union select * from other) u),0)>=0.80)
 ) then raise exception 'Study notes too similar to another analysis';end if;
 return new;
end $$;
revoke all on function public.mpc_analysis_guard() from public,anon,authenticated,service_role;
do $$ begin
 if not exists(select from pg_trigger where tgname='mpc_analysis_guard' and tgrelid='public.paper_analysis'::regclass) then
 create trigger mpc_analysis_guard before insert or update on public.paper_analysis for each row execute function public.mpc_analysis_guard();
 end if;
end $$;
do $$ begin
 if not (select relrowsecurity from pg_class where oid='public.paper_analysis'::regclass)
   or has_table_privilege('anon','public.mpc_analysis_queue','select')
   or has_table_privilege('authenticated','public.paper_analysis','delete,truncate')
   or has_column_privilege('authenticated','public.paper_analysis','reviewed_by','select')
   or has_column_privilege('anon','public.paper_analysis','source_hash','select')
   or has_function_privilege('anon','public.mpc_editor_allowed()','execute')
   or not has_column_privilege('anon','public.paper_analysis','overview','select')
   or not has_table_privilege('authenticated','public.mpc_analysis_queue','select')
 then raise exception 'Unexpected analysis privileges'; end if;
end $$;
commit;
