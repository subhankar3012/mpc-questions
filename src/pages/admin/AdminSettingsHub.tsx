import { resolveAdminPage } from "./adminRouteRegistry";
import { Suspense, lazy } from 'react';
import { useLocation } from 'react-router-dom';

const SystemSettings = lazy(() => import('./SystemSettings'));
const ManageDonations = lazy(() => import('./ManageDonations'));
const ManageContacts = lazy(() => import('./ManageContacts'));
const ManageReports = lazy(() => import('./ManageReports'));
const SecuritySettings = lazy(() => import('./SecuritySettings'));

export default function AdminSettingsHub() {
    const { pathname, search } = useLocation();
    const activeTab = resolveAdminPage(pathname, search).item.id;
    return (
        <div className="space-y-6">
            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Loading settings…
                    </div>
                }
            >
                {activeTab === 'general' && <SystemSettings />}
                {(activeTab === 'donations' || activeTab === 'submissions') &&
                    <ManageDonations submissionsOnly={activeTab === 'submissions'} />}
                {activeTab === 'contacts' && <ManageContacts />}
                {activeTab === 'reports' && <ManageReports />}
                {activeTab === 'security' && <SecuritySettings />}
            </Suspense>
        </div>
    );
}
