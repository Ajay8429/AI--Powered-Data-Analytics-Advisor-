import { Menu } from 'lucide-react';

interface HeaderProps {
  hasDataset: boolean;
  activeSectionLabel: string;
  onToggleMobileMenu: () => void;
  onBrandClick: () => void;
  onPrimaryAction: () => void;
}

export function Header({
  hasDataset,
  activeSectionLabel,
  onToggleMobileMenu,
  onBrandClick,
  onPrimaryAction,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
      <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
        {/* Zone 1: Brand wordmark + mobile sidebar toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {hasDataset && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              aria-label="Open navigation sidebar"
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onBrandClick}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
          >
            AI-Powered Data Analytics Advisor
          </button>
        </div>

        {/* Zone 2: Contextual section breadcrumb */}
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
          <span>Workspace</span>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {hasDataset ? activeSectionLabel : 'Upload Dataset'}
          </span>
        </div>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1e3a8a] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3a8a]"
          >
            {hasDataset ? 'Replace Dataset' : 'Load Sample Dataset'}
          </button>
        </div>
      </div>
    </header>
  );
}
