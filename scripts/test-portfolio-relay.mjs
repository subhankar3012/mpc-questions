import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {createHash,createHmac,randomUUID,randomBytes} from 'node:crypto'
import {buildRelay} from './build-portfolio-relay.mjs'
import {send,flush,operations,deliveryKey} from '../cloudflare-worker/admin-updates.mjs'
import worker from '../cloudflare-worker/worker.js'

const {combined,extension}=buildRelay()
const owner='owner@example.invalid'
const env={MPC_OWNER_EMAIL:owner,MPC_ADMIN_EMAILS:owner,MPC_RELAY_SECRET:randomUUID(),
 MPC_MAIL_ENABLED:'true',MPC_RELAY_URL:'https://script.google.com/macros/s/fixture/exec',
 SUPABASE_URL:'https://fixture.invalid',SUPABASE_ANON_KEY:'fixture',SUPABASE_SERVICE_ROLE_KEY:'fixture',TURNSTILE_SECRET_KEY:'fixture'}
const original=globalThis.fetch
function setup(t){
 const mail=[],cache=new Map(),db=new Map(),jobs=[],kv=new Map()
 const props=new Map(Object.entries({MPC_RELAY_SECRET:env.MPC_RELAY_SECRET,OWNER_EMAIL:owner,
  APPS_SCRIPT_SECRET:randomUUID(),SITE_ORIGIN:'https://portfolio.invalid',ADMIN_PATH:'a'.repeat(22)}))
 env.RATE_LIMIT_KV={get:k=>kv.get(k),put:(k,v)=>kv.set(k,v)}
 const state={quota:5,locked:false,drop:false,redirect:false}
 const receive=runInNewContext(combined+'\n'+extension+'\ndoPost',{
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),getProperties:()=>Object.fromEntries(props),deleteProperty:k=>props.delete(k)})},
  ContentService:{MimeType:{},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  LockService:{getScriptLock:()=>({tryLock:()=>!state.locked,hasLock:()=>!state.locked,releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
  Utilities:{Charset:{},DigestAlgorithm:{},formatDate:()=> '2027010221',computeDigest:(_,v)=>[...createHash('sha256').update(v).digest()],
    computeHmacSha256Signature:(v,k)=>[...createHmac('sha256',k).update(v).digest()]},
  MailApp:{getRemainingDailyQuota:()=>state.quota,sendEmail:m=>mail.push(m)}
 })
 let result
 globalThis.fetch=async(url,opts={})=>{
   const u=new URL(url),q=u.searchParams
   if(u.hostname==='script.google.com'){
     assert.equal(opts.redirect,'manual')
     result=receive({postData:{contents:opts.body}})
     if(state.drop)throw Error('simulated lost acknowledgement')
     if(state.redirect)return new Response(null,{status:302,headers:{Location:state.redirect}})
     return Response.json(result)
   }
   if(u.hostname==='script.googleusercontent.com'){
     assert.equal(opts.method,'GET');assert.equal(opts.body,undefined)
     return Response.json(result)
   }
   if(u.hostname==='challenges.cloudflare.com')return Response.json({success:true,hostname:'mpcquestions.com',action:'login'})
   assert.equal(u.hostname,'fixture.invalid')
   if(u.pathname.endsWith('/token'))return Response.json({error_code:'invalid_credentials'},{status:400})
   assert.ok(u.pathname.endsWith('/admin_deliveries'))
   const id=q.get('event_key')?.slice(3)
   if(opts.method==='POST'){
     const row=JSON.parse(opts.body)
     if(!db.has(row.event_key))db.set(row.event_key,{...row,created_at:new Date().toISOString(),attempts:0,history:[],state:'queued'})
     return Response.json({})
   }
   if(opts.method==='PATCH'){
     const row=db.get(id)
     if(q.get('state')!=='eq.'+row.state||q.get('attempts')!=='eq.'+row.attempts)return Response.json([])
     Object.assign(row,JSON.parse(opts.body))
     return Response.json([row])
   }
   return Response.json([...db.values()].filter(r=>(!q.has('created_at')||r.created_at>=q.get('created_at').slice(4))&&(!id||id===r.event_key)&&['queued','retry','sending'].includes(r.state)))
 }
 t.after(()=>globalThis.fetch=original)
 const login=async()=>{
   const req=new Request('https://worker.invalid/api/access/login',{method:'POST',headers:{Origin:'https://mpcquestions.com','Content-Type':'application/json'},
    body:JSON.stringify({email:owner,password:'never-mail-this',challenge:'fixture'})})
   const res=await worker.fetch(req,env,{waitUntil:p=>jobs.push(p)})
   await Promise.all(jobs)
   return res.status
 }
 return {mail,props,db,receive,state,login}
}
test('existing Portfolio handler preserved, same owner, independent signing keys and delivery IDs',async t=>{
 const {mail,props,receive,state}=setup(t)
 const ts=Date.now(),nonce=randomBytes(32).toString('hex')
 const body=JSON.stringify({event:'admin.login',key:'same',data:{outcome:'Signed in'}})
 const sig=createHmac('sha256',props.get('APPS_SCRIPT_SECRET')).update(ts+'.'+nonce+'.'+body).digest('hex')
 assert.equal(receive({postData:{contents:JSON.stringify({ts,nonce,body,sig})}}).ok,true)
 state.redirect='https://script.googleusercontent.com/macros/echo?fixture'
 await send(env,{kind:'relay.check',event_key:'probe'})
 assert.equal(mail.length,1)
 await assert.rejects(send({...env,MPC_OWNER_EMAIL:'other@example.invalid'},{kind:'relay.check',event_key:'probe'}))
 const row={kind:'admin.login',event_key:'same',metrics:{}}
 await assert.rejects(send({...env,MPC_RELAY_SECRET:props.get('APPS_SCRIPT_SECRET')},row))
 await send(env,row)
 assert.deepEqual(mail.map(m=>m.to),[owner,owner])
 assert.match(mail[0].subject,/Portfolio/);assert.match(mail[1].subject,/MPC Questions/)
 state.redirect='https://other.invalid/'
 await assert.rejects(send(env,{kind:'relay.check',event_key:'probe'}),/Invalid relay redirect/)
})
test('Worker password failures trigger automatic owner mail at 1, 3 and 5 only',async t=>{
 const {mail,db,login}=setup(t)
 for(let i=1;i<=6;i++)assert.equal(await login(),i>=5?429:401)
 assert.equal(mail.length,3)
 assert.match(mail[0].subject,/Password sign-in failed/)
 assert.match(mail[1].subject,/Three failed/)
 assert.match(mail[2].subject,/15 minutes/)
 assert.doesNotMatch(JSON.stringify(mail),/never-mail-this|access_token/)
 assert.ok([...db.values()].every(r=>r.state==='sent'))
})
test('lost acknowledgement, competing retries and replay deliver once',async t=>{
 const {mail,db,login,state}=setup(t)
 state.drop=true
 await login()
 const [row]=db.values()
 assert.equal(row.state,'retry')
 state.drop=false
 await Promise.all([flush(env),flush(env)])
 assert.equal(mail.length,1);assert.equal(row.state,'sent');assert.equal(row.attempts,2)
})
test('quota and lock failures never report success, retry stops at five',async t=>{
 const {mail,db,login,state}=setup(t)
 state.locked=true
 await login()
 state.locked=false;state.quota=0
 for(let i=0;i<6;i++)await flush(env)
 const [row]=db.values()
 assert.equal(mail.length,0);assert.equal(row.state,'failed');assert.equal(row.attempts,5)
})

test('activation cutoff, exhausted lease and duplicate session protection',async t=>{
 const {db,mail}=setup(t)
 assert.equal(deliveryKey('admin.login.new_device','session'),deliveryKey('admin.login','session'))
 const row={event_key:'old',kind:'admin.login',state:'queued',attempts:0,created_at:'2020-01-01T00:00:00Z',history:[]}
 db.set(row.event_key,row)
 await flush({...env,MPC_MAIL_START_AT:'2027-01-01T00:00:00Z'})
 assert.equal(mail.length,0)
 await assert.rejects(flush({...env,MPC_MAIL_START_AT:'invalid'}))
 row.state='sending';row.attempts=5
 await flush(env)
 assert.equal(row.state,'failed');assert.equal(mail.length,0)
})
test('one unavailable monitoring source does not suppress the two other batches',async t=>{
 t.after(()=>globalThis.fetch=original)
 const batches=[]
 globalThis.fetch=async(url,opts)=>{
   if(url.includes('/contact_submissions'))return Response.json({}, {status:503})
   if(opts.method==='POST'){batches.push(JSON.parse(opts.body));return Response.json({})}
   return Response.json(Array.from({length:25},(_,i)=>({id:String(i),ocr_updated_at:'2027-01-01',extract_updated_at:'2027-01-01'})))
 }
 await operations(env,Date.now())
 assert.deepEqual(batches.map(b=>b.length),[25,25])
 assert.equal(new Set(batches.flat().map(r=>r.event_key)).size,50)
})
test('rejected redirect is never followed and unknown recipients cannot change the destination',async t=>{
 const {mail,state}=setup(t)
 state.redirect='https://script.googleusercontent.com.invalid/'
 await assert.rejects(send(env,{kind:'relay.check',event_key:'probe'}),/Invalid relay redirect/)
 state.redirect=false
 await send(env,{kind:'admin.login',event_key:'sample',metrics:{to:'other@example.invalid',html:'<script>bad</script>'}})
 assert.equal(mail[0].to,owner)
 assert.doesNotMatch(mail[0].htmlBody,/other@example|<script>/)
})
