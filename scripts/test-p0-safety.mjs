import { cleanPageStart } from "../cloudflare-worker/ocr-display.mjs"
import { requestPagesBuild } from "../cloudflare-worker/publishing-events.mjs"
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

const read = path => readFileSync(path, 'utf8')
const worker = read('cloudflare-worker/worker.js').replace(/^import .*$/gm, '').split('export default')[0]
const cron = read('cloudflare-worker/ocr-cron-worker/src/index.js').replace(/^import .*$/gm, '').split('export default')[0]

for (const result of ['queued','rejected','unconfirmed']) {
  test('delivery attempt and '+result+' never imply completion',async()=>{
    const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'mock',PAGES_DEPLOY_HOOK:'https://hook.invalid'}
    const events=[]
    let calls=0
    const status=await requestPagesBuild(env,'admin',async (url,options)=>{
      if(url===env.PAGES_DEPLOY_HOOK) {
        calls++
        assert.equal(options.headers,undefined)
        if(result==='unconfirmed') throw Error('offline')
        return {ok:result==='queued'}
      }
      assert.equal(url,env.SUPABASE_URL+'/rest/v1/publishing_events')
      events.push(JSON.parse(options.body))
      return {ok:true}
    })
    assert.equal(status,result)
    assert.equal(calls,1)
    assert.deepEqual(events.map(e=>e.event_type),['attempted',result])
    assert.equal(events[0].attempt_id,events[1].attempt_id)
    assert.ok(events.every(e=>Object.keys(e).sort().join() === 'attempt_id,event_type,source'))
  })
}

test('MFA rejects unavailable or inconsistent factors, then supports retry, challenge and AAL2', async () => {
  const exports = {}
  const mfa = {}
  const js = ts.transpile(read('src/services/mfaService.ts'), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022
  })
  runInNewContext(js, { exports, require: () => ({ supabase: { auth: { mfa } } }) })
  const check = exports.checkMfaRequirement
  const data = { currentLevel: 'aal1', nextLevel: 'aal1' }
  const all = []
  mfa.getAuthenticatorAssuranceLevel = async () => ({ error: Error() })
  mfa.listFactors = async () => ({ data: { all } })
  await assert.rejects(check, /retry/)
  mfa.getAuthenticatorAssuranceLevel = async () => ({ data })
  assert.equal((await check()).isMfaEnforced, false)
  data.nextLevel = 'aal2'
  await assert.rejects(check, /retry/)
  all.push({ id: 'test', factor_type: 'totp', status: 'verified' })
  assert.equal((await check()).isMfaEnforced, true)
  data.currentLevel = 'aal2'
  await assert.rejects(check())
  data.currentAuthenticationMethods = [{method:'phone'}]
  await assert.rejects(check())
  data.currentAuthenticationMethods = [{method:'totp'}]
  assert.equal((await check()).currentLevel, 'aal2')
  all.length = 0
  await assert.rejects(check, /retry/)
  data.currentLevel = data.nextLevel = 'aal1'
  all.push({status:'unknown'})
  await assert.rejects(check, /retry/)
  mfa.listFactors = async () => { throw Error('offline') }
  await assert.rejects(check, /retry/)
  await assert.rejects(exports.getMfaFactors, /retry/)
})

test('Worker requires live identity, assurance and administrator approval', async () => {
  let identity = { id: 'fixture', factors: [{ status: 'verified',factor_type:'totp' }] }
  let admin = true
  const verify = runInNewContext(worker + '\nverifyAdminJwt', {
    atob, TextDecoder, TextEncoder, URL,
    fetch: async url => ({ ok: true, json: async () => url.endsWith('/user') ? identity : admin })
  })
  const run = async (aal, exp = Math.floor(Date.now()/1000)+300) => {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
    const token = [encode({}), encode({ sub: 'fixture', role: 'authenticated', aal, exp,amr:[{method:'totp'}] }), 'mock'].join('.')
    return (await verify({ headers: new Headers({ Authorization: 'Bearer ' + token }) },
      { SUPABASE_URL: 'https://fixture.invalid', SUPABASE_ANON_KEY: 'mock' })).ok
  }
  assert.equal(await run('aal1'), false)
  assert.equal(await run('aal2'), true)
  assert.equal(await run('aal2', 0), false)
  assert.equal(await run('aal2', Math.floor(Date.now()/1000)), false)
  identity = { id: 'fixture' }
  assert.equal(await run('aal1'), false)
  identity = { id: 'fixture', factors: null }
  assert.equal(await run('aal1'), false)
  identity = { id: 'fixture', factors: [] }
  assert.equal(await run('aal1'), false)
  assert.equal(await run('aal2'), false)
  admin = false
  assert.equal(await run('aal2'), false)
})

