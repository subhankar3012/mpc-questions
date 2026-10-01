import { supabase } from '@/lib/supabase';
import type { College, Course, CourseType, ExamType, Semester, SubjectType } from '@/types';

/**
 * Fetch all active colleges
 */
export async function getColleges(): Promise<College[]> {
  const { data, error } = await supabase
    .from('colleges')
    .select('id, name, short_name, slug, description, is_active, created_at, updated_at')
    .eq('is_active', true)
    .order('name');

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    slug: row.slug,
    description: row.description,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/**
 * Fetch all active course types (UG, PG, B.Ed / ITEP, Professional, etc.)
 */
export async function getCourseTypes(): Promise<CourseType[]> {
  const { data, error } = await supabase
    .from('course_types')
    .select('id, name, slug, description, sort_order, is_active, created_at, updated_at')
    .eq('is_active', true)
    .order('sort_order');

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/**
 * Fetch all active subject types / disciplines (Arts, Science, Commerce, Computer Science, etc.)
 */
export async function getSubjectTypes(): Promise<SubjectType[]> {
  const { data, error } = await supabase
    .from('subject_types')
    .select('id, name, slug, description, sort_order, is_active, created_at, updated_at')
    .eq('is_active', true)
    .order('sort_order');

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/**
 * Fetch courses with optional filters (collegeId, courseTypeId, subjectTypeId)
 */
export async function getCourses(filters?: {
  collegeId?: string;
  courseTypeId?: string;
  subjectTypeId?: string;
}): Promise<Course[]> {
  let query = supabase
    .from('courses')
    .select(`
      id,
      college_id,
      course_type_id,
      subject_type_id,
      name,
      short_name,
      slug,
      description,
      duration_semesters,
      is_active,
      created_at,
      updated_at,
      course_types ( id, name, slug ),
      subject_types ( id, name, slug )
    `)
    .eq('is_active', true)
    .order('name');

  if (filters?.collegeId) query = query.eq('college_id', filters.collegeId);
  if (filters?.courseTypeId) query = query.eq('course_type_id', filters.courseTypeId);
  if (filters?.subjectTypeId) query = query.eq('subject_type_id', filters.subjectTypeId);

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((row: any) => ({
    id: row.id,
    collegeId: row.college_id,
    courseTypeId: row.course_type_id,
    subjectTypeId: row.subject_type_id,
    name: row.name,
    shortName: row.short_name,
    slug: row.slug,
    description: row.description,
    durationSemesters: row.duration_semesters,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    courseType: row.course_types,
    subjectType: row.subject_types,
  }));
}

/**
 * Fetch semesters belonging to a specific course
 */
export async function getSemestersByCourse(courseId: string): Promise<Semester[]> {
  const { data, error } = await supabase
    .from('semesters')
    .select('id, course_id, semester_number, name, sort_order, is_active, created_at, updated_at')
    .eq('course_id', courseId)
    .eq('is_active', true)
    .order('semester_number');

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    courseId: row.course_id,
    semesterNumber: row.semester_number,
    name: row.name,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/**
 * Fetch supported exam types (Regular, Back, Mid, Practical, Internal, Other)
 */
export async function getExamTypes(): Promise<ExamType[]> {
  const { data, error } = await supabase
    .from('exam_types')
    .select('id, name, slug, description, sort_order, is_active')
    .eq('is_active', true)
    .order('sort_order');

  if (error) throw error;
  return (data || []).map((row) => row.name as ExamType);
}
