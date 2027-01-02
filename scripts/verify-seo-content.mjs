import fs from 'node:fs'
import worker from '../cloudflare-worker/worker.js'
import {createClient} from '@supabase/supabase-js'
const snapshot=process.env.MPC_TEST_SNAPSHOT,origin='https://mpcquestions.com'
const read=f=>fs.readFileSync('dist/'+f,'utf8')
const slugs=s=>[...s.matchAll(/<loc>https:\/\/mpcquestions\.com\/questions\/([^<]+)<\/loc>/g)].map(m=>m[1])
const article=s=>s.match(/<article\b[^>]*>[\s\S]*?<\/article>/)?.[0]
const issues=[],texts=new Map(),broken=new Set(),live=globalThis.fetch
let papers,env
if(snapshot){
 const table=t=>JSON.parse(fs.readFileSync(snapshot+'/'+t+'.json','utf8'))
 papers=table('question_papers').filter(p=>p.status==='approved')
 const tables={question_papers:papers,paper_images:table('paper_images'),paper_analysis:[],departments:table('departments'),public_syllabi:table('public_syllabi')}
 env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_ANON_KEY:'fixture',R2_PUBLIC_BASE:process.env.VITE_R2_PUBLIC_BASE}
 globalThis.fetch=async input=>{
  const u=new URL(input)
  if(u.hostname!=='fixture.invalid')throw Error('Unexpected request')
  let data=tables[u.pathname.split('/').pop()]
  for(const [k,v] of u.searchParams)if(v.startsWith('eq.'))data=data.filter(p=>String(p[k])===v.slice(3))
  return Response.json(data)
 }
}else{
 const db=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_ANON_KEY)
 papers=[]
 for(let i=0;;i+=250){
  const {data,error}=await db.from('question_papers').select('slug').eq('status','approved').order('id').range(i,i+249)
  if(error)throw Error(error.code)
  papers.push(...data)
  if(data.length<250)break
 }
}
const files=fs.readdirSync('dist',{recursive:true}).map(f=>f.replaceAll('\\','/'))
const mapped=files.filter(f=>/^sitemap-questions-\d+.xml$/.test(f)).flatMap(f=>slugs(read(f))).sort()
const expected=papers.map(p=>p.slug).sort()
if(JSON.stringify(mapped)!==JSON.stringify(expected))issues.push('Local sitemap mismatch')
if(!snapshot){
 const index=await (await live(origin+'/sitemap-index.xml')).text(),urls=[]
 for(const [,path] of index.matchAll(/<loc>https:\/\/mpcquestions\.com(\/sitemap-questions-\d+\.xml)<\/loc>/g))urls.push(...slugs(await (await live(origin+path)).text()))
 if(JSON.stringify(urls.sort())!==JSON.stringify(expected))issues.push('Public sitemap mismatch')
}
let thin=0,parity=0,withText=0
for(const slug of expected){
 const path='/questions/'+slug,s=read(path.slice(1)+'.html'),a=article(s)
 if(!a||/noindex|Scanned question paper pages attached below|adsbygoogle\.js/.test(s))issues.push(path+' invalid metadata or fallback')
 const text=a?.match(/<div data-paper-text[^>]*>([\s\S]*?)<\/div><!--end-paper-text-->/)?.[1]?.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
 if(text)withText++
 if(snapshot && !text && (papers.find(p=>p.slug===slug)?.extracted_questions_html||'').trim())
   issues.push(path+' missing source transcription')
 if(!/data-thin="(?:true|false)"/.test(a||''))issues.push(path+' missing thin state')
 const flagged=a?.includes('data-thin="true"')
 if(flagged)thin++
 if(!flagged){
   if(!text||text.length<800||texts.has(text)||!a.includes('Study notes'))issues.push(path+' insufficient content')
   texts.set(text,path)
 }
 const req=new Request(origin+path,{headers:{'user-agent':'Googlebot/2.1 (+http://www.google.com/bot.html)'}})
 const res=snapshot?await worker.fetch(req,env,{}):await live(req)
 const body=await res.text()
 if(res.status===200&&res.headers.get('x-edge-renderer')==='bot-html'&&a&&body===s)parity++
 else issues.push(path+' Worker mismatch '+res.status)
}
globalThis.fetch=live
const urls=new Set()
for(const f of files.filter(f=>f.endsWith('.html'))){
 if(/adsbygoogle\.js/.test(read(f)))issues.push(f+' loads ads before eligibility')
 if(f.startsWith('questions/')&&!expected.includes(f.slice(10,-5)))issues.push('Extra paper: '+f)
 for(const [,href] of read(f).matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["']/gi)){
  const url=new URL(href,origin+'/'+f.replace(/\.html$/,''))
  if(url.origin!==origin)continue
  const dest=url.pathname.slice(1).replace(/\/$/,'')||'index'
  urls.add(dest)
  if(!files.includes(dest+'.html')&&!files.includes(dest)&&!['upload','syllabus/upload','donate'].includes(dest))broken.add(dest)
 }
}
console.log({mode:snapshot?'local Worker and captured data':'live',approved:expected.length,mapped:mapped.length,thin,withText,parity,internal:urls.size,missing:[...broken].slice(0,12),issues:issues.length,examples:issues.slice(0,3)})
if(issues.length||broken.size||!expected.length)process.exitCode=1
