import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SiteLayout } from "@/components/Layout";
import { ToastProvider } from "@/components/Toast";
import About from "@/pages/About";
import AdminLayout from "@/pages/admin/AdminLayout";
import Dashboard from "@/pages/admin/Dashboard";
import ManageCategories from "@/pages/admin/ManageCategories";
import ManageColleges from "@/pages/admin/ManageColleges";
import CollegeDetailPage from "@/pages/admin/CollegeDetailPage";
import ManageContacts from "@/pages/admin/ManageContacts";
import ManageCourses from "@/pages/admin/ManageCourses";
import ManageDocs from "@/pages/admin/ManageDocs";
import ManageDonations from "@/pages/admin/ManageDonations";
import ManageExamTypes from "@/pages/admin/ManageExamTypes";
import ManageNotices from "@/pages/admin/ManageNotices";
import ManagePapers from "@/pages/admin/ManagePapers";
import AdminPaperQuestionsEditor from "@/pages/admin/AdminPaperQuestionsEditor";
import ManageReports from "@/pages/admin/ManageReports";
import ManageSemesters from "@/pages/admin/ManageSemesters";
import ManageStreams from "@/pages/admin/ManageStreams";
import ManageSubjects from "@/pages/admin/ManageSubjects";
import ManageSyllabus from "@/pages/admin/ManageSyllabus";
import PendingUploads from "@/pages/admin/PendingUploads";
import SecuritySettings from "@/pages/admin/SecuritySettings";
import SystemSettings from "@/pages/admin/SystemSettings";
import ResetPasswordPage from "@/pages/admin/ResetPasswordPage";
import Contact from "@/pages/Contact";
import CourseDetailPage from "@/pages/CourseDetailPage";
import Courses from "@/pages/Courses";
import DocsHome from "@/pages/docs/DocsHome";
import DocDetailPage from "@/pages/docs/DocDetailPage";
import Donate from "@/pages/Donate";
import Home from "@/pages/Home";
import NotFound from "@/pages/NotFound";
import PaperViewerPage from "@/pages/PaperViewerPage";
import Privacy from "@/pages/Privacy";
import QuestionBank from "@/pages/QuestionBank";
import QuestionPapersDirectory from "@/pages/QuestionPapersDirectory";
import SubjectsDirectory from "@/pages/SubjectsDirectory";
import YearsDirectory from "@/pages/YearsDirectory";
import Search from "@/pages/Search";
import Terms from "@/pages/Terms";
import Upload from "@/pages/Upload";
import CollegesDirectoryPage from "@/pages/CollegesDirectoryPage";
import CollegeLandingPage from "@/pages/CollegeLandingPage";
import DegreeTypePage from "@/pages/DegreeTypePage";
import StreamPage from "@/pages/StreamPage";
import CollegeCoursesPage from "@/pages/CollegeCoursesPage";
import CollegeCoursePage from "@/pages/CollegeCoursePage";
import SemesterPage from "@/pages/SemesterPage";
import SubjectPaperPage from "@/pages/SubjectPaperPage";
import SyllabusDirectoryPage from "@/pages/SyllabusDirectoryPage";
import CourseSyllabusPage from "@/pages/CourseSyllabusPage";
import UploadSyllabus from "@/pages/UploadSyllabus";
import { ADMIN_PATH_SEGMENT, ADMIN_RESET_PASSWORD_PATH } from "@/config/routes";
import { supabase } from "@/lib/supabase";

/**
 * Global Recovery Link & PASSWORD_RECOVERY Failsafe Interceptor
 * Intercepts password recovery redirects from Supabase Auth (e.g. hash tokens, PKCE code, or
 * onAuthStateChange PASSWORD_RECOVERY event) even if the user lands on "/" or another public page,
 * immediately redirecting to the dedicated Admin Reset Password page.
 */
