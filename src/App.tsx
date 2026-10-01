import { useEffect } from "react";
import { BrowserRouter, HashRouter, Route, Routes, useNavigate } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SiteLayout } from "@/components/Layout";
import { ToastProvider } from "@/components/Toast";
import About from "@/pages/About";
import AdminLayout from "@/pages/admin/AdminLayout";
import Dashboard from "@/pages/admin/Dashboard";
import ManageCategories from "@/pages/admin/ManageCategories";
import ManageColleges from "@/pages/admin/ManageColleges";
import ManageCourses from "@/pages/admin/ManageCourses";
import ManageDonations from "@/pages/admin/ManageDonations";
import ManageExamTypes from "@/pages/admin/ManageExamTypes";
import ManagePapers from "@/pages/admin/ManagePapers";
import ManageReports from "@/pages/admin/ManageReports";
import ManageSemesters from "@/pages/admin/ManageSemesters";
import ManageStreams from "@/pages/admin/ManageStreams";
import ManageSubjects from "@/pages/admin/ManageSubjects";
import PendingUploads from "@/pages/admin/PendingUploads";
import Contact from "@/pages/Contact";
import CourseDetailPage from "@/pages/CourseDetailPage";
import Courses from "@/pages/Courses";
import Donate from "@/pages/Donate";
import Home from "@/pages/Home";
import NotFound from "@/pages/NotFound";
import PaperViewerPage from "@/pages/PaperViewerPage";
import QuestionBank from "@/pages/QuestionBank";
import Search from "@/pages/Search";
import Upload from "@/pages/Upload";

/**
 * Handles seamless backward compatibility for legacy hash URLs (e.g. `/#/questions/:id` or `/#/courses`).
 * When detected on a web server, automatically converts the URL to clean path without reload.
 */
function LegacyHashRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.startsWith("#/")) {
      const cleanPath = window.location.hash.slice(1);
      try {
        window.history.replaceState(null, "", cleanPath);
        navigate(cleanPath, { replace: true });
      } catch {
        // Fallback for sandboxed environments
      }
    }
  }, [navigate]);

  return null;
}

export default function App() {
  // Use HashRouter when opened directly as a file (file:///), otherwise use modern clean BrowserRouter.
  const isFileProtocol = typeof window !== "undefined" && window.location.protocol === "file:";
  const Router = isFileProtocol ? HashRouter : BrowserRouter;

  return (
    <Router>
      <LegacyHashRedirect />
      <ErrorBoundary>
        <ToastProvider>
          <Routes>
            <Route element={<SiteLayout />}>
              <Route index element={<Home />} />
              <Route path="questions" element={<QuestionBank />} />
              <Route path="questions/:id" element={<PaperViewerPage />} />
              <Route path="paper/:id" element={<PaperViewerPage />} />
              <Route path="courses" element={<Courses />} />
              <Route path="courses/:courseSlug" element={<CourseDetailPage />} />
              <Route path="search" element={<Search />} />
              <Route path="upload" element={<Upload />} />
              <Route path="donate" element={<Donate />} />
              <Route path="about" element={<About />} />
              <Route path="contact" element={<Contact />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="uploads" element={<PendingUploads />} />
              <Route path="questions" element={<ManagePapers />} />
              <Route path="colleges" element={<ManageColleges />} />
              <Route path="categories" element={<ManageCategories />} />
              <Route path="streams" element={<ManageStreams />} />
              <Route path="courses" element={<ManageCourses />} />
              <Route path="semesters" element={<ManageSemesters />} />
              <Route path="papers" element={<ManageSubjects />} />
              <Route path="exam-types" element={<ManageExamTypes />} />
              <Route path="donations" element={<ManageDonations />} />
              <Route path="reports" element={<ManageReports />} />
            </Route>
          </Routes>
        </ToastProvider>
      </ErrorBoundary>
    </Router>
  );
}
