import { Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SiteLayout } from "@/components/Layout";
import { NetworkStatusBanner } from "@/components/NetworkStatusBanner";
import { RouteProgressBar } from "@/components/RouteProgressBar";
import { ScrollManager } from "@/components/ScrollManager";
import { PageRouteSkeleton } from "@/components/Skeletons";
import { ToastProvider } from "@/components/Toast";
import Home from "@/pages/Home";
import NotFound from "@/pages/NotFound";
import QuestionBank from "@/pages/QuestionBank";
import { ADMIN_BASE_PATH, ADMIN_PATH_SEGMENT, ADMIN_RESET_PASSWORD_PATH } from "@/config/routes";
import { supabase } from "@/lib/supabase";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Code-split heavy public pages with stale-chunk reload recovery
const PaperViewerPage = lazyWithRetry(() => import("@/pages/PaperViewerPage"));
const SyllabusDirectoryPage = lazyWithRetry(() => import("@/pages/SyllabusDirectoryPage"));
const CourseSyllabusPage = lazyWithRetry(() => import("@/pages/CourseSyllabusPage"));
const Upload = lazyWithRetry(() => import("@/pages/Upload"));
const UploadSyllabus = lazyWithRetry(() => import("@/pages/UploadSyllabus"));
const DocsHome = lazyWithRetry(() => import("@/pages/docs/DocsHome"));
const DocDetailPage = lazyWithRetry(() => import("@/pages/docs/DocDetailPage"));
const ArchivePage=lazyWithRetry(()=>import("@/pages/ArchivePage"));
const About = lazyWithRetry(() => import("@/pages/About"));
const ArticlesPage = lazyWithRetry(() => import("@/pages/ArticlesPage"));
const ArticleDetailPage = lazyWithRetry(() => import("@/pages/ArticleDetailPage"));
const CgpaCalculatorPage = lazyWithRetry(() => import("@/pages/CgpaCalculatorPage"));
const Donate = lazyWithRetry(() => import("@/pages/Donate"));
const Contact = lazyWithRetry(() => import("@/pages/Contact"));
const Privacy = lazyWithRetry(() => import("@/pages/Privacy"));
const Terms = lazyWithRetry(() => import("@/pages/Terms"));

// Code-split ALL Admin Command Center routes completely out of the public bundle
const AdminLayout = lazyWithRetry(() => import("@/pages/admin/AdminLayout"));
const Dashboard = lazyWithRetry(() => import("@/pages/admin/Dashboard"));
const PendingUploads = lazyWithRetry(() => import("@/pages/admin/PendingUploads"));
const ManagePapers = lazyWithRetry(() => import("@/pages/admin/ManagePapers"));
const OcrMonitorPage = lazyWithRetry(() => import("@/pages/admin/OcrMonitorPage"));
const SyllabusMonitorPage = lazyWithRetry(() => import("@/pages/admin/SyllabusMonitorPage"));
const AdminPaperQuestionsEditor = lazyWithRetry(() => import("@/pages/admin/AdminPaperQuestionsEditor"));
const ManageDepartments = lazyWithRetry(() => import("@/pages/admin/ManageDepartments"));
const AdminContentHub = lazyWithRetry(() => import("@/pages/admin/AdminContentHub"));
const AdminSettingsHub = lazyWithRetry(() => import("@/pages/admin/AdminSettingsHub"));
const ResetPasswordPage = lazyWithRetry(() => import("@/pages/admin/ResetPasswordPage"));

function RouteFallback() {
  return (
    <>
      <RouteProgressBar active />
      <PageRouteSkeleton />
    </>
  );
}

function LegacyPaperRedirect() {
  const { id = "" } = useParams();
  return <Navigate to={id ? `/questions/${encodeURIComponent(id)}` : "/questions"} replace />;
}

function LegacyCourseRedirect() {
  const { courseSlug = "" } = useParams();
  return (
    <Navigate
      to={courseSlug ? `/questions?course=${encodeURIComponent(courseSlug)}` : "/questions"}
      replace
    />
  );
}

