// Exercise Vite -> Worker -> simulated Turnstile and Supabase. No remote transport.
import {createServer} from 'vite'
import {parseEnv} from 'node:util'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const transport=globalThis.fetch
const vars=parseEnv(readFileSync('cloudflare-worker/.dev.vars','utf8').trim())
const email=(vars.MPC_ADMIN_EMAILS||parseEnv(readFileSync('.env','utf8').trim()).ADMIN_EMAIL).split(',')[0].trim()
let mail=0,action='login',dummy=true
globalThis.fetch=async (url,opts)=>{
 const path=new URL(url).pathname
 if(path==='/turnstile/v0/siteverify')return Response.json(dummy?{success:true,hostname:'example.com','error-codes':[]}:{success:true,action,hostname:'127.0.0.1'})
 if(path==='/auth/v1/token')return Response.json({access_token:'fixture',refresh_token:'fixture'})
 if(path==='/auth/v1/recover'){mail++;return Response.json({})}
 throw Error('No external connections allowed')
}
const app=await createServer({server:{host:'127.0.0.1',port:0,open:false,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}})
try {
 app.httpServer.listen(0,'127.0.0.1');await once(app.httpServer,'listening')
 const origin='http://127.0.0.1:'+app.httpServer.address().port
 const send=(name,from=origin)=>transport(origin+'/api/access/'+name,{method:'POST',redirect:'error',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify({email,password:'fixture-only',challenge:dummy?'XXXX.DUMMY.TOKEN.XXXX':'fixture'})})
 assert.equal((await send('login','https://invalid.example')).status,403)
 const rejected=await send('login')
 assert.equal((await rejected.json()).code,'TURNSTILE_TEST_CONFIG')
 assert.equal(mail,0)
 dummy=false
 assert.equal((await send('forgot')).status,403)
 const login = await send('login')
 assert.equal(login.status,200)
 assert.equal((await login.json()).access_token,'fixture')
 action='forgot'
 assert.equal((await send('forgot')).status,202)
 assert.equal((await send('forgot')).status,202)
 assert.equal(mail,1)
 action='reset'
 assert.equal((await send('reset')).status,200)
 console.log('PASS same-origin Vite access routes, origin rejection, challenge binding and recovery cooldown')
}finally{await app.close();globalThis.fetch=transport}
