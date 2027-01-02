// Only invoked inside the fresh loopback cluster in test-s02-local.mjs.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'

export async function testAnalysis(q,read,a,b,actor) {
  const student=randomUUID()
  await q(`create schema auth;
    create table auth.mfa_factors(user_id uuid,status text);
    create function auth.uid() returns uuid language sql stable as $$
      select current_setting('fixture.uid',true)::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select jsonb_build_object('aal',current_setting('fixture.aal',true)) $$;
    grant usage on schema auth to authenticated;
    create table site_settings(id text primary key);
    insert into site_settings values('default');
    create table syllabi(id uuid primary key,department_id uuid,semester integer);
    create view public_syllabi as select * from syllabi;
    alter table question_papers add column status text default 'approved',
      add column title text default 'test',add column slug text,add column department_id uuid,
      add column semester int,add column exam_year smallint,add column subject_name text;
    grant select on question_papers to anon,authenticated;
    update question_papers set ocr_text='Fixture only';
    insert into auth.mfa_factors values ('${actor}','verified')`)
  const sql=read('supabase/migrations/20261228090000_paper_analysis.sql')
  await q(sql)
  await q(sql)
  assert.equal((await q('select ads_enabled from site_settings')).rows[0].ads_enabled,false)
  const setUser=async(uid,aal)=>{
    await q('reset role')
    await q("select set_config('fixture.uid',$1,false),set_config('fixture.aal',$2,false)",[uid,aal])
    await q('set role authenticated')
  }
  const queue=()=>q('select * from mpc_analysis_queue')
  const visible=()=>q('select paper_id,status,overview from paper_analysis')
  await setUser(student,'aal1')
  assert.equal((await queue()).rowCount,0)
  await setUser(actor,'aal1')
  assert.equal((await queue()).rowCount,0)
  await setUser(actor,'aal2')
  const items=(await queue()).rows
  assert.equal(items.length,2)
  const hash=id=>items.find(i=>i.id===id).source_hash
  const columns=read('src/pages/admin/Review.tsx').match(/const reviewColumns="([a-z_,]+)"/)[1]
  const insert=(id,source)=>q(`insert into paper_analysis
    (paper_id,status,overview,topics,preparation_notes,source_hash)
    values($1,'draft','Alpha','Beta','Gamma',$2) returning ${columns}`,[id,source])
  await assert.rejects(insert(a,'stale'),/stale/)
  await insert(a,hash(a))
  await setUser(student,'aal1')
  assert.equal((await visible()).rowCount,0)
  assert.equal((await q("update paper_analysis set status='reviewed'")).rowCount,0)
  await setUser(actor,'aal2')
  const change=(id,status)=>q(`update paper_analysis set status=$2 where paper_id=$1 returning ${columns}`,[id,status])
  await assert.rejects(change(a,'published'),/Review this revision/)
  await change(a,'reviewed')
  await change(a,'published')
  await insert(b,hash(b))
  await change(b,'reviewed')
  await assert.rejects(change(b,'published'),/too similar/)
  assert.equal((await q("update paper_analysis set status='draft' where updated_at='2000-01-01'")).rowCount,0)
  await setUser(student,'aal1')
  assert.equal((await visible()).rowCount,1)
  await assert.rejects(q('select reviewed_by from paper_analysis'),{code:'42501'})
  await q('reset role')
  await q('set role anon')
  assert.equal((await visible()).rowCount,1)
  await assert.rejects(queue(),{code:'42501'})
  await assert.rejects(q('select source_hash from paper_analysis'),{code:'42501'})
  await q('reset role')
  console.log('PASS analysis replay, ads off, MFA, private drafts, stale edits, review, similarity and publication')
  const events=read('supabase/migrations/20270102000200_publishing_events.sql')
  await q(events)
  await q(events)
  const event=type=>q("insert into publishing_events(attempt_id,source,event_type) values($1,'admin',$2)",[a,type])
  await q('set role service_role')
  await event('attempted')
  await event('queued')
  await assert.rejects(event('queued'),{code:'23505'})
  await assert.rejects(event('deployed'),{code:'23514'})
  await q("insert into publishing_events(attempt_id,source,event_type,deployment_id,completed_at) values($1,'admin','deployed','fixture',now())",[a])
  await setUser(student,'aal1')
  const history=()=>q('select * from publishing_events')
  assert.equal((await history()).rowCount,0)
  await setUser(actor,'aal2')
  assert.equal((await history()).rowCount,3)
  await assert.rejects(event('build_failed'),{code:'42501'})
  await q('reset role')
  console.log('PASS append-only delivery history, editor access and completion evidence')
}
