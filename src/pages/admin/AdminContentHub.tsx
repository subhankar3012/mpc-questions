import { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Bell, FileText } from 'lucide-react';

const ManageSyllabus = lazy(() => import('./ManageSyllabus'));
const ManageNotices = lazy(() => import('./ManageNotices'));
const ManageDocs = lazy(() => import('./ManageDocs'));

type ContentTab = 'syllabus' | 'notices' | 'docs';

const TABS: { id: ContentTab; label: string; icon: typeof BookOpen }[] = [
    { id: 'syllabus', label: 'Syllabus', icon: BookOpen },
    { id: 'notices', label: 'Notices & Announcements', icon: Bell },
    { id: 'docs', label: 'Documentation', icon: FileText },
];

export default function AdminContentHub() {
    const [searchParams, setSearchParams] = useSearchParams();
    const rawTab = searchParams.get('tab') as ContentTab | null;
    const activeTab: ContentTab = TABS.some((t) => t.id === rawTab) ? (rawTab as ContentTab) : 'syllabus';

    const setTab = (tab: ContentTab) => {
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
                        Loading workspace…
                    </div>
                }
            >
                {activeTab === 'syllabus' && <ManageSyllabus />}
                {activeTab === 'notices' && <ManageNotices />}
                {activeTab === 'docs' && <ManageDocs />}
            </Suspense>
        </div>
    );
}
