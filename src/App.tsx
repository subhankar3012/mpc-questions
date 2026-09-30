import { HashRouter, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SiteLayout } from "@/components/Layout";
import { ToastProvider } from "@/components/Toast";
import About from "@/pages/About";
import AdminLayout from "@/pages/admin/AdminLayout";
import Categories from "@/pages/admin/Categories";
import Dashboard from "@/pages/admin/Dashboard";
import ManagePapers from "@/pages/admin/ManagePapers";
import PendingUploads from "@/pages/admin/PendingUploads";
import Contact from "@/pages/Contact";
import Courses from "@/pages/Courses";
import Donate from "@/pages/Donate";
import Home from "@/pages/Home";
import NotFound from "@/pages/NotFound";
import PaperViewerPage from "@/pages/PaperViewerPage";
import QuestionBank from "@/pages/QuestionBank";
import Search from "@/pages/Search";
import Upload from "@/pages/Upload";

export default function App() {
  return (
    <HashRouter>
      <ErrorBoundary>
        <ToastProvider>
          <Routes>
            <Route element={<SiteLayout />}>
            <Route index element={<Home />} />
            <Route path="questions" element={<QuestionBank />} />
            <Route path="questions/:id" element={<PaperViewerPage />} />
            <Route path="courses" element={<Courses />} />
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
            <Route path="papers" element={<ManagePapers />} />
            <Route path="categories" element={<Categories />} />
          </Route>
        </Routes>
      </ToastProvider>
    </ErrorBoundary>
  </HashRouter>
);
}
