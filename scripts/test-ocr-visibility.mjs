// Offline only. No provider requests, DB writes or deploy hooks.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { displayHtml, cleanPageStart, scanNote } from '../cloudflare-worker/ocr-display.mjs'
import { paperDocument } from '../cloudflare-worker/paper-page.mjs'
import worker from '../cloudflare-worker/worker.js'

const example = {title:'Fixture',slug:'test',extracted_questions_html:'<p>'+ 'word '.repeat(170) + '</p><table><tr><td>$x^2$</td></tr></table>'}
const render = (paper, status) => paperDocument(paper, {}, [], [], [], {status,overview:'Review example'}, '')
assert.match(render(example, 'published'), /data-thin="false"/)
assert.match(render(example, 'published'), /Study notes/)
assert.doesNotMatch(render(example, 'draft'), /Review example/)
assert.match(render(example, 'draft'), /data-thin="true"/)
assert.match(render(example, 'draft'), /<td><span class="katex"/)
assert.match(render({...example, extracted_questions_html:'short'}, 'published'), /data-thin="true"/)
assert.doesNotMatch(render({...example,extracted_questions_html:'<p onclick="bad()">Test</p><img src=x onerror="bad()">'},'draft'), /onclick|onerror|adsbygoogle\.js/)

const dir = process.env.MPC_TEST_SNAPSHOT
assert.ok(dir, 'Set MPC_TEST_SNAPSHOT to a private snapshot folder.')
const read = path => readFileSync(path, 'utf8')
const table = name => JSON.parse(read(dir + '/' + name + '.json'))
const papers = table('question_papers').filter(q => q.status === 'approved')
assert.ok(papers.length)
const tables = { question_papers: papers, departments: table('departments'),
  public_syllabi: table('public_syllabi'), paper_images: table('paper_images') }
const env = { SUPABASE_URL: 'https://fixture.invalid', SUPABASE_ANON_KEY: 'fixture' }
const original = globalThis.fetch
const artifacts = /(?:OUTPUT )?PAGE:|&lt;\/?(?:h2|br|center|div)\b|(?:\\ ){40,}|Scanned question paper pages attached below/i
const stats = { approved: papers.length, cleaned: 0, verifiedUnchanged: 0, static: 0, worker: 0, scans: 0 }
assert.equal(cleanPageStart('PAGE:Full Marks - 100\nQuestion'), 'Full Marks - 100\nQuestion')
assert.equal(cleanPageStart('PAGE:1_if_Full_Marks/F.M./Time_header_else_?\nQuestion'), 'Question')
assert.equal(cleanPageStart('Question\nPAGE:1'), 'Question\nPAGE:1')
assert.equal(displayHtml({ocr_text:'<script>'}), '<p>&lt;script&gt;</p>')
globalThis.fetch = async input => {
  const url = new URL(input)
  assert.equal(url.hostname, 'fixture.invalid')
  const name = url.pathname.split('/').pop()
  if (name === 'paper_analysis') return new Response('Optional table missing', { status: 404 })
  let rows = tables[name]
  for (const [key, value] of url.searchParams)
    if (value.startsWith('eq.')) rows = rows.filter(row => String(row[key]) === value.slice(3))
  const columns = url.searchParams.get('select').split(',')
  return Response.json(rows.map(row => Object.fromEntries(columns.map(k => [k, row[k]]))))
}
try {
  for (const paper of papers) {
    const html = displayHtml(paper)
    if (html !== paper.extracted_questions_html) stats.cleaned++
    if (paper.ocr_status === 'admin_verified') {
      assert.equal(html, paper.extracted_questions_html)
      stats.verifiedUnchanged++
    }
    const path = '/questions/' + paper.slug
    const images = tables.paper_images.filter(i => i.question_paper_id === paper.id)
    const page = read('dist' + path + '.html')
    const req = new Request('https://mpcquestions.com' + path, {headers:{'User-Agent':'Googlebot/2.1'}})
    const res = await worker.fetch(req, env, {})
    assert.equal(res.status, 200, path)
    const bot = await res.text()
    for (const [key, document, pattern] of [
      ['static', page, /<div data-paper-text[^>]*>([\s\S]*?)<\/div><!--end-paper-text-->/],
      ['worker', bot, /<div data-paper-text[^>]*>([\s\S]*?)<\/div><!--end-paper-text-->/]
    ]) {
      const text = document.match(pattern)?.[1] || ''
      assert.ok(text.replace(/<[^>]+>/g, '').trim().length > 0, key + ' missing text ' + path)
      assert.ok(!artifacts.test(text), key + ' OCR artifact ' + path)
      for (const image of images) assert.ok(document.includes(image.storage_key), key + ' missing scan ' + path)
      const note = scanNote(paper.slug)
      if (note) {
        assert.ok(papers.some(p => '/questions/' + p.slug === note.href))
        assert.ok(document.includes(note.href) && document.includes(note.label))
      }
      if (paper.id === '41a8c1e1-deea-4efb-b868-7774288d04ec') {
        for (const word of ['Azotobacter','Chlamydomonas','prions','Archaebacteria']) assert.ok(text.includes(word), word)
      }
      stats[key]++
    }
    stats.scans += images.length
  }
} finally { globalThis.fetch = original }
console.log(stats)
