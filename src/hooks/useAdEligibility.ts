import { useEffect,useState } from "react"
import { useLocation } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { readStoredConsent } from "@/lib/consentManager"

export function useAdEligibility(paperId?:string) {
 const {pathname}=useLocation()
 const [allowed,setAllowed]=useState("")
 const key=pathname+"|"+(paperId||"")
 useEffect(()=>{
   let active=true,version=0
   async function check(){
     const run=++version
     setAllowed("")
     if(!readStoredConsent()?.advertising)return
     const paper=/^\/questions\/[^/]+$/.test(pathname)
     if(!paper && pathname!=="/cgpa-calculator" && !/^\/articles\/[^/]+$/.test(pathname))return
     const {data}=await supabase.from("site_settings").select("ads_enabled").single()
     if(data?.ads_enabled!==true)return
     if(paper){
       if(!paperId)return
       const {data:p}=await supabase.from("question_papers").select("ocr_text,extracted_questions_html,paper_analysis!inner(status)").eq("id",paperId).eq("slug",decodeURIComponent(pathname.slice(11))).eq("status","approved").eq("paper_analysis.status","published").maybeSingle()
       const text=p?.extracted_questions_html?.replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/\s+/g," ").trim()||p?.ocr_text?.trim()
       if(!text||text.length<800)return
     }
     if(active&&run===version)setAllowed(key)
   }
   void check()
   window.addEventListener("mpc:consent-updated",check)
   window.addEventListener("focus",check)
   return ()=>{active=false;window.removeEventListener("mpc:consent-updated",check);window.removeEventListener("focus",check)}
 },[pathname,paperId,key])
 return key===allowed
}
