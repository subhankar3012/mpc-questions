import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const worker = readFileSync('cloudflare-worker/worker.js', 'utf8').replace(/^import .*$/gm, '').split('export default')[0]
const id = '10000000-0000-4000-8000-000000000000'
const url = 'https://local.test/'
function fixture(key, reject = false) {
  const files = new Map([[key, 'original']])
  const writes = []
  const env = { BUCKET: {
    list: async ({prefix}) => ({objects: key.startsWith(prefix) ? [{key}] : []}),
    delete: async keys => { for (const k of [keys].flat()) files.delete(k) },
    put: async (k, bytes, options) => {
      if (files.has(k) && options.onlyIf?.etagDoesNotMatch === '*') return null
      files.set(k, bytes)
      return {}
    }
  }}
  const handlers = runInNewContext(worker + `
    verifyAdminJwt = async () => ({ok:true})
    checkRateLimit = async () => ({allowed:true})
    getServiceSupabaseConfig = () => ({serviceKey:'fixture',supabaseUrl:'https://local.test'})
    purgeEdgeDiscoveryCaches = async () => {}
    ;({handleDelete,handleAdminDeletePaper,handleAdminDeleteSyllabus,handleUpload})`, {
    Response, Headers, URL, TextEncoder, TextDecoder,
    fetch: async (target, init) => {
      if (init.method === 'DELETE') {
        writes.push(new URL(target).pathname)
        return new Response(null, {status:reject ? 409 : 204})
      }
      return Response.json([{storage_key:key}])
    }
  })
  return { ...handlers, env, files, writes }
}

for (const prefix of ['question-papers', 'papers']) {
  const key = prefix + '/' + id + '/page-01.webp'
  test(prefix + ' refuses exact and prefix cleanup while allowing unrelated docs', async () => {
    const f = fixture(key)
    const remove = headers => f.handleDelete(new Request(url, {headers}), f.env, {})
    for (const headers of [{'X-Storage-Key': key}, {'X-Paper-Id': prefix + '/' + id}, {'X-Paper-Id':id}]) {
      assert.equal((await remove(headers)).status, 409)
      assert.equal(f.files.get(key), 'original')
    }
    f.files.set('docs/example.pdf', 'doc')
    assert.equal((await remove({'X-Storage-Key':'docs/example.pdf'})).status, 200)
    assert.equal(f.files.has('docs/example.pdf'), false)
  })
  test(prefix + ' rejects overwrite and accepts a new version', async () => {
    const f = fixture(key)
    const upload = target => f.handleUpload(new Request(url, {method:'POST', body:'RIFF0000WEBP',
      headers:{'X-Paper-Id':id,'X-Storage-Key':target}}), f.env, {}, 'local', '/upload/admin')
    assert.equal((await upload(key)).status, 409)
    assert.equal((await upload(key + '.new.webp')).status, 200)
    assert.equal(f.files.get(key), 'original')
  })
  for (const reject of [true,false]) test(prefix + ' preserves second paper on ' + (reject ? 'blocked' : 'successful') + ' delete', async () => {
    const f = fixture(key, reject)
    const secondPaper = {storage_key:key}
    const result = await f.handleAdminDeletePaper(id, new Request(url), f.env, {})
    assert.equal(f.files.get(secondPaper.storage_key), 'original')
    assert.deepEqual(f.writes, ['/rest/v1/question_papers'])
    assert.equal(result.ok, !reject)
  })
  test(prefix + ' cannot be deleted via a mismatched syllabus row', async () => {
    const f = fixture(key)
    await f.handleAdminDeleteSyllabus(id, new Request(url), f.env, {})
    assert.equal(f.files.get(key), 'original')
  })
}

if (process.env.MPC_SCAN_INVENTORY) test('replay shared keys from a private image inventory against mock R2', async t => {
  const rows = JSON.parse(readFileSync(process.env.MPC_SCAN_INVENTORY, 'utf8'))
  const groups = Object.groupBy(rows, row => row.storage_key)
  let shared = 0
  for (const [key, refs] of Object.entries(groups)) {
    const ids = new Set(refs.map(r => r.question_paper_id))
    if (ids.size < 2) continue
    shared++
    const f = fixture(key)
    const req = new Request(url, {method:'POST', headers:{'X-Paper-Id':refs[0].question_paper_id,
      'X-Storage-Key':key}, body:'RIFF0000WEBP'})
    assert.equal((await f.handleUpload(req, f.env, {}, 'local', '/upload/admin')).status, 409)
    assert.equal((await f.handleDelete(new Request(url, {headers:{'X-Storage-Key':key}}), f.env, {})).status, 409)
    for (const paper of ids) {
      assert.equal((await f.handleAdminDeletePaper(paper, new Request(url), f.env, {})).status, 200)
      assert.equal(f.files.get(key), 'original')
    }
  }
  assert.ok(shared > 0)
  t.diagnostic('Shared keys tested: ' + shared)
})
