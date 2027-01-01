import { useState,useEffect } from "react"
import { Link,useLocation,useParams } from "react-router-dom"
import { HOME_CONTAINER_CLASS } from "@/components/Layout"
import { supabase } from "@/lib/supabase"
import { usePageMeta } from "@/hooks/usePageMeta"
import { policies } from "../../cloudflare-worker/paper-page.mjs"

export default function ArchivePage(){
 const {dept,semester}=useParams()
 const {pathname}=useLocation()
 const policy=(policies as Record<string,string[]>)[pathname.slice(1)]
 const [content,set]=useState<{path:string,title:string,items:{url:string,label:string}[]} | null>(null)
 useEffect(()=>{
   if(!dept||!semester)return
   let active=true
   Promise.all([
     supabase.from("question_papers").select("slug,subject_name,exam_year,exam_type,departments(name)").eq("department_id",dept).eq("semester",semester).eq("status","approved").order("exam_year",{ascending:false}),
     supabase.from("public_syllabi").select("title,slug").eq("department_id",dept).or("semester.is.null,semester.eq."+Number(semester))
   ]).then(([papers,syllabi])=>{
     if(!active)return
     const rows=papers.data||[]
     set({path:pathname,title:papers.error?"Archive unavailable":rows.length?(rows[0].departments as any)?.name+" · Semester "+semester:"No published papers",items:[
      ...(syllabi.data||[]).map(s=>({url:"/syllabus/"+s.slug,label:s.title})),
      ...rows.map(p=>({url:"/questions/"+p.slug,label:[p.subject_name,p.exam_year,p.exam_type].join(" · ")}))]})
   })
   return ()=>{active=false}
 },[dept,semester,pathname])
 const page=content?.path===pathname?content:null
 const title=policy?.[0]||page?.title||"Course archive"
 usePageMeta(title,policy?.[1]||title)
 return <main className={HOME_CONTAINER_CLASS+" mx-auto py-12"}>
   <h1 className="font-serif text-3xl font-semibold mb-6">{title}</h1>
   {policy?<div className="max-w-2xl space-y-4 leading-7"><p>{policy[1]}</p><Link className="underline" to="/contact">Contact the archive</Link></div>:
   <ul>{page?.items.map(i=><li className="border-t py-3" key={i.url}><Link to={i.url}>{i.label}</Link></li>)}</ul>}
 </main>
}
