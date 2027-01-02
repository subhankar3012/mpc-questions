// Isolated Auth, PostgREST, Turnstile, Apps Script, MailApp and Elasticsearch.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createHash,createHmac,randomUUID} from 'node:crypto'
import {adminAccess} from '../cloudflare-worker/admin-access.mjs'
import {dayWindow,report,send,flush,tick} from '../cloudflare-worker/admin-updates.mjs'
import {rankedQuery,elasticSearch} from '../cloudflare-worker/elastic.mjs'
const origin='https://fixture.invalid',email='owner@example.invalid'
const env={SUPABASE_URL:origin,SUPABASE_ANON_KEY:'fixture',SUPABASE_SERVICE_ROLE_KEY:'fixture',
  MPC_ADMIN_EMAILS:email,TURNSTILE_SECRET_KEY:'fixture',MPC_RELAY_SECRET:randomUUID(),
  MPC_RELAY_URL:'https://script.google.com/macros/s/fixture/exec'}
const res=(data,status=200)=>Response.json(data,{status})
const original=globalThis.fetch
test('login, lock, forgot cooldown, generic acknowledgement and challenge binding',async t=>{
 t.after(()=>globalThis.fetch=original)
 const cache=new Map(),jobs=[],deliveries=[]
 env.RATE_LIMIT_KV={get:async k=>cache.get(k),put:async(k,v)=>cache.set(k,v)}
 let action='forgot',recoveries=0
 globalThis.fetch=async(url,options)=>{
   if(url.includes('siteverify'))return res({success:true,hostname:'fixture.invalid',action})
   if(url.includes('/recover?')){recoveries++;return res({})}
   if(url.includes('/token?'))return res({},400)
   if(url.includes('/admin_deliveries?')){deliveries.push(JSON.parse(options.body));return res({})}
   throw Error('Unexpected network')
 }
 const call=(path,user=email)=>adminAccess(new Request(origin+'/api/access/'+path,{
   method:'POST',headers:{Origin:origin,'content-type':'application/json'},
   body:JSON.stringify({email:user,password:'fixture-only',challenge:'fixture'})}),
   env,{waitUntil:job=>jobs.push(job)},{'Access-Control-Allow-Origin':origin},'local',()=>({ok:false}))
 assert.equal((await call('login')).status,403)
 assert.equal((await call('confirmed')).status,403)
 for(const user of [email,email,'other@example.invalid'])assert.equal((await call('forgot',user)).status,202)
 assert.equal(recoveries,1)
 action='login'
 for(let i=0;i<6;i++)assert.equal((await call('login')).status,i>=4?429:401)
 await Promise.all(jobs)
 assert.deepEqual(deliveries.map(d=>d.kind).sort(),['admin.account.locked','admin.login.challenge_failed','admin.login.failed','admin.login.failed_burst','admin.password.reset_requested'])
 assert.doesNotMatch(JSON.stringify(deliveries),/fixture-only|@example|access_token/)
})
test('IST cutoff, unavailable sources, empty and busy counts, replay and failed delivery',async t=>{
 t.after(()=>globalThis.fetch=original)
 const now=Date.parse('2027-01-02T15:30:00Z')
 assert.equal(dayWindow(now-1).key,'2027-01-01')
 assert.equal(dayWindow(now+1200000).key,'2027-01-02')
 let rows=[],writes=0
 globalThis.fetch=async(url,opts)=>{
   if(String(url).includes('script.google'))return res({},503)
   if(opts.method==='HEAD'){
     if(url.includes('contact_submissions'))return res({},503)
     return new Response(null,{headers:{'content-range':'*/'+(url.includes('question_papers')?7:0)}})
   }
   if(opts.method==='POST'){writes++;rows=[{...JSON.parse(opts.body),state:'queued',attempts:0,history:[]}];return res({})}
   if(opts.method==='PATCH'){Object.assign(rows[0],JSON.parse(opts.body));return res(rows)}
   return res(rows)
 }
 await report(env,now);await report(env,now+3600000)
 assert.equal(writes,1)
 assert.equal(rows[0].metrics.messages,null)
 assert.equal(rows[0].metrics.uploads,7)
 assert.equal(rows[0].metrics.issues,0)
 await flush(env)
 assert.equal(rows[0].state,'retry')
 assert.equal(rows[0].history.length,1)
 assert.equal(rows[0].sent_at,null)
})
test('Portfolio relay signature, replay prevention, duplicate delivery key, no real mail',async t=>{
 t.after(()=>globalThis.fetch=original)
 const props=new Map([['MPC_RELAY_SECRET',env.MPC_RELAY_SECRET],['MPC_OWNER_EMAIL',email]])
 const mail=[],cache=new Map()
 const receive=runInNewContext(readFileSync('cloudflare-worker/mpc-mail-relay.gs','utf8')+'\ndoPost',{
   PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
   ContentService:{MimeType:{},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
   LockService:{getScriptLock:()=>({tryLock:()=>true,hasLock:()=>false})},
   CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
   Utilities:{Charset:{},DigestAlgorithm:{},formatDate:()=>'',computeDigest:(_,v)=>[...createHash('sha256').update(v).digest()],
     computeHmacSha256Signature:(v,k)=>[...createHmac('sha256',k).update(v).digest()]},
   MailApp:{getRemainingDailyQuota:()=>5,sendEmail:m=>mail.push(m)}
 })
 let captured
 globalThis.fetch=async(url,options)=>{captured={postData:{contents:options.body}};return res(receive(captured))}
 const row={kind:'daily.digest',event_key:'daily.digest:fixture',metrics:{uploads:2}}
 await send(env,row);assert.equal(receive(captured).ok,false)
 await send(env,row);assert.equal(mail.length,1);assert.equal(mail[0].to,email)
 await assert.rejects(send({...env,MPC_RELAY_SECRET:randomUUID()},row))
})
test('Elastic filters, exact code, fuzzy match, safe IDs and timeout fallback',async t=>{
 t.after(()=>globalThis.fetch=original)
 const query=rankedQuery({q:'MCA-101',semester:2})
 assert.equal(query.query.bool.should[0].term.code.value,'mca-101')
 assert.deepEqual(query.query.bool.filter,[{term:{semester:2}}])
 assert.equal(query.query.bool.should[2].multi_match.fuzziness,'AUTO')
 assert.throws(()=>rankedQuery({q:'test',page:0}))
 const request=()=>new Request(origin,{method:'POST',body:JSON.stringify({q:'algebra'})})
 const cfg={MPC_ELASTIC_ENABLED:'true',ELASTIC_URL:origin,ELASTIC_INDEX:'mpc-papers-test',ELASTIC_READ_KEY:'fixture'}
 const id=randomUUID()
 globalThis.fetch=async()=>res({hits:{total:{value:1,relation:'eq'},hits:[{_id:id,_source:{title:'private'}}]}})
 assert.deepEqual(await (await elasticSearch(request(),cfg,{})).json(),{ids:[id],total:1})
 globalThis.fetch=async()=>res({hits:{total:{value:1,relation:'eq'},hits:[{_id:'invalid'}]}})
 assert.equal((await elasticSearch(request(),cfg,{})).status,503)
 globalThis.fetch=async()=>res({timed_out:true})
 assert.equal((await elasticSearch(request(),cfg,{})).status,503)
})

test('email queue still runs if daily report storage is unavailable',async t=>{
 t.after(()=>globalThis.fetch=original)
 let flushed=false
 globalThis.fetch=async url=>{
   if(url.includes('state=in.')){flushed=true;return res([])}
   return res({},503)
 }
 await tick({...env,MPC_DAILY_ENABLED:'true',MPC_MAIL_ENABLED:'true'})
 assert.equal(flushed,true)
})
import {transform} from 'esbuild'
test('browser hydrates ranked IDs in order and falls back on outage or stale approval',async()=>{
 const source=readFileSync('src/services/questionPaperService.ts','utf8')
 const {code}=await transform(source,{loader:'ts',format:'cjs',define:{'import.meta':'{"env":{"VITE_ELASTIC_SEARCH":"true"}}'}})
 const ids=[randomUUID(),randomUUID()]
 const rows=ids.map((id,i)=>({id,title:'Paper '+i,slug:id,semester:2,exam_year:2026}))
 let available=rows,online=true,reads=0
 const supabase={
   rpc:()=>({then(resolve){reads++;resolve({data:[rows[0]]})}}),
   from:table=>{
     const filters={}
     return {select(){return this},eq(k,v){filters[k]=v;return this},in(){return this},order(){return {data:[]}},
       then(resolve){
         assert.equal(table,'question_papers')
         assert.deepEqual(filters,{status:'approved',semester:2})
         resolve({data:available})
       }}
   }
 }
 const module={exports:{}}
 runInNewContext(code,{module,exports:module.exports,console,AbortSignal,require:()=>({supabase,WORKER_URL:origin}),
   fetch:async()=>online?res({ids:[...ids].reverse(),total:2}):res({},503)})
 async function search(searchQuery){
   const result=await module.exports.searchQuestionPosts({searchQuery,semester:2})
   return Array.from(result.papers,p=>p.id)
 }
 assert.deepEqual(await search('ranked'),[...ids].reverse())
 assert.equal(reads,0)
 available=[rows[0]]
 assert.deepEqual(await search('stale'),[ids[0]])
 online=false
 assert.deepEqual(await search('offline'),[ids[0]])
 assert.equal(reads,2)
})
test('verified sign-in, repeat known device, password change and logout queue distinct private events',async t=>{
 t.after(()=>globalThis.fetch=original)
 const cache=new Map(),rows=new Map(),jobs=[]
 const cfg={...env,RATE_LIMIT_KV:{get:async k=>cache.get(k),put:async(k,v)=>cache.set(k,v)}}
 globalThis.fetch=async(url,opts)=>{
   assert.ok(url.startsWith(origin+'/rest/v1/admin_deliveries?'))
   const row=JSON.parse(opts.body)
   rows.set(row.event_key,row.kind)
   return res({})
 }
 const device=randomUUID(),userId=randomUUID()
 for(const action of ['confirmed','confirmed','password-changed','logout']){
   const token='fixture.'+Buffer.from(JSON.stringify({session_id:randomUUID()})).toString('base64url')+'.fixture'
   const req=new Request(origin+'/api/access/'+action,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({device})})
   const result=await adminAccess(req,cfg,{waitUntil:job=>jobs.push(job)},{'Access-Control-Allow-Origin':origin},'local',async()=>({ok:true,userId,token}))
   assert.equal(result.status,200)
 }
 await Promise.all(jobs)
 assert.deepEqual([...rows.values()].sort(),['admin.login','admin.login.new_device','admin.logout','admin.password.changed'])
 assert.ok([...rows.keys()].every(key=>!key.includes(device)&&!key.includes(userId)))
})

