import { ActiveTab } from '../types';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onNewDraft: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'storefront', label: 'Storefront' },
  { id: 'studio', label: 'CV Studio' },
  { id: 'scripts', label: 'Scripts' },
  { id: 'orders', label: 'Orders' },
];

export function Header({ activeTab, onSelectTab, onNewDraft }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('storefront')}
          className="font-display text-xl font-extrabold tracking-tight text-navy whitespace-nowrap shrink-0 cursor-pointer"
        >
          Next<span className="text-tealbrand-dark">Draft</span>
        </button>

        {/* Zone 2: Clean Typography Navigation Links */}
        <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-navy font-semibold'
                    : 'text-slate-600 hover:text-navy'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-tealbrand rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="hidden sm:flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewDraft}
            className="px-4 py-2 text-xs font-semibold text-white bg-navy hover:bg-navy-light rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Draft
          </button>
        </div>
      </div>
    </header>
  );
}
