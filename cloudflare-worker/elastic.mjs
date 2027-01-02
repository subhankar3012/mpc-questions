// Search returns candidate IDs only. The browser rechecks approval via Supabase.
export function rankedQuery({q,page=1,size=20,department_id,semester,exam_year,exam_type}){
  if(typeof q!=='string'||q.trim().length<2||q.length>150||!Number.isInteger(page)||!Number.isInteger(size)||
    page<1||size<1||size>100||page*size>10000)throw Error('Invalid search')
  const filter=[]
  for(const [name,value] of Object.entries({department_id,semester,exam_year,exam_type})){
    if(value==null||value==='')continue
    if(!['string','number'].includes(typeof value)||String(value).length>100)throw Error('Invalid filter')
    filter.push({term:{[name]:value}})
  }
  return {from:(page-1)*size,size,track_total_hits:true,_source:false,sort:['_score',{paper_id:'asc'}],
    query:{bool:{filter,minimum_should_match:1,should:[
      {term:{code:{value:q.trim().toLowerCase(),boost:15}}},
      {match_phrase:{title:{query:q,boost:6}}},
      {multi_match:{query:q,fields:['subject^5','title^4','paper_code^4','text'],type:'best_fields',
        fuzziness:'AUTO',prefix_length:1,max_expansions:20,minimum_should_match:'70%'}}
    ]}}}
}
export async function elasticSearch(req,env,cors){
  const reply=(status,data={})=>Response.json(data,{status,headers:cors})
  if(env.MPC_ELASTIC_ENABLED!=='true'||!env.ELASTIC_READ_KEY)return reply(503)
  try{
    const url=new URL(env.ELASTIC_URL)
    if(url.protocol!=='https:'||!/^mpc-papers-[a-z0-9-]+$/.test(env.ELASTIC_INDEX))return reply(503)
    if(Number(req.headers.get('content-length'))>2048)return reply(413)
    const body=rankedQuery(await req.json())
    const response=await fetch(url.origin+'/'+env.ELASTIC_INDEX+'/_search',{method:'POST',redirect:'manual',
      headers:{Authorization:'ApiKey '+env.ELASTIC_READ_KEY,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(1800),body:JSON.stringify(body)})
    if(!response.ok)return reply(503)
    const {hits,timed_out,_shards}=await response.json()
    if(timed_out||_shards?.failed||hits.total.relation!=='eq')return reply(503)
    const ids=hits.hits.map(h=>h._id)
    const total=hits.total.value
    if(!Number.isSafeInteger(total)||total<ids.length||ids.length>body.size||
      ids.some(id=>typeof id!=='string'||!/^([0-9a-f]{8}-)([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))||
      new Set(ids).size!==ids.length)return reply(503)
    return reply(200,{ids,total})
  }catch{return reply(503)}
}