test('Cloudflare test response is restricted to loopback UI and isolated loopback Auth',async t=>{
 t.after(()=>globalThis.fetch=original)
 const local='http://localhost:5173'
 const config={...env,ENVIRONMENT:'local',LOCAL_ADMIN_ORIGIN:local,SUPABASE_URL:'http://127.0.0.1:54321',
   TURNSTILE_SECRET_KEY:'1x0000000000000000000000000000000AA',RATE_LIMIT_KV:{get:async()=>null,put:async()=>{}}}
 let tokens=0,mail=0
 globalThis.fetch=async url=>{
   const u=new URL(url)
   if(u.pathname.endsWith('/siteverify'))return res({success:true,hostname:'example.com','error-codes':[]})
   assert.equal(u.hostname,'127.0.0.1')
   if(u.pathname.endsWith('/token')){tokens++;return res({access_token:'fixture',refresh_token:'fixture'})}
   if(u.pathname.endsWith('/recover')){mail++;return res({})}
   return res({})
 }
 const send=(action,cfg=config)=>adminAccess(new Request(local+'/api/access/'+action,{
   method:'POST',headers:{Origin:local,'Content-Type':'application/json'},
   body:JSON.stringify({email,password:'fixture',challenge:'XXXX.DUMMY.TOKEN.XXXX'})
 }),cfg,{waitUntil:()=>{}},{'Access-Control-Allow-Origin':local},'127.0.0.1',()=>({ok:false}))
 for(const override of [{ENVIRONMENT:'production'},{SUPABASE_URL:origin},{TURNSTILE_SECRET_KEY:'fixture'}]){
   assert.equal((await send('login',{...config,...override})).status,403)
 }
 assert.equal(tokens,0)
 assert.equal((await send('login')).status,200)
 assert.equal((await send('forgot')).status,202)
 assert.equal((await send('reset')).status,200)
 assert.equal(tokens,1)
 assert.equal(mail,1)
})
