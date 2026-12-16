import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Menu,
  Moon,
  Search,
  Square,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import type { CatalogStats, IdiomDetail, IdiomSummary } from '../types';
import type { ReaderPrefs } from '../hooks/useStudyState';
import { useChineseSpeech } from '../utils/speech';

interface ReaderViewProps {
  selectedId: number;
  onSelectId: (id: number) => void;
  stats: CatalogStats | null;
  bookmarks: number[];
  studied: number[];
  prefs: ReaderPrefs;
  onToggleBookmark: (id: number) => void;
  onToggleStudied: (id: number) => void;
  onUpdatePrefs: (patch: Partial<ReaderPrefs>) => void;
  onOpenVocabSearch: (word: string) => void;
}

type SidebarFilter = 'all' | 'bilingual' | 'original';

export function ReaderView({
  selectedId,
  onSelectId,
  stats,
  bookmarks,
  studied,
  prefs,
  onToggleBookmark,
  onToggleStudied,
  onUpdatePrefs,
  onOpenVocabSearch,
}: ReaderViewProps) {
  const [detail, setDetail] = useState<IdiomDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Sidebar catalog state
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SidebarFilter>('all');
  const [page, setPage] = useState(1);
  const [listItems, setListItems] = useState<IdiomSummary[]>([]);
  const [listTotal, setListTotal] = useState(0);
  const [listTotalPages, setListTotalPages] = useState(1);
  const [loadingList, setLoadingList] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const readerScrollRef = useRef<HTMLDivElement>(null);
  const { speak, stop, speakingKey, supported: ttsSupported } = useChineseSpeech();

  // Fetch selected idiom detail
  useEffect(() => {
    let cancelled = false;
    setLoadingDetail(true);
    setDetailError(null);
    stop();

    fetch(`/api/idioms/${selectedId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Не удалось загрузить запись');
        return res.json();
      })
      .then((data: IdiomDetail) => {
        if (!cancelled) {
          setDetail(data);
          setLoadingDetail(false);
          readerScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(err instanceof Error ? err.message : 'Ошибка загрузки');
          setLoadingDetail(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, stop]);

  // Fetch sidebar index list
  useEffect(() => {
    let cancelled = false;
    setLoadingList(true);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '50',
        filter,
      });
      if (query.trim()) {
        params.set('q', query.trim());
      }
      fetch(`/api/idioms?${params.toString()}`)
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled) {
            setListItems(data.items || []);
            setListTotal(data.total || 0);
            setListTotalPages(data.totalPages || 1);
            setLoadingList(false);
          }
        })
        .catch(() => {
          if (!cancelled) setLoadingList(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, filter, page]);

  // Keyboard shortcuts for previous / next idiom
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!detail) return;
      if (e.key === 'ArrowLeft' && detail.prevId !== null) {
        onSelectId(detail.prevId);
      } else if (e.key === 'ArrowRight' && detail.nextId !== null) {
        onSelectId(detail.nextId);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [detail, onSelectId]);

  const isBookmarked = bookmarks.includes(selectedId);
  const isStudied = studied.includes(selectedId);

  const effectiveViewMode =
    detail && detail.hasRussian && detail.segments.length > 0 ? prefs.viewMode : 'full';

  const formatId = (id: number) => String(id).padStart(3, '0');

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F7F6F2] dark:bg-[#16181C] border-r border-stone-200 dark:border-zinc-800">
      <div className="p-4 border-b border-stone-200 dark:border-zinc-800 space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-stone-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Поиск: 一饭, yifan, № или перевод..."
            aria-label="Поиск по 1000 чэнъюй"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111214] border border-stone-200 dark:border-zinc-700 rounded-md text-[#141413] dark:text-[#EDEDEB] placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#60A5FA]"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-stone-200/70 dark:bg-zinc-900 rounded-md">
          {(
            [
              { key: 'all', label: 'Все' },
              { key: 'bilingual', label: 'С разбором' },
              { key: 'original', label: 'Оригинал' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setFilter(tab.key);
                setPage(1);
              }}
              className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.key
                  ? 'bg-white dark:bg-zinc-800 text-[#141413] dark:text-white shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
          <span className="font-mono-num">Найдено: {listTotal}</span>
          <span className="font-mono-num">
            Изучено: {studied.length} / {stats?.total ?? 1000}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-stone-200/70 dark:divide-zinc-800/80">
        {loadingList ? (
          <div className="p-6 text-sm text-stone-500 dark:text-zinc-400">Загрузка списка…</div>
        ) : listItems.length === 0 ? (
          <div className="p-6 text-sm text-stone-500 dark:text-zinc-400">
            По вашему запросу ничего не найдено.
          </div>
        ) : (
          listItems.map((item) => {
            const active = item.id === selectedId;
            const done = studied.includes(item.id);
            const saved = bookmarks.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectId(item.id);
                  setMobileDrawerOpen(false);
                }}
                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#1E222B] text-[#141413] dark:text-white'
                    : 'hover:bg-white/70 dark:hover:bg-zinc-800/50 text-[#141413] dark:text-zinc-200'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span
                      className={`font-mono-num text-xs shrink-0 ${
                        active
                          ? 'text-[#1E3A8A] dark:text-[#60A5FA] font-medium'
                          : 'text-stone-400 dark:text-zinc-500'
                      }`}
                    >
                      {formatId(item.id)}
                    </span>
                    <span className="font-editorial text-base font-semibold truncate">
                      {item.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-stone-400 dark:text-zinc-500">
                    {item.hasRussian && (
                      <span className="text-[#1E3A8A] dark:text-[#60A5FA] font-medium">RU</span>
                    )}
                    {saved && (
                      <Bookmark
                        className="w-3 h-3 fill-[#991B1B] text-[#991B1B] dark:fill-[#F87171] dark:text-[#F87171]"
                        aria-label="В закладках"
                      />
                    )}
                    {done && (
                      <Check
                        className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400"
                        aria-label="Изучено"
                      />
                    )}
                  </div>
                </div>
                {(item.pinyin || item.ruSummary || item.zhMeaning) && (
                  <p className="mt-1 pl-[34px] text-xs text-stone-500 dark:text-zinc-400 truncate">
                    {item.ruSummary || item.zhMeaning || item.pinyin}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Pagination */}
      <div className="px-4 py-2.5 border-t border-stone-200 dark:border-zinc-800 flex items-center justify-between text-xs bg-[#F7F6F2] dark:bg-[#16181C]">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 disabled:opacity-40 hover:bg-white dark:hover:bg-zinc-800 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Назад
        </button>
        <span className="font-mono-num text-stone-500 dark:text-zinc-400">
          {page} / {listTotalPages}
        </span>
        <button
          type="button"
          disabled={page >= listTotalPages}
          onClick={() => setPage((p) => Math.min(listTotalPages, p + 1))}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 disabled:opacity-40 hover:bg-white dark:hover:bg-zinc-800 cursor-pointer disabled:cursor-not-allowed"
        >
          Вперёд
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto flex min-h-[calc(100vh-3.5rem)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-[340px] shrink-0 h-[calc(100vh-3.5rem)] sticky top-14">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-[320px] max-w-[85vw] h-full shadow-2xl relative z-10">
            <div className="flex items-center justify-between px-4 py-3 bg-[#F7F6F2] dark:bg-[#16181C] border-b border-stone-200 dark:border-zinc-800">
              <span className="text-sm font-medium text-[#141413] dark:text-white">
                Оглавление (1000)
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Закрыть оглавление"
                className="p-1.5 text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-[calc(100%-3rem)]">{sidebarContent}</div>
          </div>
          <button
            type="button"
            aria-label="Закрыть меню"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      )}

      {/* Main Editorial Reading Column */}
      <main
        ref={readerScrollRef}
        className="flex-1 min-w-0 bg-white dark:bg-[#111214]"
      >
        {/* Reader Utility Toolbar */}
        <div className="sticky top-14 z-20 border-b border-stone-200 dark:border-zinc-800 bg-white/95 dark:bg-[#111214]/95 backdrop-blur-sm px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 dark:border-zinc-700 rounded-md text-[#141413] dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Menu className="w-3.5 h-3.5" aria-hidden="true" />
              Список
            </button>

            {detail?.hasRussian && detail.segments.length > 0 && (
              <>
                <div className="flex items-center gap-0.5 p-0.5 bg-stone-100 dark:bg-zinc-900 rounded-md border border-stone-200/80 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ viewMode: 'breakdown' })}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      prefs.viewMode === 'breakdown'
                        ? 'bg-white dark:bg-zinc-800 text-[#141413] dark:text-white shadow-xs'
                        : 'text-stone-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-200'
                    }`}
                  >
                    Разбор
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ viewMode: 'full' })}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      prefs.viewMode === 'full'
                        ? 'bg-white dark:bg-zinc-800 text-[#141413] dark:text-white shadow-xs'
                        : 'text-stone-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-200'
                    }`}
                  >
                    Полный текст
                  </button>
                </div>

                {prefs.viewMode === 'breakdown' && (
                  <div className="flex items-center gap-1.5">
                    {detail.segments.some((s) => s.type !== 'header' && Boolean(s.pinyin)) && (
                      <button
                        type="button"
                        onClick={() => onUpdatePrefs({ showPinyin: !prefs.showPinyin })}
                        className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                          prefs.showPinyin
                            ? 'border-[#1E3A8A]/40 bg-[#1E3A8A]/8 text-[#1E3A8A] dark:border-[#60A5FA]/40 dark:bg-[#60A5FA]/15 dark:text-[#93C5FD]'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                        }`}
                      >
                        Пиньинь
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdatePrefs({ showRussian: !prefs.showRussian })}
                      className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        prefs.showRussian
                          ? 'border-[#1E3A8A]/40 bg-[#1E3A8A]/8 text-[#1E3A8A] dark:border-[#60A5FA]/40 dark:bg-[#60A5FA]/15 dark:text-[#93C5FD]'
                          : 'border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      Перевод
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdatePrefs({ showVocab: !prefs.showVocab })}
                      className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        prefs.showVocab
                          ? 'border-[#1E3A8A]/40 bg-[#1E3A8A]/8 text-[#1E3A8A] dark:border-[#60A5FA]/40 dark:bg-[#60A5FA]/15 dark:text-[#93C5FD]'
                          : 'border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      Слова HSK
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleBookmark(selectedId)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                isBookmarked
                  ? 'border-[#991B1B]/40 bg-[#991B1B]/8 text-[#991B1B] dark:border-[#F87171]/40 dark:bg-[#F87171]/15 dark:text-[#FCA5A5]'
                  : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>{isBookmarked ? 'В закладках' : 'Сохранить'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleStudied(selectedId)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                isStudied
                  ? 'border-emerald-700/40 bg-emerald-700/10 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-400/15 dark:text-emerald-300'
                  : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isStudied ? 'Изучено' : 'Отметить'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdatePrefs({ darkMode: !prefs.darkMode })}
              aria-label={prefs.darkMode ? 'Светлая тема' : 'Тёмная тема'}
              title={prefs.darkMode ? 'Светлая тема' : 'Тёмная тема'}
              className="p-1.5 rounded border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {prefs.darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Reading Article Content */}
        <article className="max-w-[780px] mx-auto px-5 sm:px-10 py-8 sm:py-12">
          {loadingDetail ? (
            <div className="py-16 text-sm text-stone-500 dark:text-zinc-400">
              Загрузка статьи…
            </div>
          ) : detailError || !detail ? (
            <div className="py-16 text-sm text-red-700 dark:text-red-400">
              {detailError || 'Запись не найдена'}
            </div>
          ) : (
            <>
              {/* Accession Metadata Line (Zero-Pill unboxed text with separators) */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 dark:text-zinc-400">
                <span className="font-mono-num font-medium text-[#141413] dark:text-zinc-200">
                  № {formatId(detail.id)}
                </span>
                {detail.dynasty && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Династия: {detail.dynasty}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  {detail.hasRussian ? 'Китайский + Пиньинь + Русский' : 'Классический оригинал'}
                </span>
                {detail.vocabCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{detail.vocabCount} слов в разборе</span>
                  </>
                )}
              </div>

              {/* Primary Idiom Title Block */}
              <header className="mt-5 pb-8 border-b border-stone-200 dark:border-zinc-800">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h1 className="font-editorial text-4xl sm:text-5xl font-semibold tracking-tight text-[#141413] dark:text-white leading-tight [text-wrap:balance]">
                      {detail.title}
                    </h1>
                    {detail.pinyin && (
                      <p className="mt-2.5 text-lg text-[#1E3A8A] dark:text-[#93C5FD] font-medium tracking-wide">
                        {detail.pinyin}
                      </p>
                    )}
                  </div>

                  {ttsSupported && (
                    <button
                      type="button"
                      onClick={() => speak(detail.title, `title-${detail.id}`, 0.82)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors shrink-0 cursor-pointer ${
                        speakingKey === `title-${detail.id}`
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-[#60A5FA] dark:bg-[#2563EB]'
                          : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {speakingKey === `title-${detail.id}` ? (
                        <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {speakingKey === `title-${detail.id}` ? 'Стоп' : 'Озвучить'}
                      </span>
                    </button>
                  )}
                </div>

                {detail.ruSummary && (
                  <p className="mt-4 text-base sm:text-lg leading-relaxed text-stone-700 dark:text-zinc-300">
                    {detail.ruSummary}
                  </p>
                )}

                {(detail.zhMeaning || detail.zhSource) && effectiveViewMode === 'full' && (
                  <dl className="mt-6 pt-5 border-t border-stone-100 dark:border-zinc-800/80 space-y-3 text-sm">
                    {detail.zhMeaning && (
                      <div className="grid grid-cols-1 sm:grid-cols-[88px_1fr] gap-1 sm:gap-4">
                        <dt className="text-stone-500 dark:text-zinc-400 font-medium">释义</dt>
                        <dd className="text-[#141413] dark:text-zinc-100 leading-relaxed">
                          {detail.zhMeaning}
                        </dd>
                      </div>
                    )}
                    {detail.zhSource && (
                      <div className="grid grid-cols-1 sm:grid-cols-[88px_1fr] gap-1 sm:gap-4">
                        <dt className="text-stone-500 dark:text-zinc-400 font-medium">出处</dt>
                        <dd className="text-stone-700 dark:text-zinc-300 leading-relaxed">
                          {detail.zhSource}
                        </dd>
                      </div>
                    )}
                  </dl>
                )}
              </header>

              {/* Mode 1: Sentence-by-Sentence Bilingual Study Breakdown */}
              {effectiveViewMode === 'breakdown' ? (
                <div className="divide-y divide-stone-200/80 dark:divide-zinc-800">
                  {detail.segments.map((seg, idx) => {
                    const segKey = `seg-${detail.id}-${idx}`;
                    const isSpeakingSeg = speakingKey === segKey;
                    const storyIndex =
                      seg.type === 'story'
                        ? detail.segments
                            .slice(0, idx + 1)
                            .filter((s) => s.type === 'story').length
                        : null;

                    const sectionLabel =
                      seg.type === 'header'
                        ? 'Разбор идиомы'
                        : seg.type === 'meaning'
                          ? 'Толкование · 释义'
                          : seg.type === 'source'
                            ? 'Источник · 出处'
                            : `Фрагмент ${String(storyIndex).padStart(2, '0')}`;

                    return (
                      <section key={segKey} className="py-7">
                        <div className="flex items-center justify-between gap-4 mb-3">
                          <span className="text-xs font-medium text-stone-500 dark:text-zinc-400 font-mono-num">
                            {sectionLabel}
                          </span>
                          {ttsSupported && seg.zh && (
                            <button
                              type="button"
                              onClick={() => speak(seg.zh, segKey, 0.88)}
                              className={`inline-flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
                                isSpeakingSeg
                                  ? 'text-[#1E3A8A] dark:text-[#60A5FA] font-medium'
                                  : 'text-stone-400 dark:text-zinc-500 hover:text-[#141413] dark:hover:text-zinc-200'
                              }`}
                            >
                              {isSpeakingSeg ? (
                                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{isSpeakingSeg ? 'Остановить' : 'Слушать'}</span>
                            </button>
                          )}
                        </div>

                        {seg.type !== 'header' && (
                          <div className="space-y-2.5">
                            <p className="font-editorial text-xl sm:text-[22px] leading-[1.7] text-[#141413] dark:text-[#F4F4F2]">
                              {seg.zh}
                            </p>
                            {prefs.showPinyin && seg.pinyin && (
                              <p className="text-sm sm:text-[15px] leading-relaxed text-[#1E3A8A]/90 dark:text-[#93C5FD]">
                                {seg.pinyin}
                              </p>
                            )}
                            {prefs.showRussian && seg.ru && (
                              <p className="text-[15px] sm:text-base leading-[1.7] text-stone-700 dark:text-zinc-300">
                                {seg.ru}
                              </p>
                            )}
                          </div>
                        )}

                        {prefs.showVocab && seg.vocab.length > 0 && (
                          <div className="mt-5 pt-4 border-t border-stone-100 dark:border-zinc-800/80">
                            <div className="grid grid-cols-1 gap-2">
                              {seg.vocab.map((v, vIdx) => {
                                const vKey = `vocab-${detail.id}-${idx}-${vIdx}`;
                                return (
                                  <div
                                    key={vKey}
                                    className="flex flex-wrap sm:flex-nowrap items-baseline justify-between gap-x-4 gap-y-1 text-sm py-1"
                                  >
                                    <div className="flex flex-wrap items-baseline gap-x-2 min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => speak(v.word, vKey, 0.82)}
                                        title="Произнести слово"
                                        className="font-editorial font-semibold text-base text-[#141413] dark:text-white hover:text-[#1E3A8A] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                                      >
                                        {v.word}
                                      </button>
                                      <span className="text-xs text-[#1E3A8A] dark:text-[#93C5FD]">
                                        {v.pinyin}
                                      </span>
                                      <span className="text-stone-400 dark:text-zinc-600" aria-hidden="true">
                                        —
                                      </span>
                                      <span className="text-stone-600 dark:text-zinc-300">
                                        {v.meaning}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onOpenVocabSearch(v.word)}
                                      className="font-mono-num text-[11px] text-stone-400 dark:text-zinc-500 hover:text-[#1E3A8A] dark:hover:text-[#60A5FA] shrink-0 whitespace-nowrap cursor-pointer"
                                      title="Найти это слово в общем словаре HSK"
                                    >
                                      {v.hskLevel}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : (
                /* Mode 2: Full Classical Chinese Text */
                <div className="py-8 space-y-6">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="font-editorial text-lg font-semibold text-[#141413] dark:text-white">
                      典故 · История происхождения
                    </h2>
                    {ttsSupported && detail.fullZhStory.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          speak(detail.fullZhStory.join(' '), `full-${detail.id}`, 0.9)
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A8A] dark:text-[#93C5FD] hover:underline cursor-pointer"
                      >
                        {speakingKey === `full-${detail.id}` ? (
                          <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {speakingKey === `full-${detail.id}`
                            ? 'Остановить чтение'
                            : 'Прослушать весь текст'}
                        </span>
                      </button>
                    )}
                  </div>

                  {detail.fullZhStory.length > 0 ? (
                    <div className="space-y-5">
                      {detail.fullZhStory.map((paragraph, pIdx) => {
                        const pKey = `para-${detail.id}-${pIdx}`;
                        return (
                          <div key={pKey} className="group flex items-start gap-3">
                            <p className="flex-1 font-editorial text-lg sm:text-[19px] leading-[1.9] text-[#141413] dark:text-zinc-100">
                              {paragraph}
                            </p>
                            {ttsSupported && (
                              <button
                                type="button"
                                onClick={() => speak(paragraph, pKey, 0.9)}
                                aria-label="Прослушать абзац"
                                title="Прослушать абзац"
                                className={`mt-1.5 p-1.5 rounded transition-opacity cursor-pointer ${
                                  speakingKey === pKey
                                    ? 'opacity-100 text-[#1E3A8A] dark:text-[#60A5FA]'
                                    : 'opacity-40 group-hover:opacity-100 text-stone-400 hover:text-[#141413] dark:hover:text-white'
                                }`}
                              >
                                {speakingKey === pKey ? (
                                  <Square className="w-3.5 h-3.5 fill-current" />
                                ) : (
                                  <Volume2 className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-stone-500 dark:text-zinc-400">
                      Для этой записи в исходном файле содержится только заголовок.
                    </p>
                  )}

                  {!detail.hasRussian && (
                    <p className="pt-6 border-t border-stone-200 dark:border-zinc-800 text-xs text-stone-500 dark:text-zinc-400">
                      Эта запись представлена в оригинальной редакции на китайском языке. Пофразовый
                      разбор с переводом на русский язык и лексикой HSK доступен для{' '}
                      {stats?.bilingualCount ?? 312} записей (фильтр «С разбором» в левой панели).
                    </p>
                  )}
                </div>
              )}

              {/* Bottom Previous / Next Navigation */}
              <footer className="mt-10 pt-6 border-t border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                {detail.prevId !== null ? (
                  <button
                    type="button"
                    onClick={() => onSelectId(detail.prevId!)}
                    className="inline-flex items-center gap-2 text-sm font-medium text-stone-700 dark:text-zinc-300 hover:text-[#1E3A8A] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Предыдущий № {formatId(detail.prevId)}</span>
                  </button>
                ) : (
                  <span />
                )}

                <span className="hidden sm:inline text-xs text-stone-400 dark:text-zinc-500">
                  Клавиши ← / → для перелистывания
                </span>

                {detail.nextId !== null ? (
                  <button
                    type="button"
                    onClick={() => onSelectId(detail.nextId!)}
                    className="inline-flex items-center gap-2 text-sm font-medium text-stone-700 dark:text-zinc-300 hover:text-[#1E3A8A] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                  >
                    <span>Следующий № {formatId(detail.nextId)}</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <span />
                )}
              </footer>
            </>
          )}
        </article>
      </main>
    </div>
  );
}
