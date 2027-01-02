import { useEffect,useState } from "react"
import { supabase as db } from "@/lib/supabase"
import { requestRebuild } from "@/lib/requestRebuild"
import { draft } from "../../../cloudflare-worker/study-draft.mjs"

const fields=["overview","exam_pattern","topics","unit_mapping","preparation_notes"]
const reviewColumns="paper_id,syllabus_id,overview,exam_pattern,unit_mapping,topics,preparation_notes,status,updated_at,rejection_reason"
export default function Review(){
 const [papers,setPapers]=useState<any[]>([]),[items,setItems]=useState<any[]>([])
 const [syllabi,setSyllabi]=useState<any[]>([]),[settings,setSettings]=useState<any>()
 const [id,select]=useState(""),[form,set]=useState<any>(),[message,notify]=useState("")
 const [busy,lock]=useState(false)
 const paper=papers.find(p=>p.id===id),row=items.find(a=>a.paper_id===id)
 const links=syllabi.filter(s=>s.department_id===paper?.department_id&&(s.semester==null||s.semester===paper?.semester))
 async function load(){
   const [p,a,s,c]=await Promise.all([db.from("mpc_analysis_queue").select("*").order("title"),db.from("paper_analysis").select(reviewColumns),db.from("public_syllabi").select("id,department_id,semester,title,file_url,description"),db.from("site_settings").select("id,ads_enabled").single()])
   if(p.error||a.error||s.error||c.error){notify("Cannot load review data. Check migration and admin permissions.");return}
   setPapers(p.data);setItems(a.data);setSyllabi(s.data);setSettings(c.data)
 }
 useEffect(()=>{void load()},[])
 function open(id:string){
   select(id)
   const p=papers.find(x=>x.id===id)
   if(!p){set(null);return}
   const choices=syllabi.filter(s=>s.department_id===p.department_id&&(s.semester==null||s.semester===p.semester))
   set(items.find(a=>a.paper_id===id)||draft(p,choices.length===1?choices[0]:null))
   notify("")
 }
 async function save(status:string,rejected=false){
   lock(true)
   const payload={...Object.fromEntries(fields.map(f=>[f,form[f]])),paper_id:id,syllabus_id:form.syllabus_id||null,source_hash:paper.source_hash,status,rejection_reason:rejected?"Returned for revision":null}
   const table=db.from("paper_analysis")
   const result=await (row?table.update(payload).eq("paper_id",id).eq("updated_at",row.updated_at):table.insert(payload)).select(reviewColumns).single()
   if(result.error)notify(result.error.message)
   else{
    set(result.data)
    const refresh=status==="published"||row?.status==="published"
    notify(refresh&&!await requestRebuild()?"Changes saved. Retry rebuild.":"Saved "+status)
    await load()
   }
   lock(false)
 }
 return <section className="space-y-4 text-sm">
  <div className="flex gap-5">
   {settings&&<label><input type="checkbox" checked={settings.ads_enabled===true} onChange={async e=>{
     const {data,error}=await db.from("site_settings").update({ads_enabled:e.target.checked}).eq("id",settings.id).select("id,ads_enabled").single()
     if(error)notify(error.message);else setSettings(data)
   }}/> Enable eligible ad slots</label>}
   <button onClick={async()=>notify(await requestRebuild()?"Rebuild requested":"Check the Worker deploy hook")}>Retry rebuild</button>
  </div>
  <p role="status">{message}</p>
  <select className="w-full border p-2" value={id} disabled={busy} onChange={e=>open(e.target.value)}>
   <option value="">Choose a paper ({papers.length})</option>
   {papers.map(p=>{const a=items.find(r=>r.paper_id===p.id);return <option key={p.id} value={p.id}>{a?.rejection_reason?"Returned":a?.status||(p.ocr_text||p.extracted_questions_html?"Needs review":"Needs OCR")} · {p.title}</option>})}
  </select>
  {paper&&<><a className="underline" href={"/questions/"+paper.slug} target="_blank" rel="noreferrer">Check original scan</a>
  <pre className="max-h-64 overflow-auto whitespace-pre-wrap">{paper.ocr_text||paper.extracted_questions_html?.replace(/<[^>]*>/g," ")||"Awaiting OCR"}</pre></>}
  {row?.rejection_reason&&<p role="alert">{row.rejection_reason}</p>}
  {form&&<fieldset disabled={busy} className="space-y-3">
    <select className="border p-2 w-full" value={form.syllabus_id||""} onChange={e=>set({...form,syllabus_id:e.target.value||null,unit_mapping:""})}>
      <option value="">No confirmed syllabus</option>
      {links.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
    </select>
    {links.filter(s=>s.id===form.syllabus_id).map(s=><a key={s.id} className="underline" href={s.file_url} target="_blank" rel="noreferrer">Check syllabus units</a>)}
    {fields.map(f=><label className="block" key={f}>{f.replace(/_/g," ")}<textarea className="w-full border p-2" value={form[f]||""} onChange={e=>set({...form,[f]:e.target.value})}/></label>)}
    <div className="flex flex-wrap gap-4">
     <button onClick={()=>save("draft")}>Save draft</button>
     <button onClick={()=>save("draft",true)}>Reject</button>
     <button onClick={()=>save("reviewed")}>Approve reviewed text</button>
     {row?.status==="reviewed"&&<button onClick={()=>save("published")}>Publish</button>}
    </div>
  </fieldset>}
 </section>
}