function LegacyCourseSyllabusRedirect() {
  const { courseSlug = "" } = useParams();
  return (
    <Navigate
      to={courseSlug ? `/syllabus/${encodeURIComponent(courseSlug)}` : "/syllabus"}
      replace
    />
  );
}

function LegacySearchRedirect() {
  const location = useLocation();
  return <Navigate to={`/questions${location.search}`} replace />;
}

function AuthRecoveryListener() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const isResetPage =
      location.pathname === ADMIN_RESET_PASSWORD_PATH ||
      location.pathname === "/admin/reset-password" ||
      location.pathname === "/reset-password" ||
      location.pathname === `/${ADMIN_PATH_SEGMENT}/reset-password`;

    const hash = window.location.hash || "";
    const search = window.location.search || "";
    const hasRecoveryParam =
      hash.includes("type=recovery") ||
      search.includes("type=recovery") ||
      search.includes("token_hash=") ||
      (hash.includes("access_token=") && hash.includes("type=recovery"));

    if (!isResetPage && hasRecoveryParam) {
      navigate(`${ADMIN_RESET_PASSWORD_PATH}${search}${hash}`, { replace: true });
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && !isResetPage) {
        navigate(ADMIN_RESET_PASSWORD_PATH, { replace: true });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [location.pathname, navigate]);

  return null;
}

