import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://wkrdiyrtylwyhuhumcik.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg'
);

async function list() {
  const { data: papers, error } = await supabase
    .from('question_papers')
    .select('id, title, year, exam_type, paper_code, semester, courses(name, short_name), papers(name, short_tag), paper_images(id, page_number, storage_key)')
    .is('extracted_questions_html', null)
    .order('year', { ascending: false });

  if (error) {
    console.error(error);
    return;
  }

  papers.forEach((p, idx) => {
    const course = p.courses?.short_name || p.courses?.name || 'Course';
    const paper = p.papers?.name || p.title;
    const pages = p.paper_images?.length || 0;
    console.log(`${idx + 1}. [${p.id}] ${course} Sem ${p.semester} - ${paper} (${p.paper_code || ''}) [${pages} pages]`);
  });
}
list();
