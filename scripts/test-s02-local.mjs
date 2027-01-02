import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {randomUUID,randomBytes,randomInt} from 'node:crypto'
import {resolve} from 'node:path'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

const lab = resolve('scratch/s02-lab')
const require = createRequire(lab+'/package.json')
const {Client} = require('pg')
const {Miniflare} = require('miniflare')
const dir = mkdtempSync(lab+'/run-')
const data = dir+'/db'
const port = randomInt(49152,64000)
const password = randomBytes(32).toString('hex')
const pg = (name,...args) => execFileSync(lab+'/node_modules/@embedded-postgres/windows-x64/native/bin/'+name+'.exe',args,{windowsHide:true,stdio:['ignore','ignore','inherit']})
const read = path => readFileSync(path,'utf8')
const a=randomUUID(), b=randomUUID(), actor=randomUUID()
const db = new Client({host:'127.0.0.1',port,user:'s02',database:'postgres',password,ssl:false})
const q=(sql,args)=>db.query(sql,args)
let mf, started=false
try {
  writeFileSync(dir+'/pw',password+'\n')
  try { pg('initdb','-D',data,'-U','s02','-A','scram-sha-256','--pwfile='+dir+'/pw','-E','UTF8','--locale=C','--no-sync') }
  finally { unlinkSync(dir+'/pw') }
  pg('pg_ctl','-D',data,'-l',dir+'/server.log','-o','-h 127.0.0.1 -p '+port,'-w','start')
  started=true
  await db.connect()
  const images=read('supabase/migrations/20261215000000_mpc_v2_clean_schema.sql').match(/CREATE TABLE IF NOT EXISTS public\.paper_images \([\s\S]*?\n\);/)[0]
  await q(`create role anon; create role authenticated; create role service_role bypassrls;
    create table public.question_papers(id uuid primary key,ocr_status text,ocr_job_status text,
      extracted_questions_html text,ocr_text text,ocr_html text);
    ${images}
    alter table paper_images add column ocr_status text, add column ocr_text text;
    grant select,update on question_papers,paper_images to service_role;
    create function public.is_admin(uuid) returns boolean language sql as $$ select $1 = '${actor}'::uuid $$;`)
  await q('alter default privileges in schema public grant all on tables to anon,authenticated,service_role')
  await q('alter default privileges in schema public grant execute on functions to anon,authenticated,service_role')
  await q(read('supabase/migrations/20270102000100_scan_revisions.sql'))
  console.log('Migration applied on fresh PostgreSQL', (await q('show server_version')).rows[0].server_version)
  mf=new Miniflare({host:'127.0.0.1',script:'addEventListener("fetch",()=>{})',r2Buckets:['S02'],r2Persist:dir+'/r2'})
  const bucket=await mf.getR2Bucket('S02')
  assert.equal((await bucket.list()).objects.length,0)
  const keys=id=>[1,2].map(i=>'question-papers/'+id+'/page-0'+i+'.webp')
  const old=keys(a), fresh=keys(randomUUID())
  const source=read('cloudflare-worker/worker.js').replace(/^import .*$/gm,'').split('export default')[0]
  let sqlError
  const handlers=runInNewContext(source+`
    verifyAdminJwt=async()=>({ok:true,userId:actor})
    checkRateLimit=async()=>({allowed:true})
    getServiceSupabaseConfig=()=>({supabaseUrl:'https://fixture.invalid',serviceKey:'test'})
    ;({handleUpload,handleDelete,handleScanRevision})`,{
    Response,Headers,URL,TextEncoder,TextDecoder,actor,
    fetch: async (url,opts)=>{
      assert.equal(url,'https://fixture.invalid/rest/v1/rpc/commit_scan_revision')
      const x=JSON.parse(opts.body)
      sqlError=null
      await q('set role service_role')
      try {
        const r=await q('select public.commit_scan_revision($1,$2,$3,$4) ok',[x.target,x.actor,x.expected,JSON.stringify(x.staged)])
        return Response.json(r.rows[0].ok)
      } catch(e) {
        sqlError=e
        if (e.message.startsWith('forced ')) await q('rollback to fixture_failure')
        return new Response(null,{status:409})
      }
      finally {await q('reset role')}
    }
  })
  const env={MPC_PAPERS:bucket}
  const upload=(key,body)=>handlers.handleUpload(new Request('http://localhost/',{method:'POST',headers:{'X-Paper-Id':a,'X-Storage-Key':key},body}),env,{},'local','/upload/admin')
  const files=new Map()
  for(const key of [...old,...fresh]){
    const bytes=Buffer.from('RIFF0000WEBP'+randomUUID())
    assert.equal((await upload(key,bytes)).status,200)
    files.set(key,bytes)
  }
  const checkFiles=async()=>{
    assert.equal((await bucket.list()).objects.length,4)
    for(const [key,bytes] of files)assert.deepEqual(Buffer.from(await (await bucket.get(key)).arrayBuffer()),bytes)
  }
  assert.equal((await upload(old[0],Buffer.from('RIFF0000WEBPchanged'))).status,409)
  for(const headers of [{'X-Storage-Key':old[0]},{'X-Paper-Id':a}])
    assert.equal((await handlers.handleDelete(new Request('http://localhost/',{headers}),env,{})).status,409)
  await checkFiles()
  console.log('PASS R2 create-only, exact and prefix retention')
  await q('insert into question_papers(id) values ($1),($2)',[a,b])
  for(const id of [a,b])for(const [i,key] of old.entries())
    await q('insert into paper_images(question_paper_id,page_number,storage_key,width,height,file_size,original_filename) values($1,$2,$3,1,1,$4,$5)',[id,i+1,key,files.get(key).length,'scan.webp'])
  const rows=async id=>(await q('select * from paper_images where question_paper_id=$1 order by page_number',[id])).rows
  const original=await rows(a), second=await rows(b)
  const history=async()=>(await q('select * from scan_revisions order by saved_at')).rows
  const save=async(expected,target)=> (await handlers.handleScanRevision({json:async()=>({paperId:a,expected,pages:target.map(storageKey=>({storageKey,width:1,height:1,fileSize:files.get(storageKey).length}))})},env,{})).status
  async function check(expected,n){
    assert.deepEqual((await rows(a)).map(r=>r.storage_key),expected)
    assert.deepEqual(await rows(b),second)
    assert.equal((await history()).length,n)
    await checkFiles()
  }
  for(const [table,event] of [['scan_revisions','insert'],['paper_images','update']]){
    await q('begin')
    await q(`create or replace function stop_test() returns trigger language plpgsql as $$ begin
      raise exception 'forced ${event}'; end $$;
      create trigger stop_test before ${event} on ${table} for each row ${event==='update'?'when (new.page_number=2)':''} execute function stop_test()`)
    await q('savepoint fixture_failure')
    assert.equal(await save(old,fresh),409)
    assert.equal(sqlError.message,'forced '+event)
    await check(old,0)
    assert.deepEqual(await rows(a),original)
    await q('rollback')
    console.log('PASS forced '+event+' rollback')
  }
  assert.equal(await save(old,fresh),200,sqlError?.message)
  await check(fresh,1)
  assert.equal(await save(old,fresh),409)
  assert.match(sqlError.message,/stale/)
  await check(fresh,1)
  await assert.rejects(q('update question_papers set id=$1 where id=$2',[randomUUID(),a]),{code:'23503'})
  await check(fresh,1)
  for(const role of ['anon','authenticated','service_role']){
    await q('set role '+role)
    await assert.rejects(history(),{code:'42501'})
    if(role!=='service_role')await assert.rejects(q('select public.commit_scan_revision(null,null,null,null)'),{code:'42501'})
    await q('reset role')
  }
  console.log('PASS replacement, stale save, restricted history, FK rejection')
  const prior=(await history())[0].previous_pages.map(p=>p.storage_key)
  assert.deepEqual(prior,old)
  assert.equal(await save(fresh,prior),200,sqlError?.message)
  await check(old,2)
  assert.deepEqual(await rows(a),original)
  assert.deepEqual((await history())[1].previous_pages.map(p=>p.storage_key),fresh)
  console.log('PASS reverse revision, both histories, both papers, all bytes')
  if (process.argv.includes('--analysis')) {
    const {testAnalysis}=await import('./tests/analysis-db-local.mjs')
    await testAnalysis(q,read,a,b,actor)
    if(process.argv.includes('--admin-updates')){
      const {testUpdates}=await import('./tests/admin-updates-local.mjs')
      await testUpdates(q,read,actor)
    }
  }
} finally {
  try { await db.end() } finally {
    if(started)pg('pg_ctl','-D',data,'-m','fast','-w','stop')
    if(mf)await mf.dispose()
  }
}


