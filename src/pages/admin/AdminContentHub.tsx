import { resolveAdminPage } from "./adminRouteRegistry";
import { Suspense, lazy } from 'react';
import { useLocation } from 'react-router-dom';

const ManageSyllabus = lazy(() => import('./ManageSyllabus'));
const ManageNotices = lazy(() => import('./ManageNotices'));
const ManageDocs = lazy(() => import('./ManageDocs'));

const Review=lazy(()=>import('./Review'));
export default function AdminContentHub() {
    const { pathname, search } = useLocation();
    const activeTab = resolveAdminPage(pathname, search).item.id;
    return (
        <div className="space-y-6">
            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Loading workspace…
                    </div>
                }
            >
                {activeTab === 'syllabus' && <ManageSyllabus />}
                {activeTab === 'notices' && <ManageNotices />}
                {activeTab==='review' && <Review/>}
                {activeTab === 'docs' && <ManageDocs />}
            </Suspense>
        </div>
    );
}