function AuthRecoveryListener() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const isResetPage =
      location.pathname === ADMIN_RESET_PASSWORD_PATH ||
      location.pathname === "/admin/reset-password" ||
      location.pathname === "/reset-password" ||
      location.pathname === `/${ADMIN_PATH_SEGMENT}/reset-password`;

    // 1. Initial URL inspection failsafe:
    // If user lands anywhere other than reset-password, but URL contains recovery tokens
    const hash = window.location.hash || "";
    const search = window.location.search || "";
    const hasRecoveryParam =
      hash.includes("type=recovery") ||
      search.includes("type=recovery") ||
      search.includes("token_hash=") ||
      (hash.includes("access_token=") && hash.includes("type=recovery"));

    if (!isResetPage && hasRecoveryParam) {
      console.log("[AuthRecoveryListener] Recovery parameters detected in URL, routing to admin reset password");
      navigate(`${ADMIN_RESET_PASSWORD_PATH}${search}${hash}`, { replace: true });
    }

    // 2. Global Supabase auth state listener for PASSWORD_RECOVERY event
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        console.log("[AuthRecoveryListener] Intercepted Supabase PASSWORD_RECOVERY event");
        if (!isResetPage) {
          navigate(ADMIN_RESET_PASSWORD_PATH, { replace: true });
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [location.pathname, navigate]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthRecoveryListener />
      <ErrorBoundary>
        <ToastProvider>
          <Routes>
            {/* Dedicated Authentication & Administration Routes */}
            <Route path="admin/reset-password" element={<ResetPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route path={`${ADMIN_PATH_SEGMENT}/reset-password`} element={<ResetPasswordPage />} />
            <Route path={ADMIN_PATH_SEGMENT} element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="uploads" element={<PendingUploads />} />
              <Route path="questions" element={<ManagePapers />} />
              <Route path="papers/:id/questions" element={<AdminPaperQuestionsEditor />} />
              <Route path="questions/:id/questions" element={<AdminPaperQuestionsEditor />} />
              <Route path="syllabus" element={<ManageSyllabus />} />
              <Route path="notices" element={<ManageNotices />} />
              <Route path="docs" element={<ManageDocs />} />
              <Route path="colleges" element={<ManageColleges />} />
              <Route path="colleges/:collegeId" element={<CollegeDetailPage />} />
              <Route path="categories" element={<ManageCategories />} />
              <Route path="streams" element={<ManageStreams />} />
              <Route path="courses" element={<ManageCourses />} />
              <Route path="semesters" element={<ManageSemesters />} />
              <Route path="papers" element={<ManageSubjects />} />
              <Route path="exam-types" element={<ManageExamTypes />} />
              <Route path="donations" element={<ManageDonations />} />
              <Route path="contacts" element={<ManageContacts />} />
              <Route path="reports" element={<ManageReports />} />
              <Route path="security" element={<SecuritySettings />} />
              <Route path="settings" element={<SystemSettings />} />
            </Route>

            {/* Public Website Routes */}
            <Route element={<SiteLayout />}>
              <Route index element={<Home />} />
              <Route path="questions" element={<QuestionBank />} />
              <Route path="questions/:id" element={<PaperViewerPage />} />
              <Route path="paper/:id" element={<PaperViewerPage />} />
              <Route path="question-papers" element={<QuestionPapersDirectory />} />
              <Route path="question-papers/:year" element={<QuestionPapersDirectory />} />
              <Route path="question-papers/:year/:subject" element={<QuestionPapersDirectory />} />
              <Route path="subjects" element={<SubjectsDirectory />} />
              <Route path="subjects/:slug" element={<SubjectsDirectory />} />
              <Route path="years" element={<YearsDirectory />} />
              <Route path="years/:year" element={<YearsDirectory />} />
              <Route path="colleges" element={<CollegesDirectoryPage />} />
              <Route path="colleges/:collegeSlug" element={<CollegeLandingPage />} />
              <Route path="colleges/:collegeSlug/degrees/:degreeSlug" element={<DegreeTypePage />} />
              <Route path="colleges/:collegeSlug/degrees/:degreeSlug/streams/:streamSlug" element={<StreamPage />} />
              <Route path="colleges/:collegeSlug/streams/:streamSlug" element={<StreamPage />} />
              <Route path="colleges/:collegeSlug/courses" element={<CollegeCoursesPage />} />
              <Route path="colleges/:collegeSlug/courses/:courseSlug" element={<CollegeCoursePage />} />
              <Route path="colleges/:collegeSlug/courses/:courseSlug/semester/:semesterNumber" element={<SemesterPage />} />
              <Route path="colleges/:collegeSlug/courses/:courseSlug/semester/:semesterNumber/papers/:paperSlug" element={<SubjectPaperPage />} />
              <Route path="colleges/:collegeSlug/courses/:courseSlug/syllabus" element={<CourseSyllabusPage />} />
              <Route path="colleges/:collegeSlug/syllabus" element={<SyllabusDirectoryPage />} />
              <Route path="syllabus" element={<SyllabusDirectoryPage />} />
              <Route path="syllabus/upload" element={<UploadSyllabus />} />
              <Route path="courses" element={<Courses />} />
              <Route path="courses/:courseSlug" element={<CourseDetailPage />} />
              <Route path="courses/:courseSlug/syllabus" element={<CourseSyllabusPage />} />
              <Route path="search" element={<Search />} />
              <Route path="docs" element={<DocsHome />} />
              <Route path="docs/:sectionSlug" element={<DocDetailPage />} />
              <Route path="docs/:sectionSlug/:docSlug" element={<DocDetailPage />} />
              <Route path="upload" element={<Upload />} />
              <Route path="donate" element={<Donate />} />
              <Route path="about" element={<About />} />
              <Route path="contact" element={<Contact />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="terms" element={<Terms />} />
              {/* Probe traps: block public scanner bots on common admin URLs */}
              <Route path="admin" element={<NotFound />} />
              <Route path="admin/*" element={<NotFound />} />
              <Route path="dashboard" element={<NotFound />} />
              <Route path="dashboard/*" element={<NotFound />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ToastProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