function AdminRouteTree() {
  return (
    <Route element={<AdminLayout />}>
      <Route index element={<Dashboard />} />
      <Route path="uploads" element={<PendingUploads />} />
      <Route path="questions" element={<Navigate to={`${ADMIN_BASE_PATH}/papers`} replace />} />
      <Route path="papers/:id/questions" element={<AdminPaperQuestionsEditor />} />
      <Route path="questions/:id/questions" element={<AdminPaperQuestionsEditor />} />
      <Route path="content" element={<AdminContentHub />} />
      <Route path="syllabus" element={<Navigate to={`${ADMIN_BASE_PATH}/content?tab=syllabus`} replace />} />
      <Route path="notices" element={<Navigate to={`${ADMIN_BASE_PATH}/content?tab=notices`} replace />} />
      <Route path="docs" element={<Navigate to={`${ADMIN_BASE_PATH}/content?tab=docs`} replace />} />
      <Route path="papers" element={<ManagePapers />} />
      <Route path="ocr-logs" element={<OcrMonitorPage />} />
      <Route path="syllabus-logs" element={<SyllabusMonitorPage />} />
      <Route path="departments" element={<ManageDepartments />} />
      <Route path="colleges/*" element={<Navigate to={`${ADMIN_BASE_PATH}/departments`} replace />} />
      <Route path="categories" element={<Navigate to={`${ADMIN_BASE_PATH}/departments`} replace />} />
      <Route path="streams" element={<Navigate to={`${ADMIN_BASE_PATH}/departments`} replace />} />
      <Route path="courses" element={<Navigate to={`${ADMIN_BASE_PATH}/departments`} replace />} />
      <Route path="semesters" element={<Navigate to={`${ADMIN_BASE_PATH}/departments`} replace />} />
      <Route path="exam-types" element={<Navigate to={`${ADMIN_BASE_PATH}/departments`} replace />} />
      <Route path="settings" element={<AdminSettingsHub />} />
      <Route path="donations" element={<Navigate to={`${ADMIN_BASE_PATH}/settings?tab=donations`} replace />} />
      <Route path="contacts" element={<Navigate to={`${ADMIN_BASE_PATH}/settings?tab=contacts`} replace />} />
      <Route path="reports" element={<Navigate to={`${ADMIN_BASE_PATH}/settings?tab=reports`} replace />} />
      <Route path="security" element={<Navigate to={`${ADMIN_BASE_PATH}/settings?tab=security`} replace />} />
    </Route>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[var(--z-toast)] focus:rounded-[8px] focus:border focus:border-[#D9DEE5] focus:bg-white focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#081C2C] focus:shadow-md focus:ring-2 focus:ring-[#2563EB]"
      >
        Skip to main content
      </a>
      <ScrollManager />
      <RouteProgressBar />
      <AuthRecoveryListener />
      <ErrorBoundary>
        <ToastProvider>
          <NetworkStatusBanner />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Admin Reset & Lazy Admin Command Center */}
              <Route path="admin/reset-password" element={<ResetPasswordPage />} />
              <Route path="reset-password" element={<ResetPasswordPage />} />
              {ADMIN_PATH_SEGMENT !== "admin" && (
                <Route path={`${ADMIN_PATH_SEGMENT}/reset-password`} element={<ResetPasswordPage />} />
              )}

              <Route path={ADMIN_PATH_SEGMENT}>{AdminRouteTree()}</Route>
              {ADMIN_PATH_SEGMENT !== "admin" && (
                <Route path="admin/*" element={<Navigate to={ADMIN_BASE_PATH} replace />} />
              )}

              {/* Canonical Public Website Routes (Single Institution: MPC Autonomous College, Baripada) */}
              <Route element={<SiteLayout />}>
                <Route index element={<Home />} />
                <Route path="questions" element={<QuestionBank />} />
                <Route path="questions/:slug" element={<PaperViewerPage />} />
                <Route path="syllabus" element={<SyllabusDirectoryPage />} />
                <Route path="syllabus/upload" element={<UploadSyllabus />} />
                <Route path="syllabus/:slug" element={<CourseSyllabusPage />} />
                <Route path="upload" element={<Upload />} />
                <Route path="copyright" element={<ArchivePage />} />
                <Route path="editorial-policy" element={<ArchivePage />} />
                <Route path="courses/:dept/:semester" element={<ArchivePage />} />
                <Route path="about" element={<About />} />
                <Route path="articles" element={<ArticlesPage />} />
                <Route path="articles/mpc-college-fee-structure-2026-27-regular-self-financing" element={<Navigate to="/articles/mpc-college-fee-structure-2027-28-regular-self-financing" replace />} />
                <Route path="articles/mpc-college-courses-sanctioned-seat-matrix-2026-27" element={<Navigate to="/articles/mpc-college-courses-sanctioned-seat-matrix-2027-28" replace />} />
                <Route path="articles/:slug" element={<ArticleDetailPage />} />
                <Route path="article" element={<Navigate to="/articles" replace />} />
                <Route path="cgpa-calculator" element={<CgpaCalculatorPage />} />
                <Route path="sgpa-calculator" element={<Navigate to="/cgpa-calculator" replace />} />
                <Route path="docs" element={<DocsHome />} />
                <Route path="docs/:slug" element={<DocDetailPage />} />
                <Route path="docs/:sectionSlug/:docSlug" element={<DocDetailPage />} />
                <Route path="donate" element={<Donate />} />
                <Route path="contact" element={<Contact />} />
                <Route path="privacy" element={<Privacy />} />
                <Route path="terms" element={<Terms />} />

                {/* Clean Canonical Redirects for Legacy URLs */}
                <Route path="paper/:id" element={<LegacyPaperRedirect />} />
                <Route path="papers/*" element={<Navigate to="/questions" replace />} />
                <Route path="departments/*" element={<Navigate to="/questions" replace />} />
                <Route path="courses/:courseSlug/syllabus" element={<LegacyCourseSyllabusRedirect />} />
                <Route path="courses/:courseSlug" element={<LegacyCourseRedirect />} />
                <Route path="courses" element={<Navigate to="/questions" replace />} />
                <Route path="search" element={<LegacySearchRedirect />} />
                <Route path="question-papers/*" element={<Navigate to="/questions" replace />} />
                <Route path="subjects/*" element={<Navigate to="/questions" replace />} />
                <Route path="years/*" element={<Navigate to="/questions" replace />} />
                <Route path="colleges/:collegeSlug/syllabus" element={<Navigate to="/syllabus" replace />} />
                <Route path="colleges/*" element={<Navigate to="/questions" replace />} />

                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </ToastProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
