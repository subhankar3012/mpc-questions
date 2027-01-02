import {digest,queue,flush,deliveryKey} from './admin-updates.mjs'

async function hit(kv,key,seconds) {
  const bucket=key+':'+Math.floor(Date.now()/(seconds*1000))
  const count=Number(await kv.get(bucket)||0)+1
  await kv.put(bucket,String(count),{expirationTtl:seconds+60})
  return count
}
export async function adminAccess(req,env,ctx,cors,ip,verify){
  const reply=(status,data={})=>Response.json(data,{status,headers:{...cors,'Cache-Control':'no-store','Vary':'Origin'}})
  const origin=req.headers.get('Origin')
  if(!origin||origin!==cors['Access-Control-Allow-Origin']||req.method!=='POST'||
    !req.headers.get('content-type')?.startsWith('application/json'))return reply(403)
  const action=new URL(req.url).pathname.split('/').pop()
  if(!['login','forgot','confirmed','password-changed','sessions-revoked','logout','reset','mfa-failed'].includes(action)) return reply(404)
  let step='init'
  try {
    step='len'
    if(Number(req.headers.get('content-length'))>8192)return reply(413)
    step='json'
    const body=await req.json()
    const kv=env.RATE_LIMIT_KV
    const site=env.SUPABASE_URL.replace(/\/$/,'')
    const record=async(kind,key)=>{
      // Vite does not receive a service role credential or write to the delivery table.
      if(env.ENVIRONMENT==='local' && env.LOCAL_ADMIN_ORIGIN && !env.SUPABASE_SERVICE_ROLE_KEY) return
      try { await queue(env,kind,key) }
      catch { console.error('Admin delivery storage unavailable'); return }
      if(env.MPC_MAIL_ENABLED==='true'){
        try { await flush(env,deliveryKey(kind,key)) }
        catch { console.error('Immediate delivery deferred to scheduled retry') }
      }
    }
    const notice=(kind,key)=>ctx.waitUntil(record(kind,key))
    if(['confirmed','password-changed','sessions-revoked','logout'].includes(action)){
      const auth=await verify(req,env)
      if(!auth.ok)return reply(403)
      const {session_id}=JSON.parse(atob(auth.token.split('.')[1].replaceAll('-','+').replaceAll('_','/')))
      if(!session_id)return reply(403)
      const key=await digest(session_id)
      if(action==='confirmed'){
        let known=true
        try {
          if(typeof body.device==='string' && /^[a-f0-9-]{36}$/.test(body.device)){
            const device=await digest(auth.userId+':'+body.device)
            if(!await kv.get('device:'+device)){
              known=false
              notice('admin.login.new_device',key)
              await kv.put('device:'+device,'1',{expirationTtl:7776000})
            }
          }
        } catch { console.error('Device history unavailable') }
        if(known)notice('admin.login',key)
      }else notice(action==='logout'?'admin.logout':action==='sessions-revoked'?'admin.sessions.revoked':'admin.password.changed',key)
      return reply(200,{ok:true})
    }
    if(action==='mfa-failed'){
      // This endpoint can record an alert only, never grant access.
      const Authorization=req.headers.get('Authorization')||''
      if(!Authorization.startsWith('Bearer ')||await hit(kv,'mfa:'+await digest(ip),60)>5)return reply(429)
      const headers={Authorization,apikey:env.SUPABASE_ANON_KEY}
      const user=await fetch(site+'/auth/v1/user',{headers,redirect:'manual'})
      if(!user.ok)return reply(403)
      const {id}=await user.json()
      const role=await fetch(site+'/rest/v1/rpc/is_admin',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({lookup_uid:id}),redirect:'manual'})
      if(!role.ok||await role.json()!==true)return reply(403)
      notice('admin.mfa.failed',await digest(id+':'+Math.floor(Date.now()/300000)))
      return reply(202)
    }
    const email=String(body.email||'').trim().toLowerCase()
    const forgot=action==='forgot'
    if(!email.includes('@')||email.length>254||typeof body.challenge!=='string'||!body.challenge||
       (action==='login'&&(typeof body.password!=='string'||body.password.length>1024)))return reply(400)
    if(!kv||!env.TURNSTILE_SECRET_KEY||!env.SUPABASE_ANON_KEY||!env.MPC_ADMIN_EMAILS)return reply(503)
    const address=await digest(ip)
    if(await hit(kv,'access:'+address,60)>10||await hit(kv,action+':'+address,900)>(forgot?5:30))return reply(429)
    const owner=env.MPC_ADMIN_EMAILS.split(',').some(v=>v.trim().toLowerCase()===email)
    const blocked=async code=>{
      if(owner && action==='login')notice('admin.login.challenge_failed',await digest(email+':'+Math.floor(Date.now()/900000)))
      return reply(403,{code})
    }
    step='turnstile'
    const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body:new URLSearchParams({secret:String(env.TURNSTILE_SECRET_KEY||'').trim(),response:body.challenge,remoteip:ip}),
      signal:AbortSignal.timeout(7000)})
    const challenge=await check.json()
    if(!check.ok||challenge.success!==true)return blocked('TURNSTILE_FAILED')
    // Cloudflare's testing response has no action and always uses example.com.
    // Never accept it against a hosted Auth backend or a deployed Worker.
    const testResponse=challenge.hostname==='example.com' && challenge.action==null
    if(testResponse){
      const loopback=['localhost','127.0.0.1','[::1]']
      if(env.ENVIRONMENT!=='local'||env.LOCAL_ADMIN_ORIGIN!==origin||
         !loopback.includes(new URL(site).hostname)||!loopback.includes(new URL(origin).hostname)||
         env.TURNSTILE_SECRET_KEY!=='1x0000000000000000000000000000000AA'||
         body.challenge!=='XXXX.DUMMY.TOKEN.XXXX')
        return blocked('TURNSTILE_TEST_CONFIG')
    }else{
      if(challenge.hostname!==new URL(origin).hostname)return blocked('TURNSTILE_HOST')
      if(challenge.action!==action)return blocked('TURNSTILE_ACTION')
    }
    if(action==='reset')return reply(200,{ok:true})
    const headers={apikey:env.SUPABASE_ANON_KEY,'Content-Type':'application/json'}
    const key=await digest(email)
    if(forgot){
      if(owner&&!await kv.get('cooldown:'+key)&&await hit(kv,'recovery:'+key,3600)<=3){
        await kv.put('cooldown:'+key,'1',{expirationTtl:60})
        ctx.waitUntil((async()=>{
          const res=await fetch(site+'/auth/v1/recover?redirect_to='+encodeURIComponent(origin+'/admin/reset-password'),
            {method:'POST',headers,body:JSON.stringify({email}),redirect:'manual',signal:AbortSignal.timeout(8000)})
          await record(res.ok?'admin.password.reset_requested':'admin.recovery.failed',crypto.randomUUID())
        })().catch(()=>record('admin.recovery.failed',crypto.randomUUID())))
      }
      return reply(202,{ok:true})
    }
    step='lock_check'
    const lock='lock:'+address+':'+key
    if(await kv.get(lock))return reply(429)
    if(!owner)return reply(401)
    step='supabase_auth'
    const res=await fetch(site+'/auth/v1/token?grant_type=password',{method:'POST',headers,redirect:'manual',
      body:JSON.stringify({email,password:body.password}),signal:AbortSignal.timeout(10000)})
    if(!res.ok){
      if(res.status===429)return reply(429)
      if(res.status!==400&&res.status!==401){
        console.error('adminAccess_auth_status',res.status)
        return reply(503,{code:'AUTH_HTTP_'+res.status})
      }
      const reason=await res.json().catch(()=>null)
      if(reason?.error_code && reason.error_code!=='invalid_credentials'){
        console.error('adminAccess_auth_code',String(reason.error_code))
        return reply(503,{code:'AUTH_'+String(reason.error_code).toUpperCase().replace(/[^A-Z0-9_]/g,'').slice(0,32)})
      }
      step='fail_counter'
      const failures=await hit(kv,'bad:'+lock,900)
      const bucket=await digest(lock+':'+Math.floor(Date.now()/900000))
      if(failures===1)notice('admin.login.failed',bucket)
      if(failures===3)notice('admin.login.failed_burst',bucket)
      if(failures>=5){
        await kv.put(lock,'1',{expirationTtl:900})
        notice('admin.account.locked',bucket)
        return reply(429)
      }
      return reply(401)
    }
    step='parse_tokens'
    const {access_token,refresh_token}=await res.json()
    if(!access_token||!refresh_token){
      console.error('adminAccess_no_tokens')
      return reply(503,{code:'AUTH_NO_TOKENS'})
    }
    return reply(200,{access_token,refresh_token})
  }catch(err){
    const safeErr=String(err?.name||'Error').replace(/[^A-Za-z0-9_]/g,'').slice(0,24)
    const safeMsg=String(err?.message||'').replace(/https?:\/\/\S+/g,'[url]').replace(/[^A-Za-z0-9_ :.-]/g,'').slice(0,80)
    console.error('adminAccess_exc',step,safeErr,safeMsg)
    return reply(503,{code:'ACCESS_EXC'})
  }
}
