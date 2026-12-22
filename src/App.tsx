import { useEffect, useState } from 'react';
import type { ArchiveStats, IdiomSummary } from './types';
import {
  loadLastId,
  loadLearnedIds,
  loadReaderPrefs,
  loadSavedIds,
  saveLastId,
  saveLearnedIds,
  saveReaderPrefs,
  saveSavedIds,
  type ReaderPrefs,
} from './utils/storage';
import { CatalogView } from './components/CatalogView';
import { ReaderView } from './components/ReaderView';
import { FlashcardsView } from './components/FlashcardsView';
import { CollectionView } from './components/CollectionView';
import { TranslateView } from './components/TranslateView';

type View = 'catalog' | 'reader' | 'flashcards' | 'collection' | 'translate';

export function App() {
  const [view, setView] = useState<View>('catalog');
  const [activeId, setActiveId] = useState<number>(() => loadLastId());
  const [flashcardDeck, setFlashcardDeck] = useState<'all' | 'saved'>('all');
  const [stats, setStats] = useState<ArchiveStats | null>(null);
  const [savedIds, setSavedIds] = useState<Set<number>>(() => new Set(loadSavedIds()));
  const [learnedIds, setLearnedIds] = useState<Set<number>>(() => new Set(loadLearnedIds()));
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs());

  const reloadStats = () => {
    fetch('/api/stats')
      .then((res) => (res.ok ? (res.json() as Promise<ArchiveStats>) : null))
      .then((payload) => {
        if (payload) setStats(payload);
      })
      .catch(() => {
        // Non-fatal stats error
      });
  };

  useEffect(() => {
    reloadStats();
  }, []);

  const openIdiom = (id: number) => {
    setActiveId(id);
    saveLastId(id);
    setView('reader');
  };

  const openRandom = () => {
    fetch('/api/idioms/random')
      .then((res) => res.json() as Promise<IdiomSummary>)
      .then((item) => {
        if (item && typeof item.id === 'number') {
          openIdiom(item.id);
        }
      })
      .catch(() => {
        // Ignore transient network errors
      });
  };

  const toggleSaved = (id: number) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveSavedIds([...next]);
      return next;
    });
  };

  const toggleLearned = (id: number) => {
    setLearnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveLearnedIds([...next]);
      return next;
    });
  };

  const markLearned = (id: number) => {
    setLearnedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveLearnedIds([...next]);
      return next;
    });
  };

  const updatePrefs = (patch: Partial<ReaderPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveReaderPrefs(next);
      return next;
    });
  };

  const navItems: { id: View; label: string }[] = [
    { id: 'catalog', label: 'Каталог' },
    { id: 'reader', label: 'Чтение' },
    { id: 'flashcards', label: 'Карточки' },
    { id: 'collection', label: 'Избранное' },
    { id: 'translate', label: 'Перевод EN' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-paper)] text-[var(--color-ink)]">
      <header className="sticky top-0 z-30 border-b border-[var(--color-rule)] bg-[var(--color-paper)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between gap-8 px-6 md:px-10">
          <button
            type="button"
            onClick={() => setView('catalog')}
            className="whitespace-nowrap shrink-0 font-serif text-lg font-semibold tracking-tight text-[var(--color-ink)] transition-colors hover:text-[var(--color-seal)]"
          >
            Чэнъюй
          </button>

          <nav
            aria-label="Основная навигация"
            className="flex items-center gap-5 overflow-x-auto sm:gap-7"
          >
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'flashcards') setFlashcardDeck('all');
                    setView(item.id);
                    window.scrollTo({ top: 0 });
                  }}
                  className={`whitespace-nowrap shrink-0 border-b py-1 text-sm transition-colors ${
                    active
                      ? 'border-[var(--color-seal)] font-medium text-[var(--color-ink)]'
                      : 'border-transparent text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={openRandom}
            className="hidden whitespace-nowrap shrink-0 bg-[var(--color-seal)] px-4 py-1.5 text-sm text-[var(--color-paper)] transition-colors hover:bg-[var(--color-seal-hover)] sm:inline-flex"
          >
            Случайный
          </button>
        </div>
      </header>

      <main className="flex-1">
        {view === 'catalog' && (
          <CatalogView
            stats={stats}
            savedIds={savedIds}
            learnedIds={learnedIds}
            onOpenIdiom={openIdiom}
            onToggleSaved={toggleSaved}
          />
        )}

        {view === 'reader' && (
          <ReaderView
            idiomId={activeId}
            prefs={prefs}
            savedIds={savedIds}
            learnedIds={learnedIds}
            onUpdatePrefs={updatePrefs}
            onSelectIdiom={openIdiom}
            onBackToCatalog={() => setView('catalog')}
            onToggleSaved={toggleSaved}
            onToggleLearned={toggleLearned}
          />
        )}

        {view === 'flashcards' && (
          <FlashcardsView
            savedIds={savedIds}
            learnedIds={learnedIds}
            initialDeck={flashcardDeck}
            onOpenIdiom={openIdiom}
            onToggleSaved={toggleSaved}
            onMarkLearned={markLearned}
          />
        )}

        {view === 'collection' && (
          <CollectionView
            savedIds={savedIds}
            learnedIds={learnedIds}
            onOpenIdiom={openIdiom}
            onToggleSaved={toggleSaved}
            onToggleLearned={toggleLearned}
            onStudySaved={() => {
              setFlashcardDeck('saved');
              setView('flashcards');
            }}
            onBrowseCatalog={() => setView('catalog')}
          />
        )}

        {view === 'translate' && (
          <TranslateView onOpenIdiom={openIdiom} onStatsChanged={reloadStats} />
        )}
      </main>

      <footer className="border-t border-[var(--color-rule)] bg-[var(--color-paper)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[var(--color-ink-muted)] md:px-10">
          <span className="font-mono tabular-nums">
            {stats ? `${stats.total} записей из архива idioms/` : 'Архив китайских идиом'}
          </span>
          <button
            type="button"
            onClick={openRandom}
            className="whitespace-nowrap text-[var(--color-ink-soft)] underline underline-offset-4 transition-colors hover:text-[var(--color-seal)]"
          >
            Открыть случайный чэнъюй
          </button>
        </div>
      </footer>
    </div>
  );
}

export default App;
