// Only extract phrases present in the paper. No inferred syllabus units or answers.
export function draft(p,syllabus){
 const source=(p.ocr_text?.trim()||p.extracted_questions_html?.replace(/<[^>]+>/g,' ')||'')
  .replace(/&amp;/g,'&').replace(/&times;/g,'×').replace(/&nbsp;/g,' ').trim()
 if(!source)return null
 const pattern=new Set(source.match(/\b(?:time|duration)\s*[:–-]?\s*\d+(?:[.:]\d+)?\s*(?:hours?|hrs?|minutes?|mins?)\b|\b(?:full\s*marks|max(?:imum)?\.?\s*marks|f\.?\s*m\.?)\s*[:–-]?\s*\d{1,3}\b|\b(?:group|section|part)\s*[-:( ]\s*(?:[A-H]|[IVX]+)\b/gi)||[])
 const units=(syllabus?.description||'').split('\n').filter(x=>/^\s*unit\s*[-: ]/i.test(x))
 const topics=[],mapping=[],notes=[]
 const starts=[...source.matchAll(/(?:^|\s)(?:Q(?:uestion)?\.?\s*)?(\d{1,2})[.):]\s+(?=\S)/gim)]
 for(const [i,start] of starts.entries()){
   const block=source.slice(start.index+start[0].length,starts[i+1]?.index??source.length)
   const parts=block.split(/(?:^|\s)(?=\(?[a-h]\)\s+)/i)
   for(const part of parts){
     const match=part.match(/\b(define|compare|distinguish|differentiate|explain|derive|describe|discuss|calculate|prove|state|what (?:is|are)|write (?:a |an )?(?:brief account|short notes?|note) on)\s+([^?;.\n[\]]{4,145})(?=[?.;\n[\]]|$)/i)
     if(!match)continue
     const label='Q'+start[1]+(part.match(/^\(?([a-h])\)/i)?.[1]||'')
     const concept=match[2].split(/\s+(?:OR|or)\s+\(?[a-h]\)/)[0].trim()
     if(!concept||/^(any|all|the following)\b/i.test(concept))continue
     topics.push(label+' · '+concept)
     const unit=units.find(x=>x.toLowerCase().includes(concept.toLowerCase()))
     if(unit)mapping.push(label+' · '+unit)
     const verb=match[1].toLowerCase()
     if(/compare|distinguish|differentiate/.test(verb))notes.push(label+' · Set up paired criteria for '+concept+'.')
     else if(/derive|prove/.test(verb))notes.push(label+' · List the starting assumptions needed to establish '+concept+'.')
     else if(verb==='calculate')notes.push(label+' · Identify the given quantities before computing '+concept+'.')
     else if(/diagram|cycle|structure|mechanism|algorithm|process/i.test(concept))notes.push(label+' · Sketch and label '+concept+' before writing the explanation.')
   }
 }
 return {paper_id:p.id,source_hash:p.source_hash,syllabus_id:syllabus?.id||null,status:'draft',
 overview:topics.length?p.subject_name+' ('+p.exam_year+') · '+topics.slice(0,2).join(' / '):'',
 exam_pattern:[...pattern].join('\n'),topics:[...new Set(topics)].join('\n'),unit_mapping:[...new Set(mapping)].join('\n'),preparation_notes:[...new Set(notes)].slice(0,3).join('\n')}
}
