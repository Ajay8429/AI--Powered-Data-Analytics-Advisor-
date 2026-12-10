import {
  Activity,
  AlertTriangle,
  BarChart2,
  Briefcase,
  Cpu,
  FileSpreadsheet,
  FileText,
  Layers,
  LayoutDashboard,
  ShieldAlert,
  Table2,
  Target,
  X,
} from 'lucide-react';
import type { DashboardSection, DatasetProfile } from '../types';

interface SidebarProps {
  activeSection: DashboardSection;
  profile: DatasetProfile;
  hasAnalysis: boolean;
  isAnalyzing: boolean;
  mobileOpen: boolean;
  onSelectSection: (section: DashboardSection) => void;
  onCloseMobile: () => void;
}

const NAV_ITEMS: ReadonlyArray<{
  id: DashboardSection;
  label: string;
  group: 'local' | 'ai';
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', group: 'local', icon: LayoutDashboard },
  { id: 'preview', label: 'Data Preview', group: 'local', icon: Table2 },
  { id: 'profile', label: 'Data Profile', group: 'local', icon: BarChart2 },
  { id: 'quality', label: 'Data Quality', group: 'local', icon: AlertTriangle },
  { id: 'objectives', label: 'AI Objectives', group: 'ai', icon: Target },
  { id: 'algorithms', label: 'Algorithms', group: 'ai', icon: Cpu },
  {
    id: 'statistics',
    label: 'Statistical Techniques',
    group: 'ai',
    icon: Activity,
  },
  { id: 'preprocessing', label: 'Preprocessing', group: 'ai', icon: Layers },
  { id: 'business', label: 'Business Insights', group: 'ai', icon: Briefcase },
  { id: 'limitations', label: 'Limitations', group: 'ai', icon: ShieldAlert },
  { id: 'report', label: 'Report', group: 'ai', icon: FileText },
];

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function Sidebar({
  activeSection,
  profile,
  hasAnalysis,
  isAnalyzing,
  mobileOpen,
  onSelectSection,
  onCloseMobile,
}: SidebarProps) {
  const localItems = NAV_ITEMS.filter((i) => i.group === 'local');
  const aiItems = NAV_ITEMS.filter((i) => i.group === 'ai');

  const renderContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-[256px]">
      {/* Dataset summary box */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet
              className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400 shrink-0"
              aria-hidden="true"
            />
            <span
              className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate"
              title={profile.fileName}
            >
              {profile.fileName}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {profile.totalRows.toLocaleString()} rows · {profile.totalColumns} cols ·{' '}
          {formatBytes(profile.fileSizeBytes)}
        </div>
      </div>

      {/* Navigation sections */}
      <nav aria-label="Analytics sections" className="flex-1 overflow-y-auto p-3 space-y-5">
        <div>
          <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Local Dataset Diagnostics
          </div>
          <ul className="space-y-0.5">
            {localItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      onCloseMobile();
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#1e3a8a] text-white dark:bg-[#1e3a8a]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <div className="px-3 mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            <span>Gemini AI Advisory</span>
            {isAnalyzing && (
              <span className="text-[#6d28d9] dark:text-purple-400 font-normal">
                Running...
              </span>
            )}
          </div>
          <ul className="space-y-0.5">
            {aiItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      onCloseMobile();
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#6d28d9] text-white dark:bg-[#6d28d9]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                    {item.id === 'report' && !hasAnalysis && (
                      <span className="ml-auto text-[10px] text-slate-400 dark:text-slate-500">
                        Local
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="no-print hidden lg:block shrink-0">{renderContent()}</aside>

      {/* Mobile collapsible drawer */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex bg-slate-950/50 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <aside onClick={(e) => e.stopPropagation()} className="h-full">
            {renderContent()}
          </aside>
        </div>
      )}
    </>
  );
}
