import {createClient} from '@supabase/supabase-js'
export async function missing(db){
 const rows=[]
 for(let offset=0;;offset+=250){
 const {data,error}=await db.from('question_papers').select('id,slug,updated_at,ocr_status,extracted_questions_html,ocr_text,paper_images(storage_key,page_number)').eq('status','approved').order('id').range(offset,offset+249)
 if(error)throw Error('Read failed: '+error.code)
 rows.push(...data.filter(p=>!p.extracted_questions_html&&!p.ocr_text&&p.ocr_status!=='admin_verified'))
 if(data.length<250)return rows
 }
}
if(process.argv[1]?.endsWith('list-unextracted.mjs')){
 const db=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_ANON_KEY)
 console.table((await missing(db)).map(p=>({slug:p.slug,pages:p.paper_images.length})))
}
