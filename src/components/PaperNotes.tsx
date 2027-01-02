import { useEffect,useState } from "react"
import { Link } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import type { QuestionPaper } from "@/types"

export function PaperNotes({paper}:{paper:QuestionPaper}){
 const [notes,setNotes]=useState<string[]>([])
 const [links,setLinks]=useState<{url:string,label:string}[]>([])
 const dept=paper.departmentId
 useEffect(()=>{
  if(!dept)return
  let live=true
  Promise.all([
   supabase.from("paper_analysis").select("overview,exam_pattern,topics,unit_mapping,preparation_notes").eq("paper_id",paper.id).eq("status","published").maybeSingle(),
   supabase.from("question_papers").select("slug,subject_name,exam_type,exam_year").eq("status","approved").eq("department_id",dept).eq("semester",paper.semester).neq("exam_year",paper.year).order("exam_year",{ascending:false}),
  ]).then(([analysis,other])=>{
    if(!live)return
    if(analysis.data)setNotes(Object.values(analysis.data).filter(Boolean) as string[])
    const same=(other.data||[]).filter(r=>r.subject_name===paper.subject&&r.exam_type===paper.examType)
    setLinks([
     ...same.map(r=>({url:"/questions/"+r.slug,label:"Compare "+r.exam_year+" · "+r.subject_name})),
     ...(other.data||[]).filter(r=>!same.includes(r)).slice(0,4).map(r=>({url:"/questions/"+r.slug,label:r.exam_year+" · "+r.subject_name})),
    ])
  })
  return ()=>{live=false}
 },[dept,paper.id,paper.semester,paper.subject,paper.examType,paper.year])
 if(!notes.length && !links.length)return null
 return <section className="space-y-3 border-t pt-4 text-sm leading-6">
  {notes.length>0&&<h2 className="font-semibold">Study notes</h2>}
  {notes.map((s,i)=><p key={i} className="whitespace-pre-line">{s}</p>)}
  {links.map(i=><Link className="block underline" key={i.url} to={i.url}>{i.label}</Link>)}
 </section>
}
