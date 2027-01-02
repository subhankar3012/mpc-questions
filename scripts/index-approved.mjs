// Offline by default. Each snapshot builds a new immutable Elasticsearch index.
// Repeating the same snapshot resumes via create-only IDs. Never remove a document.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {plain} from '../cloudflare-worker/paper-page.mjs'
const dir=process.env.MPC_TEST_SNAPSHOT
if(!dir)throw Error('Set MPC_TEST_SNAPSHOT to the reviewed private export directory')
const rows=JSON.parse(fs.readFileSync(dir+'/question_papers.json','utf8'))
const docs=rows.filter(d=>d.status==='approved').map(d=>({
  paper_id:d.id,department_id:d.department_id,semester:d.semester,exam_year:d.exam_year,exam_type:d.exam_type,
  title:d.title,subject:d.subject_name,paper_code:d.paper_code,code:d.paper_code?.trim().toLowerCase(),text:plain(d)
})).sort((a,b)=>a.paper_id.localeCompare(b.paper_id))
if(!docs.length||new Set(docs.map(d=>d.paper_id)).size!==docs.length)throw Error('Invalid export')
const index='mpc-papers-'+createHash('sha256').update(JSON.stringify(docs)).digest('hex').slice(0,24)
const apply=process.argv.includes('--apply')&&!process.argv.includes('--dry-run')
console.log({index,approved:docs.length,mode:apply?'create-only':'dry-run'})
if(apply){
  const url=new URL(process.env.ELASTIC_URL)
  if(url.protocol!=='https:'||!process.env.ELASTIC_WRITE_KEY||process.env.ELASTIC_INDEX!==index)throw Error('Review dry-run index and configuration')
  async function request(path,method,body){
    const res=await fetch(url.origin+'/'+index+path,{method,body,redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{Authorization:'ApiKey '+process.env.ELASTIC_WRITE_KEY,'Content-Type':path.startsWith('/_bulk')?'application/x-ndjson':'application/json'}})
    const result=await res.json()
    if(!res.ok&&!(method==='PUT'&&result.error?.type==='resource_already_exists_exception'))throw Error('Index request failed: '+res.status)
    return result
  }
  const properties={}
  for(const name of ['paper_id','department_id','exam_type','code'])properties[name]={type:'keyword'}
  for(const name of ['semester','exam_year'])properties[name]={type:'integer'}
  for(const name of ['title','subject','paper_code','text'])properties[name]={type:'text'}
  await request('','PUT',JSON.stringify({mappings:{dynamic:'strict',properties}}))
  for(let i=0;i<docs.length;i+=50){
    const bulk=docs.slice(i,i+50).flatMap(doc=>[JSON.stringify({create:{_id:doc.paper_id}}),JSON.stringify(doc)]).join('\n')+'\n'
    const {items}=await request('/_bulk?refresh=wait_for','POST',bulk)
    if(items.some(x=>![201,409].includes(x.create.status)))throw Error('Bulk failure. Resume with the same export.')
  }
  if((await request('/_count','GET')).count!==docs.length)throw Error('Count mismatch. Do not activate.')
  console.log('Count verified. Activation is separate.')
}
