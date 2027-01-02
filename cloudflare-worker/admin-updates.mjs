// Worker only. Store fixed event names and numeric counters, never login submissions.
const iso = t => new Date(t).toISOString()
const hex = bytes => Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('')
export async function digest(text) {
  return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))
}
async function db(env,path,options={}) {
  const key=String(env.SUPABASE_SERVICE_ROLE_KEY||'').trim()
  if(!key) throw Error('Missing storage configuration')
  const response=await fetch(String(env.SUPABASE_URL||'').trim().replace(/\/$/,'')+'/rest/v1/'+path,{
    ...options,redirect:'manual',signal:AbortSignal.timeout(8000),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',...options.headers}
  })
  if(!response.ok) throw Error('Storage unavailable: HTTP '+response.status)
  return response
}
export function deliveryKey(kind,key){
  // Replaying the same confirmed session must not turn a new-device alert into a second login.
  return (kind==='admin.login.new_device'?'admin.login':kind)+':'+key
}
export async function queue(env,kind,key,metrics={}) {
  await db(env,'admin_deliveries?on_conflict=event_key',{method:'POST',
    headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},
    body:JSON.stringify({event_key:deliveryKey(kind,key),kind,metrics})})
}
export function dayWindow(now) {
  // 21:00 India time = 15:30 UTC. Half-open windows support delayed runs.
  const day=86400000, offset=55800000
  const end=Math.floor((now-offset)/day)*day+offset
  return {start:iso(end-day),end:iso(end),key:iso(end).slice(0,10)}
}
const counters={
  uploads:['question_papers','created_at'],approved:['question_papers','approved_at'],
  ocrDone:['question_papers','ocr_updated_at','ocr_job_status=eq.done'],
  ocrFailed:['question_papers','ocr_updated_at','ocr_job_status=eq.failed'],
  published:['paper_analysis','updated_at','status=eq.published'],
  issues:['question_paper_reports','created_at'],messages:['contact_submissions','created_at'],
  logins:['admin_deliveries','created_at','kind=in.(admin.login,admin.login.new_device)'],
  blockedChecks:['admin_deliveries','created_at','kind=eq.admin.login.challenge_failed'],
  locks:['admin_deliveries','created_at','kind=eq.admin.account.locked'],
  failedBursts:['admin_deliveries','created_at','kind=eq.admin.login.failed_burst'],
  recoveries:['admin_deliveries','created_at','kind=eq.admin.password.reset_requested'],
  deployments:['publishing_events','recorded_at','event_type=eq.deployed']
}
export async function report(env,now=Date.now()) {
  const {start,end,key}=dayWindow(now)
  const existing=await db(env,'admin_deliveries?select=event_key&event_key=eq.daily.digest:'+key)
  if((await existing.json()).length)return
  const metrics={}
  for(const [name,[table,column,filter]] of Object.entries(counters)){
    const q=new URLSearchParams({select:column})
    q.append(column,'gte.'+start)
    q.append(column,'lt.'+end)
    try {
      const res=await db(env,table+'?'+q+(filter?'&'+filter:''),{method:'HEAD',headers:{Prefer:'count=exact'}})
      const value=res.headers.get('content-range')?.split('/')[1]
      metrics[name]=value && /^\d+$/.test(value)?Number(value):null
    }catch{metrics[name]=null}
  }
  if(Object.values(metrics).every(v=>v===null))throw Error('No report sources')
  await queue(env,'daily.digest',key,{start,end,...metrics})
}
// Same signed envelope as Portfolio's server/events.mjs, with a dedicated MPC relay.
export async function send(env,row){
  const url=new URL(env.MPC_RELAY_URL)
  if(url.username||url.password||url.search||url.hash||url.origin!=='https://script.google.com'||!/^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname)||!env.MPC_RELAY_SECRET)throw Error('Invalid relay')
  const ts=Date.now(), nonce=hex(crypto.getRandomValues(new Uint8Array(32)))
  const body=JSON.stringify({app:"mpc",event:row.kind,key:row.event_key,severity:row.kind==='daily.digest'?'info':'security',data:row.metrics,occurredAt:row.created_at})
  const bytes=s=>new TextEncoder().encode(s)
  const secret=String(env.MPC_RELAY_SECRET||'').trim()
  const k=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const sig=hex(await crypto.subtle.sign('HMAC',k,bytes(ts+'.'+nonce+'.'+body)))
  const signal=AbortSignal.timeout(12000)
  let res=await fetch(url,{method:'POST',redirect:'manual',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({ts,nonce,body,sig})})
  if(res.status===302||res.status===303){
    const target=new URL(res.headers.get('location'))
    if(target.origin!=='https://script.googleusercontent.com'||target.username||target.password)throw Error('Invalid relay redirect')
    res=await fetch(target,{method:'GET',redirect:'manual',signal})
  }
  if(!res.ok)throw Error('Relay unavailable')
  const result=await res.json()
  if(result.ok!==true||result.digest)throw Error('Delivery not confirmed')
  if(row.kind==='relay.check'){
    if(!env.MPC_OWNER_EMAIL||!result.available||typeof result.proof!=='string'||!/^[a-f0-9]{64}$/.test(result.proof))throw Error('Relay configuration or quota unavailable')
    const verifyKey=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
    const proof=Uint8Array.from(result.proof.match(/../g),v=>parseInt(v,16))
    if(!await crypto.subtle.verify('HMAC',verifyKey,proof,bytes(nonce+'.mpc.'+String(env.MPC_OWNER_EMAIL||'').trim())))throw Error('Wrong relay recipient')
  }
}
export async function flush(env,eventKey) {
  let filter=eventKey ? '&event_key=eq.'+encodeURIComponent(eventKey) : ''
  if(env.MPC_MAIL_START_AT){
    const cutoff=Date.parse(env.MPC_MAIL_START_AT)
    if(!Number.isFinite(cutoff))throw Error('Invalid mail activation cutoff')
    filter+='&created_at=gte.'+iso(cutoff)
  }
  const due=await db(env,'admin_deliveries?state=in.(queued,retry,sending)&retry_at=lte.'+iso(Date.now())+filter+'&order=retry_at.asc&limit=4')
  for(const row of await due.json()){
    const path='admin_deliveries?event_key=eq.'+encodeURIComponent(row.event_key)
    if(row.attempts>=5){
      await db(env,path+'&state=eq.'+row.state+'&attempts=eq.'+row.attempts,{method:'PATCH',body:JSON.stringify({
        state:'failed',history:[...row.history,{at:iso(Date.now()),state:'unconfirmed'}]
      })})
      continue
    }
    const attempts=row.attempts+1
    const claim=await db(env,path+'&state=eq.'+row.state+'&attempts=eq.'+row.attempts,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({attempts,state:'sending',retry_at:iso(Date.now()+120000)})})
    if(!(await claim.json()).length)continue
    let state='sent'
    try{await send(env,row)}catch{state=attempts>=5?'failed':'retry'}
    const now=Date.now()
    await db(env,path+'&state=eq.sending&attempts=eq.'+attempts,{method:'PATCH',body:JSON.stringify({
      state,sent_at:state==='sent'?iso(now):null,retry_at:iso(now+60000*2**attempts),
      history:[...row.history,{at:iso(now),state}]
    })})
  }
}
export async function operations(env,now){
  // Use overlapping windows and a deterministic key so a late tick can catch up.
  const sources=[
    ['contact_submissions','created_at','reason=eq.takedown','operations.takedown'],
    ['question_papers','ocr_updated_at','status=eq.approved&ocr_job_status=eq.failed','operations.failed'],
    ['syllabi','extract_updated_at','extract_status=eq.failed','operations.failed']
  ]
  for(const [table,field,filter,kind] of sources){
    try {
      const res=await db(env,table+'?select=id,'+field+'&'+filter+'&'+field+'=gte.'+iso(now-3600000)+'&order='+field+'.desc&limit=25')
      const batch=await Promise.all((await res.json()).map(async row=>({
        event_key:deliveryKey(kind,await digest(table+':'+row.id+':'+row[field])),
        kind,metrics:{source:table,at:row[field]}
      })))
      if(batch.length)await db(env,'admin_deliveries?on_conflict=event_key',{method:'POST',
        headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(batch)})
    } catch {console.error('Operational source unavailable',table)}
  }
}
export async function tick(env,now=Date.now()) {
  if(env.MPC_OPERATIONS_ENABLED==='true')await operations(env,now).catch(()=>console.error('Operational event scan failed'))
  if(env.MPC_DAILY_ENABLED==='true')await report(env,now).catch(()=>console.error('Daily report unavailable'))
  if(env.MPC_MAIL_ENABLED==='true')await flush(env)
}
