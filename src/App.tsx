import { useCallback, useEffect, useState } from 'react';
import { Header, type ActiveTab } from './components/Header';
import { ReaderView } from './components/ReaderView';
import { CatalogView } from './components/CatalogView';
import { VocabView } from './components/VocabView';
import { SavedView } from './components/SavedView';
import { useStudyState } from './hooks/useStudyState';
import type { CatalogStats, IdiomSummary } from './types';

function readInitialIdiomId(): number {
  if (typeof window === 'undefined') return 1;
  const hash = window.location.hash.replace(/^#/, '');
  const match = hash.match(/^idiom\/(\d+)$/);
  if (match) {
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1) return parsed;
  }
  return 1;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('reader');
  const [selectedId, setSelectedId] = useState<number>(() => readInitialIdiomId());
  const [stats, setStats] = useState<CatalogStats | null>(null);
  const [vocabQuery, setVocabQuery] = useState('');

  const {
    bookmarks,
    studied,
    prefs,
    toggleBookmark,
    toggleStudied,
    updatePrefs,
  } = useStudyState();

  useEffect(() => {
    fetch('/api/stats')
      .then((res) => res.json())
      .then((data: CatalogStats) => setStats(data))
      .catch(() => {
        // non-fatal stats fetch
      });
  }, []);

  useEffect(() => {
    window.history.replaceState(null, '', `#idiom/${selectedId}`);
  }, [selectedId]);

  const handleOpenIdiom = useCallback((id: number) => {
    setSelectedId(id);
    setActiveTab('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRandomIdiom = useCallback(() => {
    fetch('/api/idioms/random?bilingual=true')
      .then((res) => res.json())
      .then((item: IdiomSummary) => {
        if (item && typeof item.id === 'number') {
          handleOpenIdiom(item.id);
        }
      })
      .catch(() => {
        const fallback = Math.floor(Math.random() * 270) + 1;
        handleOpenIdiom(fallback);
      });
  }, [handleOpenIdiom]);

  const handleOpenVocabSearch = useCallback((word: string) => {
    setVocabQuery(word);
    setActiveTab('vocab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-white dark:bg-[#111214] text-[#141413] dark:text-[#EDEDEB]">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onRandomIdiom={handleRandomIdiom}
      />

      {activeTab === 'reader' && (
        <ReaderView
          selectedId={selectedId}
          onSelectId={setSelectedId}
          stats={stats}
          bookmarks={bookmarks}
          studied={studied}
          prefs={prefs}
          onToggleBookmark={toggleBookmark}
          onToggleStudied={toggleStudied}
          onUpdatePrefs={updatePrefs}
          onOpenVocabSearch={handleOpenVocabSearch}
        />
      )}

      {activeTab === 'catalog' && (
        <CatalogView
          stats={stats}
          bookmarks={bookmarks}
          studied={studied}
          onSelectIdiom={handleOpenIdiom}
        />
      )}

      {activeTab === 'vocab' && (
        <VocabView
          stats={stats}
          initialQuery={vocabQuery}
          onSelectIdiom={handleOpenIdiom}
        />
      )}

      {activeTab === 'saved' && (
        <SavedView
          bookmarks={bookmarks}
          studied={studied}
          onSelectIdiom={handleOpenIdiom}
          onToggleBookmark={toggleBookmark}
          onToggleStudied={toggleStudied}
        />
      )}
    </div>
  );
}
