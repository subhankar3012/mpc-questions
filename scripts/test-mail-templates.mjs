import fs from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const {events,renderMail}=runInNewContext(fs.readFileSync('cloudflare-worker/mpc-mail-relay.gs','utf8')+'\n;({events,renderMail})',{
 PropertiesService:{getScriptProperties:()=>({})},
 Utilities:{formatDate:d=>d.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
})
const dir='docs/mail-previews'
fs.mkdirSync(dir,{recursive:true})
const now=Date.now()
for(const event of events){
 const data={uploads:12,approved:9,ocrDone:8,ocrFailed:2,messages:4,logins:3,issues:0,failedBursts:1,published:2,recoveries:0,deployments:null,start:'2027-01-01T15:30:00Z',end:'2027-01-02T15:30:00Z'}
 const msg=renderMail({event,data},now)
 assert.ok(msg.subject&&msg.body.includes('What to do next')&&msg.htmlBody.includes('What to do next'))
 assert.doesNotMatch(msg.htmlBody,/undefined|NaN|<script/i)
 const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+msg.subject+'</title>'+msg.htmlBody
 fs.writeFileSync(dir+'/'+event+'.html',html)
}
console.log(events.length,'templates passed')
