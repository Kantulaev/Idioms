import { Shuffle } from 'lucide-react';

export type ActiveTab = 'reader' | 'catalog' | 'vocab' | 'saved';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onRandomIdiom: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'reader', label: 'Чтение' },
  { id: 'catalog', label: 'Каталог' },
  { id: 'vocab', label: 'Словарь HSK' },
  { id: 'saved', label: 'Закладки' },
];

export function Header({ activeTab, onTabChange, onRandomIdiom }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 dark:border-zinc-800 bg-white/95 dark:bg-[#111214]/95 backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('reader')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded"
        >
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center w-6 h-6 text-[13px] font-editorial font-bold leading-none bg-[#991B1B] text-white rounded-[2px] select-none"
          >
            典
          </span>
          <span className="font-editorial text-lg font-semibold tracking-tight text-[#141413] dark:text-[#EDEDEB]">
            成语典藏
          </span>
        </button>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav
          aria-label="Основная навигация"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#141413] dark:text-white'
                    : 'text-stone-500 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1E3A8A] dark:bg-[#60A5FA]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onRandomIdiom}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white bg-[#1E3A8A] hover:bg-[#172E6E] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Случайный чэнъюй</span>
            <span className="sm:hidden">Случайный</span>
          </button>
        </div>
      </div>
    </header>
  );
}
