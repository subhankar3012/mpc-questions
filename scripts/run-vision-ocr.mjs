import {createClient} from '@supabase/supabase-js'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {missing} from './list-unextracted.mjs'
import {esc} from '../cloudflare-worker/paper-page.mjs'
import {setTimeout as wait} from 'node:timers/promises'
const env=process.env,apply=process.argv.includes('--apply')&&!process.argv.includes('--dry-run')
const token=env.MPC_ADMIN_JWT,limit=Number(env.OCR_BATCH||2)
if(!Number.isInteger(limit)||limit<1||limit>5)throw Error('OCR_BATCH must be 1 to 5')
const db=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY,{auth:{persistSession:false},global:{headers:token?{Authorization:'Bearer '+token}:{}}})
const pending=await missing(db)
console.log('Eligible',pending.length)
if(!apply)process.exit(0)
const root=env.VITE_R2_WORKER_URL?.replace(/\/+$/,'')
if(!token||!root?.startsWith('https://'))throw Error('Configure MPC_ADMIN_JWT and HTTPS worker URL')
const {data:auth}=await db.auth.getUser(token)
if(!auth.user)throw Error('Admin login required')
const dir='backups/ocr.local'
fs.mkdirSync(dir,{recursive:true})
const failures=dir+'/failures.jsonl'
const failed=new Set(fs.existsSync(failures)?fs.readFileSync(failures,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line).id):[])
const queue=pending.sort((a,b)=>Number(failed.has(a.id))-Number(failed.has(b.id))).slice(0,limit)
const backup=process.argv.find(x=>x.startsWith('--snapshot='))?.slice(11)
if(!backup)throw Error('Supply a fresh --snapshot=backups/...local')
for(const name of ['question_papers','paper_images','paper_questions']){
 const data=JSON.parse(fs.readFileSync(backup+'/'+name+'.json'))
 if(!Array.isArray(data))throw Error('Invalid snapshot')
 if(name==='question_papers'&&queue.some(p=>!data.some(r=>r.id===p.id&&r.updated_at===p.updated_at&&!r.ocr_text&&!r.extracted_questions_html&&r.ocr_status!=='admin_verified')))throw Error('Refresh snapshot')
 if(name==='paper_images'&&queue.some(p=>p.paper_images.some(i=>!data.some(r=>r.question_paper_id===p.id&&r.storage_key===i.storage_key))))throw Error('Scan mismatch')
}
const daily=Number(env.OCR_DAILY_PAGES||10)
if(!Number.isInteger(daily)||daily<1)throw Error("Invalid daily OCR budget")
let calls=0,saved=0
async function page(i){
 const file=dir+'/'+createHash('sha256').update(i.storage_key).digest('hex')+'.json'
 if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file))
 for(let n=0;n<3;n++){
 if(calls>=10)throw Error('quota')
 if(calls++)await wait(22000*2**n)
 const ledger=dir+'/'+new Date().toISOString().slice(0,10)+'.requests'
 if(fs.existsSync(ledger)&&fs.statSync(ledger).size>=daily)throw Error('quota')
 fs.appendFileSync(ledger,'1')
 const r=await fetch(root+'/api/ocr',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({storageKey:i.storage_key}),signal:AbortSignal.timeout(90000)})
 if(r.status===429)throw Error('quota')
 if(r.status>=500)continue
 if(!r.ok)throw Error('http-'+r.status)
 const {result}=await r.json(),s=result?.plainText?.trim(),h=result?.html?.trim()
 if(!s||s.length<60||!h||!/<\/(div|p|section|article|li|ol|ul)>$/i.test(h)||/(?:\.\.\.|…|\[truncated\]|continued on|\b(?:OR|and|the|of))\s*$/i.test(s)||/<script|refus|sorry, i cannot/i.test(s)||s.length<h.replace(/<[^>]+>/g,'').length*0.6)throw Error('incomplete')
 fs.writeFileSync(file,JSON.stringify(s),{flag:'wx'})
 return s
 }
 throw Error('retry-limit')
}
for(const p of queue){
 try{
 const pages=[]
 for(const i of p.paper_images.sort((a,b)=>a.page_number-b.page_number)){
 if(i.page_number!==pages.length+1)throw Error('page-gap')
 pages.push(await page(i))
 }
 const s=pages.join('\n\n')
 if(s.length<180||new Set(pages).size!==pages.length||/p\.?\s*t\.?\s*o\.?\s*$/i.test(s))throw Error('incomplete')
 const {data,error}=await db.from('question_papers').update({ocr_text:s,extracted_questions_html:pages.map(x=>'<p>'+esc(x).replaceAll('\n','<br>')+'</p>').join(''),ocr_status:'auto_extracted'}).eq('id',p.id).eq('updated_at',p.updated_at).eq('status','approved').neq('ocr_status','admin_verified').or('extracted_questions_html.is.null,extracted_questions_html.eq.""').or('ocr_text.is.null,ocr_text.eq.""').select('id').single()
 if(error||!data)throw Error('guard-or-permission')
 saved++
 }catch(e){
 const code=/^(http-\d+|incomplete|page-gap|quota|retry-limit|guard-or-permission)$/.test(e.message)?e.message:'request-failed'
 fs.appendFileSync(failures,JSON.stringify({id:p.id,code,at:new Date()})+'\n')
 process.exitCode=1
 if(['quota','http-401','http-403','guard-or-permission'].includes(code))break
 }
}
console.log('Saved',saved)
if(saved){
 const r=await fetch(root+'/api/webhooks/paper-approved',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{"rebuild":true}'})
 if(!r.ok)throw Error('Saved, rebuild needs retry')
}
