import assert from 'node:assert/strict'
export async function testUpdates(q,read,actor){
  await q(`reset role;
    create schema if not exists extensions;
    create extension if not exists pg_trgm with schema extensions;
    alter table question_papers add column approved_at timestamptz,add column paper_code text,
      add column ocr_updated_at timestamptz;
    alter table question_papers enable row level security;
    create policy test_role on question_papers for all to authenticated using (true);
    create or replace function auth.jwt() returns jsonb language sql stable as $$
      select current_setting('fixture.jwt')::jsonb $$;`)
  const sql=read('supabase/migrations/20270102000300_admin_updates.sql')
  await q(sql);await q(sql)
  await q("insert into admin_deliveries(event_key,kind) values ('daily.digest:fixture','daily.digest')")
  await q("select set_config('fixture.uid',$1,false)",[actor])
  await q("set role authenticated")
  for(const [aal,method,visible] of [['aal1','password',false],['aal2','phone',false],['aal2','totp',true]]){
    await q("select set_config('fixture.jwt',$1,false)",[JSON.stringify({aal,amr:[{method}]})])
    for(const table of ['question_papers','admin_deliveries']){
      assert.equal((await q('select * from '+table)).rowCount>0,visible)
    }
  }
  await assert.rejects(q("insert into admin_deliveries(event_key,kind) values ('x','x')"))
  await q('reset role')
  console.log('PASS additive migration twice, trigrams, AAL1 and phone denied, TOTP admin reads, client writes denied')
}
