import { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Settings, HeartHandshake, MessageSquare, Flag, Shield } from 'lucide-react';

const SystemSettings = lazy(() => import('./SystemSettings'));
const ManageDonations = lazy(() => import('./ManageDonations'));
const ManageContacts = lazy(() => import('./ManageContacts'));
const ManageReports = lazy(() => import('./ManageReports'));
const SecuritySettings = lazy(() => import('./SecuritySettings'));

type SettingsTab = 'general' | 'donations' | 'contacts' | 'reports' | 'security';

const TABS: { id: SettingsTab; label: string; icon: typeof Settings }[] = [
    { id: 'general', label: 'Site & Maintenance', icon: Settings },
    { id: 'donations', label: 'Donations', icon: HeartHandshake },
    { id: 'contacts', label: 'Messages', icon: MessageSquare },
    { id: 'reports', label: 'Paper Reports', icon: Flag },
    { id: 'security', label: 'Security & Admins', icon: Shield },
];

export default function AdminSettingsHub() {
    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get('tab') as SettingsTab | null;
    const activeTab: SettingsTab = TABS.some((t) => t.id === rawTab) ? (rawTab as SettingsTab) : 'general';

    const setTab = (tab: SettingsTab) => {
        setSearchParams({ tab }, { replace: true });
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                {TABS.map(({ id, label, icon: Icon }) => {
                    const isActive = activeTab === id;
                    return (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setTab(id)}
                            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                                isActive
                                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            <span>{label}</span>
                        </button>
                    );
                })}
            </div>

            <Suspense
                fallback={
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Loading settings…
                    </div>
                }
            >
                {activeTab === 'general' && <SystemSettings />}
                {activeTab === 'donations' && <ManageDonations />}
                {activeTab === 'contacts' && <ManageContacts />}
                {activeTab === 'reports' && <ManageReports />}
                {activeTab === 'security' && <SecuritySettings />}
            </Suspense>
        </div>
    );
}
