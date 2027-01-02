// Operator-only. No default endpoint, no database, no mail unless explicitly requested.
import {send} from '../cloudflare-worker/admin-updates.mjs'
const mode=process.argv[2]
const env=process.env
if(!['--check','--send-test'].includes(mode)||!env.MPC_RELAY_URL||
   !env.MPC_OWNER_EMAIL||!env.MPC_RELAY_SECRET||env.MPC_RELAY_SECRET.length<32){
 console.error('Set private MPC_RELAY_URL, MPC_OWNER_EMAIL and MPC_RELAY_SECRET. Use --check or --send-test with a stable test ID.')
 process.exitCode=1
}else{
 try{
  await send(env,{kind:'relay.check',event_key:'mpc-probe',metrics:{}})
  console.log('Recipient proof and quota confirmed. Probe sends no email.')
  if(mode==='--send-test'){
   const id=process.argv[3]
   if(!/^[a-z0-9_-]{8,60}$/i.test(id||''))throw Error()
   await send(env,{kind:'test.preview',event_key:'mpc-test:'+id,metrics:{},created_at:new Date().toISOString()})
   console.log('Test delivery acknowledged. Verify inbox. Reuse this ID if acknowledgement was uncertain.')
  }
 }catch{
  console.error('Relay check or delivery failed. Check recipient, script version, quota, signature and Google redirect. No secrets logged.')
  process.exitCode=1
 }
}