test('missing staged file and rejected history insert leave old scan readable in mocked storage', async () => {
  const paperId = '10000000-0000-4000-8000-000000000000'
  const storageKey = 'question-papers/' + paperId + '/page-01.webp'
  const objects = new Map([['old', 'original']])
  let calls = 0
  const handle = runInNewContext(worker + `
    verifyAdminJwt = async () => ({ok:true, userId:'admin'})
    getServiceSupabaseConfig = () => ({serviceKey:'fixture'})
    handleScanRevision`, {
    Response, Headers, URL, TextEncoder, TextDecoder,
    fetch: async (_, init) => {
      calls++
      assert.equal(JSON.parse(init.body).expected[0], 'old')
      return { ok: false }
    }
  })
  const run = () => handle({ json: async () => ({
    paperId, expected: ['old'], pages: [{ storageKey, fileSize: 100, width: 300, height: 400 }]
  }) }, { BUCKET: { head: key => objects.get(key) } }, {})
  assert.equal((await run()).status, 400)
  assert.equal(calls, 0)
  objects.set(storageKey, { size: 100, httpMetadata: { contentType: 'image/webp' } })
  assert.equal((await run()).status, 409)
  assert.equal(calls, 1)
  assert.equal(objects.get('old'), 'original')
})

for (const mode of ['success', 'human', 'verified', 'retry', 'rate', 'stale', 'failure']) {
  test('two OCR runners with one provider call, ' + mode, async () => {
    const row = { id: 'p', ocr_job_status: 'pending', ocr_attempts: mode === 'failure' ? 2 : 0 }
    let calls = 0
    let writes = 0
    let builds = 0
    const run = runInNewContext(cron + `
      logEvent = () => {}
      getConfig = () => ({supabaseUrl:'mock', serviceKey:'mock', ocrApiKey:'mock', maxAttempts:3})
      fetchDuePendingPapers = async () => row.ocr_job_status === 'done' ? [] : [{...row}]
      fetchPaperImages = async () => [{storage_key:'page-01.webp'}]
      fetchImageBytes = async () => ({})
      runFallbackChain = async () => {
        provider()
        if (mode === 'rate') throw new RateLimitError('quota')
        if (['verified','retry','failure','stale'].includes(mode)) throw Error('provider')
        return {rawText:'Q1. Describe the components of an operating system.'}
      }
      supabaseFetch = patch
      runOcrBatch`, {
      mode, row, cleanPageStart, URL, TextEncoder, TextDecoder,
      requestPagesBuild: async () => { builds++; return 'queued' },
      provider() {
        calls++
        if (mode === 'human') row.extracted_questions_html = 'correction'
        if (mode === 'verified') row.ocr_status = 'admin_verified'
        if (mode === 'stale') row.ocr_updated_at = 'another lease'
      },
      async patch(_, path, init) {
        const params = new URL(path, 'https://fixture.invalid').searchParams
        const guard = params.get('and')
        assert.match(guard, /ocr_status.neq.admin_verified/)
        for (const key of ['extracted_questions_html', 'ocr_html', 'ocr_text']) {
          assert.ok(guard.includes(key + '.is.null,' + key + '.eq.""'))
        }
        if (params.has('or')) {
          assert.match(params.get('or'), /ocr_updated_at.lte/)
          if (row.ocr_job_status !== 'pending') return []
        } else {
          assert.equal(params.get('ocr_job_status'), 'eq.ongoing')
          if (params.get('ocr_updated_at') !== 'eq.' + row.ocr_updated_at ||
              row.extracted_questions_html || row.ocr_status === 'admin_verified') return []
        }
        writes++
        Object.assign(row, JSON.parse(init.body))
        return [row]
      }
    })
    const env = {PAGES_DEPLOY_HOOK:'https://fixture.invalid/mock'}
    await Promise.all([run(env), run(env)])
    assert.equal(builds, mode === 'success' ? 1 : 0)
    assert.equal(calls, 1)
    assert.equal(writes, ['human','verified','stale'].includes(mode) ? 1 : 2)
    if (mode === 'human') assert.equal(row.extracted_questions_html, 'correction')
    if (mode === 'success') assert.equal(row.ocr_status, 'auto_extracted')
    if (mode === 'rate') assert.equal(row.ocr_attempts, 0)
    if (mode === 'retry') assert.equal(row.ocr_attempts, 1)
    if (mode === 'failure') assert.equal(row.ocr_job_status, 'failed')
  })
}
