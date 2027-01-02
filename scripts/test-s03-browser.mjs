import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const {chromium}=createRequire(resolve('scratch/s03-lab/package.json'))('playwright-core')
const stub=`
let listener=()=>{}
const session=(level)=>({user:{id:'fixture'},access_token:level,expires_at:Math.floor(Date.now()/1000)+(window.ttl??300)})
let current=localStorage.level?session(localStorage.level):null
window.emit=(level,event='TOKEN_REFRESHED')=>{
  current=level?session(level):null
  if(level)localStorage.level=level
  else localStorage.removeItem('level')
  listener(event,current)
}
export const supabase={rpc:async()=>({data:!window.revoked}),auth:{
  onAuthStateChange:cb=>{listener=cb;return {data:{subscription:{unsubscribe(){}}}}},
  getSession:async()=>({data:{session:current}}),
  signOut:async()=>window.emit(null,'SIGNED_OUT'),
  signInWithPassword:async()=>{window.emit('aal1','SIGNED_IN');return {data:{session:current}}},
  mfa:{
    getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:current?.access_token,currentAuthenticationMethods:[{method:'totp'}],nextLevel:window.firstSetup?'aal1':'aal2'}}),
    listFactors:async()=>window.fail?{error:Error()}:{data:{all:window.firstSetup?[]:[{id:'factor',factor_type:'totp',status:'verified'},{id:'backup',factor_type:'totp',status:'verified'}]}},
    enroll:async()=>({data:{id:'factor',totp:{qr_code:'data:image/svg+xml,%3Csvg%2F%3E'}}}),
    challengeAndVerify:async({factorId})=>{
      window.used=factorId
      if(window.pause)await new Promise(done=>window.finish=done)
      window.firstSetup=false
      window.emit('aal2','MFA_CHALLENGE_VERIFIED')
      return {}
    }
  }
}}
export const signInAdmin=()=>supabase.auth.signInWithPassword(), adminEvent=async()=>true
const noop=()=>{}
export const Tabs=noop,useVisibleTab=noop,Badge=noop,Logo=noop,TurnstileWidget=({onSuccess})=>{queueMicrotask(()=>onSuccess("fixture"));return null},useToast=()=>noop,
store={get:()=>({uploads:[]}),subscribe:()=>noop,version:()=>0},
getAdminLoginLockout=()=>({isLocked:false}),recordFailedAdminLogin=noop,resetAdminLoginLock=noop,
logAdminAction=async()=>{},getContactMetrics=async()=>({unread:0}),requestAdminPasswordReset=noop
`
const result=await build({
  stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
    import {createRoot} from 'react-dom/client'
    import {MemoryRouter,Routes,Route} from 'react-router-dom'
    import Layout from './src/pages/admin/AdminLayout'
    createRoot(document.body).render(<MemoryRouter><Routes><Route element={<Layout/>}>
      <Route path="*" element={<div id="workspace">Workspace</div>}/>
    </Route></Routes></MemoryRouter>)`},
  jsx:'automatic',bundle:true,write:false,alias:{'@':resolve('src')},
  define:{'import.meta':'{}','process.env.NODE_ENV':'"production"'},
  plugins:[{name:'isolated',setup(api){
    api.onResolve({filter:/^@\/(components\/|lib\/(supabase|rateLimit)|services\/(adminAccess|store|contactService|auditService|adminAuthService))/},()=>({path:'fixture',namespace:'fixture'}))
    api.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:stub}))
  }}]
})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror',err=>console.error(err.message))
  await page.route('**/*',route=>route.request().url()==='http://localhost/'?
    route.fulfill({contentType:'text/html',body:'<!doctype html><body><script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body>'}):route.abort())
  const email=page.locator('input[type=email]'),code=page.locator('input[maxlength="6"]')
  const login=async()=>{
    await email.fill('test@example.invalid')
    await page.locator('input[type=password]').fill('fixture-only')
    await page.locator('form button[type=submit]').click()
  }
  const submit=async()=>{await code.fill('123456');await page.locator('form button[type=submit]').click()}
  const locked=async()=>{await email.waitFor();assert.equal(await page.locator('#workspace').count(),0)}
  const open=()=>page.locator('#workspace').waitFor()
  await page.goto('http://localhost/')
  await page.evaluate(()=>window.fail=true)
  await login()
  await page.getByText(/Could not verify MFA/).waitFor()
  await locked()
  await page.evaluate(()=>window.fail=false)
  await login();await code.waitFor()
  await page.reload();await locked()
  console.log('PASS lookup failure, retry and abandoned challenge refresh')
  await login();await page.evaluate(()=>window.pause=true);await submit()
  await page.waitForFunction(()=>!!window.finish)
  await page.getByText(/Cancel & start/i).click()
  await locked()
  await page.evaluate(()=>window.finish())
  await page.waitForTimeout(100)
  await locked()
  assert.equal(await page.evaluate(()=>localStorage.level),undefined)
  await page.reload();await locked()
  console.log('PASS cancel during verification and delayed auth event')
  await page.evaluate(()=>window.pause=false)
  await login()
  await page.getByLabel('Choose authenticator').selectOption('backup')
  await submit();await open()
  assert.equal(await page.evaluate(()=>window.used),'backup')
  await page.reload();await open()
  await page.evaluate(()=>window.dispatchEvent(new Event('mpc:admin-session-expired')))
  await locked()
  console.log('PASS verified refresh and API session expiry')
  await login();await page.evaluate(()=>window.ttl=2);await submit();await open()
  await page.getByText('Session expired. Sign in again.').waitFor()
  await locked()
  await page.evaluate(()=>window.ttl=300)
  console.log('PASS token expiry without API activity')
  await login();await submit();await open()
  await page.evaluate(()=>{window.fail=true;window.emit('aal2')})
  await locked()
  await page.evaluate(()=>window.fail=false)
  console.log('PASS lookup failure during token refresh')
  await page.evaluate(()=>window.firstSetup=true)
  await login()
  await page.getByAltText('Set up your authenticator').waitFor()
  assert.equal(await page.locator('#workspace').count(),0)
  await submit();await open()
  await page.evaluate(()=>window.dispatchEvent(new Event('mpc:admin-session-expired')))
  await locked()
  console.log('PASS first enrollment QR requires verified TOTP')
  await login();await page.evaluate(()=>window.revoked=true);await submit()
  await page.getByText(/verification incomplete/).waitFor()
  assert.equal(await page.locator('#workspace').count(),0)
  console.log('PASS role revoked during challenge')
}finally{await browser.close()}

