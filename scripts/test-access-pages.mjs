// Browser test. No network outside the local fixtures, no real sign-in.
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=createRequire(resolve('scratch/s03-lab/package.json'))('playwright-core')
const dir='scratch/access-'+Date.now()
mkdirSync(dir)
const css=readFileSync('dist/index.html','utf8').match(/assets\/(index-[\w-]+\.css)/)[1]
const stub=`
let level='aal1'
const session=()=>({user:{id:'fixture',email:'owner@example.invalid',recovery_sent_at:new Date(Date.now()-(location.search==='?expired'?601000:0)).toISOString()},access_token:level,expires_at:Date.now()/1000+3600})
export const supabase={rpc:async()=>({data:true}),auth:{
  onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
  getSession:async()=>({data:{session:location.pathname==='/reset'?session():null}}),
  getClaims:async()=>({data:{claims:{amr:[{method:location.search==='?ordinary'?'password':'otp'}]}}}),
  updateUser:async()=>{window.updated=level;return {}},
  signOut:async()=>({}),
  mfa:{
    getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level,currentAuthenticationMethods:[{method:'totp'}],nextLevel:'aal2'}}),
    listFactors:async()=>({data:{all:[{id:'fixture',factor_type:'totp',status:'verified'},{id:'backup',friendly_name:'Backup',factor_type:'totp',status:'verified'}]}}),
    challengeAndVerify:async({code,factorId})=>{if(factorId!=='backup'||code!=='123456')return {error:{message:'invalid'}};level='aal2';return {}}
  }
}}
const noop=()=>{}
export const TurnstileWidget=({onSuccess})=>{queueMicrotask(()=>onSuccess('fixture'));return null},
checkClientRateLimit=()=>({allowed:true}),recordActionAttempt=noop,
getAdminLoginLockout=()=>({isLocked:false}),recordFailedAdminLogin=noop,resetAdminLoginLock=noop,
logAdminAction=async()=>{},useToast=()=>noop,store={get:()=>({uploads:[]}),subscribe:()=>noop,version:()=>0},
checkReset=async()=>true,signInAdmin=noop,recoverAdmin=async()=>true,adminEvent=async()=>true
`
const result=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {createRoot} from 'react-dom/client'
 import {MemoryRouter} from 'react-router-dom'
 import Layout from './src/pages/admin/AdminLayout'
 import Reset from './src/pages/admin/ResetPasswordPage'
 createRoot(document.getElementById('root')).render(<MemoryRouter>{location.pathname==='/reset'?<Reset/>:<Layout/>}</MemoryRouter>)
`},jsx:'automatic',loader:{'.svg':'dataurl'},bundle:true,write:false,alias:{'@':resolve('src')},
 define:{'import.meta':'{}','process.env.NODE_ENV':'"production"'},
 plugins:[{name:'test',setup(api){
  api.onResolve({filter:/^@\/(components\/(TurnstileWidget|Toast)|lib\/(supabase|rateLimit)|services\/(adminAccess|store|auditService))$/},()=>({path:'fixture',namespace:'fixture'}))
  api.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:stub}))
 }}]})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 page.setDefaultTimeout(6000)
 page.on('pageerror',e=>console.error(e.message))
 await page.route('**/*',route=>{
   const {origin,pathname}=new URL(route.request().url())
   if(origin!=='http://localhost')return route.abort()
   if(pathname==='/fixture.js')return route.fulfill({contentType:'text/javascript',body:result.outputFiles[0].text})
   if(/^\/(assets|logo)\/[\w.-]+$/.test(pathname))return route.fulfill({path:resolve('dist'+pathname)})
   return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/'+css+'"><div id="root"></div><script src="/fixture.js"></script>'})
 })
 for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:900})
   const shot=async name=>{
     await page.evaluate(()=>document.fonts.ready)
     assert.ok(await page.locator('main > div > section').evaluate(el=>el.offsetWidth<=432))
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     await page.screenshot({path:dir+'/'+name+'-'+width+'.png',fullPage:true})
   }
   await page.goto('http://localhost/')
   await page.getByText('Welcome back',{exact:true}).waitFor()
   await shot('login')
   const mail=page.locator('input[type=email]')
   await mail.fill('ow ner@exa mple.invalid')
   assert.equal(await mail.inputValue(),'owner@example.invalid')
   const password=page.locator('input[type=password]')
   await password.fill('Fixt ure- Strong-42')
   assert.equal(await password.inputValue(),'Fixture-Strong-42')
   await page.getByText('Forgot password?').click()
   await page.getByText('Recover access').waitFor()
   await shot('forgot')
   await mail.fill('ow ner@example.invalid')
   assert.equal(await mail.inputValue(),'owner@example.invalid')
   await page.getByText('Send reset link').click()
   await page.getByText('Check your inbox').waitFor()
   await page.goto('http://localhost/reset?ordinary')
   await page.getByText('Open your latest recovery link.').waitFor()
   await page.goto('http://localhost/reset?expired')
   await page.getByText(/10-minute security window exceeded/).waitFor()
   assert.equal(await page.locator('input[type=password]').count(),0)
   await page.getByText('Request a new link',{exact:true}).waitFor()
   await page.goto('http://localhost/reset')
   const fields=page.locator('input[type=password]')
   await fields.first().waitFor()
   await shot('reset')
   await fields.first().fill('Fixt ure-Strong-42')
   await fields.last().fill('Fixture- Strong-42')
   const code=page.locator('input[maxlength="6"]')
   await page.getByLabel('Choose authenticator').selectOption('backup')
   await code.fill('000000')
   await page.locator('button[type=submit]').click()
   await page.getByText('Check your authenticator code and try again.').waitFor()
   assert.equal(await page.evaluate(()=>window.updated),undefined)
   await code.fill('123456')
   await page.locator('button[type=submit]').click()
   await page.getByRole('heading',{name:'Password saved'}).waitFor()
   assert.equal(await page.evaluate(()=>window.updated),'aal2')
   console.log('PASS login, forgot, ordinary session rejection, reset, invalid and valid TOTP',width)
 }
 console.log(dir)
}finally{await browser.close()}
