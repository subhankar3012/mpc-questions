// Local Chrome only. All HTTP requests are fulfilled from fixtures or blocked.
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {readFileSync, readdirSync, statSync, mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=createRequire(resolve('scratch/s03-lab/package.json'))('playwright-core')
const out=process.argv.includes('--verify-only') ? 'scratch/admin-check-'+Date.now() : 'docs/admin-batch-3'
mkdirSync(out,{recursive:true})
const read=p=>readFileSync(p,'utf8')
const css=readdirSync('dist/assets').filter(x=>/^index-.*css$/.test(x))
  .sort((a,b)=>statSync('dist/assets/'+b).mtimeMs-statSync('dist/assets/'+a).mtimeMs)[0]
const routes=read('src/App.tsx').split('function AdminRouteTree()')[1].split('export default function App')[0]
const fixture=`
import {createClient} from '@supabase/supabase-js'
export const sanitizeSlugOrCode=s=>s
const db=createClient('http://localhost','fixture',{auth:{persistSession:false,autoRefreshToken:false}})
const session={access_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'fixture',email:'admin@example.invalid'}}
export const supabase={channel:()=>({on:(event,config,callback)=>({subscribe:state=>{
   if(event!=='postgres_changes'||config.table!=='admin_deliveries')throw Error('Unexpected subscription')
   window.deliveryChanged=callback
   window.connectionChanged=state
   state('SUBSCRIBED')
   return {}
 }})}),removeChannel:()=>{window.deliveryChanged=null},from:db.from.bind(db),rpc:async()=>({data:true}),auth:{
 getSession:async()=>({data:{session}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
 mfa:{listFactors:async()=>({data:{all:[{id:'fixture',factor_type:'totp',status:'verified'}]}}),getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal2',currentAuthenticationMethods:[{method:'totp'}],nextLevel:'aal2'}})}
}}
`
const result=await build({
 stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client'
 import {BrowserRouter,Routes,Route,Navigate} from 'react-router-dom'
 import {ADMIN_BASE_PATH} from './src/config/routes'
 import PendingUploads from "./src/pages/admin/PendingUploads"
 import Dashboard from "./src/pages/admin/Dashboard"
 import {Navbar} from "./src/components/Navbar"
 import AdminLayout from './src/pages/admin/AdminLayout'
 import ManagePapers from './src/pages/admin/ManagePapers'
 import AdminSettingsHub from './src/pages/admin/AdminSettingsHub'
 import AdminContentHub from './src/pages/admin/AdminContentHub'
 import {Button,Badge,Card,ToastProvider,useToast} from "./src/components/admin/AdminUI"
 function Kit(){
   const toast=useToast()
   return <div className="admin-ui min-h-screen p-6">
    <Card className="p-6 space-y-6">
      <h1>Admin controls</h1>
      <div className="flex flex-wrap gap-3">{['primary','secondary','quiet','danger'].map((variant,i)=>
        <Button key={variant} variant={variant} onClick={()=>toast('Test notification')}>{['Save changes','Preview','Cancel','Delete'][i]}</Button>)}</div>
      <div className="flex flex-wrap gap-3">{['done','pending','failed','running','unknown'].map(status=><Badge key={status} status={status}/>)}</div>
    </Card>
   </div>
 }
 import OcrMonitorPage from "./src/pages/admin/OcrMonitorPage"
 const empty=()=>null, AdminPaperQuestionsEditor=empty,ManageDepartments=empty,SyllabusMonitorPage=empty
 function AdminRouteTree()${routes}
 createRoot(document.body).render(location.pathname==="/lab/kit"?<ToastProvider><Kit/></ToastProvider>:<BrowserRouter>{location.pathname==="/lab/student"?<Navbar/>:<Routes><Route path="lab">{AdminRouteTree()}</Route></Routes>}</BrowserRouter>)`},
 jsx:'automatic',bundle:true,write:false,alias:{'@':resolve('src')},loader:{'.svg':'dataurl','.css':'empty','.png':'dataurl','.webp':'dataurl'},
 define:{'import.meta':'{ "env": { "VITE_ADMIN_PATH": "lab" } }','process.env.NODE_ENV':'"production"'},
 plugins:[{name:'fixture',setup(api){
   api.onResolve({filter:/^@\/lib\/supabase$/},()=>({path:'auth',namespace:'test'}))
   api.onLoad({filter:/.*/,namespace:'test'},()=>({contents:fixture,resolveDir:process.cwd()}))
 }}]
})
const id=i=>'10000000-0000-4000-8000-'+String(i).padStart(12,'0')
const departments=['Mathematics','Physics','Economics'].map((name,i)=>({id:id(i+1),name,short_name:['BSc Maths','BSc Physics','BA Econ'][i],slug:name.toLowerCase(),program_level:'UG',is_active:true}))
const rows=Array.from({length:422},(_,i)=>{
 const d=departments[i%3],subject=['Linear algebra','Quantum mechanics','Public finance','Real analysis','Electronics','Economic history'][i%6]
 return {id:id(i+1),slug:'paper-'+i,title:subject+' · Semester '+(1+i%6),semester:1+i%6,exam_year:2026,exam_type:'Semester',status:'approved',
 subject_name:subject,paper_code:i===140?'OD-141':'C-'+(i+1),departments:d,department_id:d.id,uploaded_by_name:'Test contributor',ocr_text:i===140?'ଓଡ଼ିଆ':'',paper_images:[{storage_key:'scan.webp',page_number:1}]}
})
const browser=await chromium.launch({channel:'chrome'})
try {
 const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.setDefaultTimeout(12000)
 let alertState='queued'
 let outage=false,clear=false,last,prefer,fail=false,pending=7,delivery='empty'
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,q=u.searchParams
  if(u.origin!=='http://localhost')return route.abort()
  if(req.method()==='HEAD'&&p.endsWith('/question_papers')&&q.get('status')==='eq.pending'){
    return pending===null?route.fulfill({status:400}):route.fulfill({headers:{'content-range':'*/'+pending}})
  }
  if(req.method()!=='GET')return route.abort()
  if(p.startsWith('/lab'))return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/'+css+'"><body><script src="/fixture.js"></script></body>'})
  if(p==='/fixture.js')return route.fulfill({contentType:'text/javascript',body:result.outputFiles[0].text})
  if(/^\/assets\/[\w.-]+$/.test(p))return route.fulfill({path:'dist'+p})
  const table=p.split('/').pop()
  if(table==='admin_deliveries'){
    const daily=q.get('kind')==='eq.daily.digest'
    return route.fulfill({json:[{kind:daily?'daily.digest':'admin.login',created_at:'2027-01-02T15:30:00Z',state:daily?'sent':alertState,metrics:{end:'2027-01-02T15:30:00Z',uploads:3},history:[],attempts:1}]})
  }
  const date=n=>'2027-01-0'+n+'T06:00:00Z'
  if(table==='publishing_events'){
    const done=q.get('event_type')==='eq.deployed'
    const field=done?'completed_at':'recorded_at'
    assert.equal(q.get('event_type'),done?'eq.deployed':'eq.attempted')
    assert.equal(q.get('select'),field)
    assert.equal(q.get('order'),field+'.desc')
    if(done)assert.equal(q.get('deployment_id'),'not.is.null')
    if(done&&delivery==='offline')return route.fulfill({status:400,json:{message:'Offline'}})
    const found=delivery!=='empty'&&(!done||delivery==='complete')
    return route.fulfill({json:found?[{[field]:date(done?4:3)}]:[]})
  }
  if(table==='admin_audit_logs')return route.fulfill({json:['AUTH_LOGIN_SUCCESS','AUTH_LOGIN_SUCCESS','PAPER_DELETE','AUTH_LOGIN_FAILED'].map((action,i)=>({id:id(i+1),action,admin_email:'admin@example.invalid',created_at:date(2)}))})
  if(['ocr_updated_at','extract_updated_at'].includes(q.get('select'))||q.has('ocr_attempts')||q.has('extract_attempts')||table==='paper_analysis'){
    const field=q.get('select').split(',').find(x=>x.endsWith('updated_at'))
    return route.fulfill({json:[{[field]:date(2)}]})
  }
  if(['contact_submissions','question_paper_reports'].includes(table)||q.get('status')==='eq.pending'){
    if(outage&&table==='contact_submissions')return route.fulfill({status:400,json:{message:'Offline'}})
    const items=clear?[]:table==='contact_submissions'?[{id:id(10),reason:'takedown',name:'Test sender',email:'test@example.invalid',message:'Sample request',status:'unread',created_at:date(1)}]:table==='question_paper_reports'?[{id:id(11),issue_type:'Page missing',status:'pending',question_paper_id:id(1),created_at:'2026-12-30T10:00:00Z'}]:rows.slice(0,7).map(r=>({...r,created_at:date(2),status:'pending'}))
    return route.fulfill({json:items.filter(r=>!q.has('id')||q.get('id')==='eq.'+r.id).slice(0,Number(q.get('limit')||10)),headers:{'content-range':'0-0/'+items.length}})
  }
  if(p.endsWith('/departments'))return route.fulfill({json:departments})
  if(table==='v_ocr_queue_summary')return fail?route.fulfill({status:400,json:{message:'Summary unavailable'}}):
    route.fulfill({json:['done','pending','ongoing','failed'].map((ocr_job_status,i)=>({ocr_job_status,total_papers:[418,1,1,2][i]}))})
  if(p.endsWith('/question_papers')){
    if(q.get('select')?.includes('ocr_job_status')||q.has('ocr_job_status')){
      assert.equal(q.get('status'),'eq.approved')
      const data=rows.map((r,i)=>({...r,ocr_job_status:i===421?'failed':(['done','pending','ongoing','failed',null][i]??(i===4?null:'done')),
        ocr_status:'pending',ocr_attempts:i%2,ocr_model_used:'Test model',ocr_tokens_total:i*125,ocr_updated_at:date(2)}))
      const found=data.filter(row=>(!q.has('ocr_job_status')||q.get('ocr_job_status')==='eq.'+row.ocr_job_status)&&
        (!q.has('or')||q.get('or').includes('paper_code.ilike."%'+row.paper_code+'%"')))
      if(q.get('order')?.startsWith('created_at'))found.reverse()
      const start=Number(q.get('offset')),size=Number(q.get('limit'))
      if(q.has('offset')){assert.equal(size,25);assert.match(req.headers().prefer,/count=exact/)}
      return route.fulfill({json:found.slice(start,start+size),headers:{'content-range':'*/'+found.length}})
    }
    last=q;prefer=req.headers().prefer
    if(fail)return route.fulfill({status:400,json:{message:'test'}})
    const start=Number(q.get('offset')),size=Number(q.get('limit'))
    const found=rows.filter(r=>(!q.has('id')||q.get('id')==='eq.'+r.id)&&(!q.has('department_id')||q.get('department_id')==='eq.'+r.department_id)&&(!q.has('or')||['paper_code','ocr_text','subject_name'].some(k=>r[k]&&q.get('or').includes('%'+r[k]+'%'))))
    return route.fulfill({json:found.slice(start,start+size),headers:{'content-range':start+'-'+(start+size-1)+'/'+found.length}})
  }
  return route.fulfill({json:[],headers:{'content-range':'*/0'}})
 })
 const go=async path=>{await page.goto('http://localhost/lab/'+path);await page.locator('header').first().waitFor()}
 const shot=async name=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:out+'/'+name+'.png',...(name.startsWith('student-')?{clip:{x:0,y:0,width:page.viewportSize().width,height:name.endsWith('390')?332:90}}:{})})}
 for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:960})
   await page.goto('http://localhost/lab/student')
   if(width===390)await page.getByLabel('Open menu').click()
   const links=page.locator('nav:visible a:not([href="/donate"])')
   await links.first().waitFor()
   assert.deepEqual(await links.evaluateAll(a=>a.map(x=>x.pathname)),['/questions','/syllabus','/upload'])
   await shot('student-'+width)
 }
 for(const width of [360,390,768,1024,1440]){
   await page.setViewportSize({width,height:width<600?844:960})
   await go('')
   await page.getByText('Page missing',{exact:true}).waitFor()
   await page.getByText('Login successful (2)').waitFor()
   assert.match(await page.locator('.today-row').first().innerText(),/Page missing/)
   assert.match(await page.locator('.today-event').first().innerText(),/Login failed/)
   assert.equal(await page.locator('.today-job').count(),3)
   assert.equal(await page.locator('.today-row').first().evaluate(el=>getComputedStyle(el).display),'grid')
   await page.getByText('Not tracked',{exact:true}).nth(1).waitFor()
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   if(width===390||width===1440){await shot('today-'+width);if(width===390)await page.screenshot({path:out+'/today-full-390.png',fullPage:true})}
 }
 await page.getByText('login · queued',{exact:true}).waitFor()
 alertState='sent'
 await page.evaluate(()=>window.deliveryChanged())
 await page.getByText('login · sent',{exact:true}).waitFor()
 await page.evaluate(()=>window.connectionChanged('CHANNEL_ERROR'))
 await page.getByText('Refresh every minute').waitFor()
 await page.evaluate(()=>window.connectionChanged('SUBSCRIBED'))
 await page.getByText('Live',{exact:true}).waitFor()
 await page.getByText(/2027-01-02 · sent/).click()
 assert.match(await page.getByText('Download CSV').getAttribute('href'),/uploads/)
 console.log('PASS delivery subscription, reconnect, poll indicator and CSV')
 for (const [label,key,table,index] of [['Check','issues','question_paper_reports',11],['Read','messages','contact_submissions',10],['Review','uploads','question_papers',1]]) {
   const query=page.waitForRequest(req=>req.url().includes('/'+table+'?')&&new URL(req.url()).searchParams.get('id')==='eq.'+id(index))
   await page.locator('.today-row').getByRole('link',{name:label,exact:true}).first().click()
   await query
   await page.getByRole('button',{name:'Show all '+key}).waitFor()
   await page.goBack()
   await page.getByText('Page missing',{exact:true}).waitFor()
 }
 await page.getByRole('link',{name:'Uploads 7'}).click()
 await page.locator('.today-row').first().waitFor()
 assert.equal(await page.getByText('Page missing',{exact:true}).count(),0)
 await page.getByText('Show more',{exact:true}).click()
 await page.locator('.today-row').nth(6).waitFor()
 await page.getByRole('link',{name:'Add paper'}).click()
 await page.locator('[role=dialog]').first().waitFor()
 outage=true
 await go('')
 await page.getByText('Could not load messages').waitFor()
 await page.getByText('Page missing',{exact:true}).waitFor()
 outage=false;clear=true
 await go('')
 await page.getByText('Nothing needs attention').waitFor()
 clear=false
 const publishing=page.locator('.today-job').filter({hasText:'Publishing'})
 delivery='queued'
 await go('')
 await publishing.locator('time[datetime="2027-01-03T06:00:00Z"]').waitFor()
 await publishing.getByText('Not tracked',{exact:true}).waitFor()
 delivery='offline'
 await go('')
 const retry=publishing.getByRole('button',{name:'Retry Last deployment'})
 await retry.waitFor()
 await publishing.locator('time[datetime="2027-01-03T06:00:00Z"]').waitFor()
 delivery='complete'
 await retry.click()
 await publishing.locator('time[datetime="2027-01-04T06:00:00Z"]').waitFor()
 assert.equal(await publishing.locator('time').count(),2)
 delivery='empty'
 console.log('PASS rebuild attempt, no false completion, independent outage, retry and verified deployment time')
 console.log('PASS student navbar, Today widths, priority, filtering, jobs, add paper, partial outage and empty state')
 await page.goto('http://localhost/lab/kit')
 await page.locator('.admin-button').first().waitFor()
 assert.deepEqual(await page.locator('.admin-button').evaluateAll(nodes=>nodes.map(n=>n.dataset.variant)),['primary','secondary','quiet','danger'])
 assert.ok(await page.locator('.admin-button').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)))
 await page.keyboard.press('Tab')
 await page.keyboard.press('Enter')
 await page.getByText('Test notification').waitFor()
 console.log('PASS all four button variants and keyboard toast')
 await go('papers')
 await page.getByText('422 approved papers archived').waitFor()
 assert.equal(last.get('status'),'eq.approved')
 assert.equal(last.get('limit'),'25')
 assert.match(prefer,/count=exact/)
 assert.equal(last.get('order'),'approved_at.desc.nullslast,id.asc')
 assert.equal(await page.locator('tbody tr').count(),25)
 await page.getByText('Not checked').first().waitFor()
 await page.getByLabel('7 pending uploads').waitFor()
 assert.deepEqual(await page.locator('aside nav a').evaluateAll(links=>links.map(a=>a.firstChild.nextSibling.textContent)),['Today','Inbox','Papers','Academics','Publishing','Reports','Settings'])
 assert.equal(await page.locator('[data-admin-sections]').count(),0)
 await shot('papers-1440')
 await page.getByLabel('Profile menu').click()
 const profile=page.locator('dialog')
 await profile.getByText('Student view').waitFor()
 await profile.getByText('Logout').waitFor()
 await shot('profile-1440')
 await page.keyboard.press('Escape')
 await profile.waitFor({state:'detached'})
 assert.ok(await page.getByLabel('Profile menu').evaluate(el=>el===document.activeElement))
 await page.keyboard.press('Control+k')
 await page.getByLabel('Search term').fill('OD-141')
 await page.keyboard.press('Enter')
 await page.getByText('1 approved paper matching filters').waitFor()
 assert.equal(await page.locator('#admin-search').inputValue(),'OD-141')
 await page.goBack()
 await page.getByText('422 approved papers archived').waitFor()
 await page.getByLabel('Search admin and papers').click()
 await page.getByLabel('Search term').fill('Messages')
 await profile.getByRole('link',{name:/Messages/}).click()
 await page.locator('.admin-tabs [aria-pressed=true]').filter({hasText:'Messages'}).waitFor()
 await page.goBack()
 await page.getByText('422 approved papers archived').waitFor()
 for (pending of [null,0]){
   await go('papers')
   await page.getByText('422 approved papers archived').waitFor()
   assert.equal(await page.locator('.workspace-links .font-mono').count(),0)
 }
 pending=7
 console.log('PASS sidebar, badge availability, profile, shortcut, destination search and Back')
 const styles=await page.evaluate(()=>['.admin-button','.admin-input','.admin-card','h1','tbody .font-mono'].map(selector=>{
   const e=document.querySelector(selector),c=getComputedStyle(e)
   return [c.fontFamily,c.borderRadius,c.backgroundColor,c.textTransform,e.getBoundingClientRect().height]
 }))
 assert.match(styles[0][0],/Plus Jakarta/)
 assert.equal(styles[0][1],'8px')
 assert.equal(styles[0][2],'rgb(37, 99, 235)')
 assert.ok(styles[0][4]>=44 && styles[1][4]>=44)
 assert.equal(styles[2][1],'12px')
 assert.equal(styles[3][3],'none')
 assert.match(styles[4][0],/JetBrains/)
 console.log('PASS font roles, control sizes, primary colour and radii')
 await page.getByRole('button',{name:'Course filter'}).click()
 await page.getByRole('option',{name:/Physics/i}).first().click()
 await page.getByText('141 approved papers matching filters').waitFor()
 assert.equal(last.get('department_id'),'eq.'+id(2))
 await go('papers')
 await page.getByText('422 approved papers archived').waitFor()
 console.log('PASS exact total and course filter')
 const next=page.getByRole('button',{name:'Next',exact:true})
 for(let n=1;n<=5;n++){
   await next.click()
   await page.getByText((25*n+1)+'–'+(25*n+25)+' of 422').waitFor()
   assert.equal(last.get('offset'),String(25*n))
 }
 await page.getByText('OD-141',{exact:true}).waitFor()
 const search=page.locator('#admin-search')
 await search.focus()
 await page.keyboard.type('OD-141')
 await page.getByText('1 approved paper matching filters').waitFor()
 assert.equal(last.get('offset'),'0')
 assert.ok(last.get('or').includes('paper_code.ilike."%OD-141%"'))
 await search.fill('ଓଡ଼ିଆ')
 await page.waitForFunction(()=>document.querySelector('#admin-search').value==='ଓଡ଼ିଆ')
 await page.waitForTimeout(550)
 assert.ok(last.get('or').includes('ocr_text.ilike."%ଓଡ଼ିଆ%"'))
 await page.getByText('OD-141',{exact:true}).waitFor()
 console.log('PASS pages 1–6, row 141, code and Odia OCR request')
 await search.fill('zznomatch')
 await page.getByText('No question papers found').waitFor()
 fail=true
 await search.fill('failure')
 await page.getByText('Archive unavailable').waitFor()
 fail=false
 await go('papers?edit='+id(141))
 await page.locator('[role=dialog]').first().waitFor()
 console.log('PASS empty vs error, deep edit')
 for(const width of [360,390,768,1024,1440,720]){
   await page.setViewportSize({width,height:width<600?844:960})
   await go('papers')
   await page.getByText('422 approved papers archived').waitFor()
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
   if(width===390){
     await shot('papers-390')
     const heights=await page.locator('.admin-input,.admin-card button[aria-haspopup=listbox]').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height))
     assert.deepEqual(heights,[44,44])
   }
   if(width===720){
     await page.setViewportSize({width:1440,height:960})
     await page.evaluate(()=>{document.body.style.zoom='2'})
     assert.equal(await page.evaluate(()=>getComputedStyle(document.body).zoom),'2')
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'zoom overflow')
     await search.focus()
     await page.keyboard.press('Tab')
     assert.ok(await page.evaluate(()=>document.activeElement!==document.body))
     await page.evaluate(()=>document.body.style.zoom='1')
   }
 }
 console.log('PASS responsive widths and keyboard focus')
 await page.setViewportSize({width:1440,height:960})
 const paths={'':'Overview','settings?tab=donations&view=submissions':'Donation submissions','uploads':'Uploads','settings':'Site & maintenance','settings?tab=bad':'Site & maintenance','settings?tab=general':'Site & maintenance','settings?tab=contacts':'Messages','settings?tab=security':'Security','settings?tab=reports':'Paper issues','settings?tab=donations':'Donations & UPI',content:'Syllabi','content?tab=review':'Paper analysis','content?tab=notices':'Notices','content?tab=docs':'Documentation','content?tab=syllabus':'Syllabi','ocr-logs':'OCR queue','syllabus-logs':'Syllabus queue','papers/123/questions':'Paper editor','questions/123/questions':'Paper editor',questions:'Archive',departments:'Programmes'}
 for(const k of ['categories','colleges/test','streams','semesters','exam-types','courses'])paths[k]=paths.departments
 for(const k of ['donations','contacts','reports','security'])paths[k]=paths['settings?tab='+k]
 for(const k of ['syllabus','notices','docs'])paths[k]=paths['content?tab='+k]
 for(const [url,name] of Object.entries(paths)){
   await go(url)
   await page.locator('nav[aria-label=Breadcrumb]').getByText(name,{exact:true}).last().waitFor()
   const active=page.locator('aside a[aria-current=page]')
   assert.equal(await active.count(),1,url)
   const group=({Overview:'Today',Uploads:'Inbox','Paper issues':'Inbox',Messages:'Inbox',Archive:'Papers','Paper editor':'Papers','OCR queue':'Papers','Paper analysis':'Papers',Programmes:'Academics',Syllabi:'Academics','Syllabus queue':'Academics',Notices:'Publishing',Documentation:'Publishing','Donation submissions':'Reports'})[name] || 'Settings'
   assert.ok((await active.innerText()).includes(group),url)
   if(!['Reports','Today'].includes(group)){
     const selected=page.locator('.admin-tabs button[aria-pressed=true]')
     await selected.waitFor()
     assert.equal(await selected.textContent(),name==='Paper editor'?'Archive':name)
   }
   if(group==='Reports'){
     await page.getByRole('heading',{name:'Donation submissions'}).waitFor()
     assert.equal(await page.getByText('Donation & UPI settings').count(),0)
   }
   if(url==='settings?tab=general'||url==='content?tab=docs'){
     await page.waitForTimeout(350)
     await shot(url.split('?')[0]+'-1440')
   }
 }
 await go('ocr-logs')
 const badges=page.locator('tbody .admin-badge')
 await badges.first().waitFor()
 assert.deepEqual((await badges.allTextContents()).slice(0,5),['Done','Pending','Running','Failed','Unknown'])
 assert.equal(await badges.locator('svg').count(),25)
 assert.equal(new Set(await badges.evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundColor))).size,5)
 await badges.nth(4).scrollIntoViewIfNeeded()
 await shot('status-1440')
 await page.getByText('422 matches · Page 1 of 17').waitFor()
 await page.getByRole('button',{name:'Next',exact:true}).click()
 await page.getByText('422 matches · Page 2 of 17').waitFor()
 await page.getByRole('button',{name:'Latest updates first'}).click()
 await page.locator('tbody tr').first().getByText('C-422',{exact:true}).waitFor()
 const logSearch=page.getByLabel('Search OCR logs')
 await logSearch.fill('C-422')
 await page.getByText('1 match · Page 1 of 1').waitFor()
 assert.equal(await badges.first().textContent(),'Failed')
 assert.ok(await logSearch.evaluate(el=>el===document.activeElement))
 fail=true
 await logSearch.fill('C-421')
 await page.getByText('Could not load OCR queue').waitFor()
 fail=false
 console.log('PASS OCR pagination, oldest upload, search beyond 200 and summary failure')
 console.log('PASS status text, icons and distinct backgrounds')
 console.log('PASS',Object.keys(paths).length,'route and query variants')
 await page.setViewportSize({width:390,height:844})
 for(const [path,name] of [['settings?tab=general','settings'],['content?tab=docs','content']]){
   await go(path)
   await page.locator('.admin-tabs').waitFor()
   await page.waitForTimeout(250)
   for (const selector of ['.admin-tabs [aria-pressed=true]']) {
     assert.ok(await page.locator(selector).evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth}),selector)
   }
   await shot(name+'-phone')
   const button=page.getByLabel('Open navigation menu')
   await button.focus();await page.keyboard.press('Enter')
   const active=page.locator('a[aria-current=page]:visible')
   await active.waitFor();assert.equal(await active.count(),1)
   await active.scrollIntoViewIfNeeded()
   await shot(name+'-390')
   await page.keyboard.press('Escape')
   await page.locator('dialog').waitFor({state:'detached'})
   assert.ok(await button.evaluate(el=>el===document.activeElement))
 }
 await go('papers')
 await page.getByLabel('Open navigation menu').click()
 await shot('drawer-390')
 await page.locator('dialog nav a').filter({hasText:'Academics'}).click()
 await page.getByRole('button',{name:'Syllabi',exact:true}).click()
 await page.waitForURL('**/lab/content?tab=syllabus')
 await page.locator('.admin-tabs [aria-pressed=true]').filter({hasText:'Syllabi'}).waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS mobile drawer')
}finally{await browser.close()}
