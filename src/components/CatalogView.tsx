import { useEffect, useState } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { CatalogStats, IdiomSummary } from '../types';

interface CatalogViewProps {
  stats: CatalogStats | null;
  bookmarks: number[];
  studied: number[];
  onSelectIdiom: (id: number) => void;
}

export function CatalogView({
  stats,
  bookmarks,
  studied,
  onSelectIdiom,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'bilingual' | 'original'>('all');
  const [dynasty, setDynasty] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<IdiomSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '36',
        filter,
      });
      if (query.trim()) params.set('q', query.trim());
      if (dynasty) params.set('dynasty', dynasty);

      fetch(`/api/idioms?${params.toString()}`)
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled) {
            setItems(data.items || []);
            setTotal(data.total || 0);
            setTotalPages(data.totalPages || 1);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) setLoading(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, filter, dynasty, page]);

  const formatId = (id: number) => String(id).padStart(3, '0');

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-10">
      {/* Editorial Archive Header */}
      <section className="pb-8 border-b border-stone-200 dark:border-zinc-800">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] dark:text-white [text-wrap:balance]">
              Каталог 1000 китайских идиом
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-stone-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
              Полное собрание чэнъюй с историческими источниками, толкованиями и пофразовыми
              разборами на русском языке с лексикой HSK.
            </p>
          </div>

          {stats && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-stone-500 dark:text-zinc-400">
              <div>
                <span className="font-mono-num text-base font-medium text-[#141413] dark:text-white mr-1.5">
                  {stats.total}
                </span>
                <span>всего идиом</span>
              </div>
              <div>
                <span className="font-mono-num text-base font-medium text-[#1E3A8A] dark:text-[#93C5FD] mr-1.5">
                  {stats.bilingualCount}
                </span>
                <span>с разбором на русском</span>
              </div>
              <div>
                <span className="font-mono-num text-base font-medium text-[#141413] dark:text-white mr-1.5">
                  {stats.uniqueVocabCount}
                </span>
                <span>уникальных слов HSK</span>
              </div>
              <div>
                <span className="font-mono-num text-base font-medium text-emerald-700 dark:text-emerald-400 mr-1.5">
                  {studied.length}
                </span>
                <span>изучено вами</span>
              </div>
            </div>
          )}
        </div>

        {/* Search & Filters */}
        <div className="mt-6 flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-stone-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Поиск по иероглифам, пиньиню, русскому значению, источнику или номеру..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-[#16181C] border border-stone-300 dark:border-zinc-700 rounded-md text-[#141413] dark:text-[#EDEDEB] placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#60A5FA]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-md border border-stone-200 dark:border-zinc-800 shrink-0">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'bilingual', label: 'С переводом' },
                { id: 'original', label: 'Оригинал' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFilter(opt.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filter === opt.id
                    ? 'bg-white dark:bg-zinc-800 text-[#141413] dark:text-white shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {stats && stats.dynasties.length > 0 && (
            <select
              value={dynasty}
              onChange={(e) => {
                setDynasty(e.target.value);
                setPage(1);
              }}
              aria-label="Фильтр по династии"
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#16181C] border border-stone-300 dark:border-zinc-700 rounded-md text-[#141413] dark:text-zinc-200 focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#60A5FA] cursor-pointer"
            >
              <option value="">Все династии</option>
              {stats.dynasties.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} ({d.count})
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {/* Results Count */}
      <div className="py-4 flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
        <span className="font-mono-num">Показано записей: {total}</span>
        <span className="font-mono-num">
          Страница {page} из {totalPages}
        </span>
      </div>

      {/* 3-Column Archive Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-stone-500 dark:text-zinc-400">
          Загрузка каталога…
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center text-sm text-stone-500 dark:text-zinc-400">
          Записей по заданным критериям не найдено.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const isSaved = bookmarks.includes(item.id);
            const isDone = studied.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectIdiom(item.id)}
                className="group text-left p-5 bg-white dark:bg-[#16181C] border border-stone-200 dark:border-zinc-800 rounded-lg hover:border-[#1E3A8A]/60 dark:hover:border-[#60A5FA]/60 transition-colors flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-zinc-400">
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      <span className="font-mono-num">№ {formatId(item.id)}</span>
                      {item.dynasty && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.dynasty}</span>
                        </>
                      )}
                      {item.hasRussian && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#1E3A8A] dark:text-[#93C5FD] font-medium">
                            RU + HSK
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isSaved && (
                        <Bookmark
                          className="w-3.5 h-3.5 fill-[#991B1B] text-[#991B1B] dark:fill-[#F87171] dark:text-[#F87171]"
                          aria-label="В закладках"
                        />
                      )}
                      {isDone && (
                        <Check
                          className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400"
                          aria-label="Изучено"
                        />
                      )}
                    </div>
                  </div>

                  <h2 className="mt-3 font-editorial text-2xl font-semibold text-[#141413] dark:text-white group-hover:text-[#1E3A8A] dark:group-hover:text-[#93C5FD] transition-colors">
                    {item.title}
                  </h2>

                  {item.pinyin && (
                    <p className="mt-1 text-xs text-[#1E3A8A] dark:text-[#93C5FD]">
                      {item.pinyin}
                    </p>
                  )}

                  <p className="mt-2.5 text-sm text-stone-600 dark:text-zinc-300 leading-relaxed line-clamp-2">
                    {item.ruSummary || item.zhMeaning || 'Классический текст чэнъюй'}
                  </p>
                </div>

                {item.zhSource && (
                  <p className="mt-4 pt-3 border-t border-stone-100 dark:border-zinc-800/80 text-xs text-stone-400 dark:text-zinc-500 truncate">
                    {item.zhSource}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="mt-8 pt-6 border-t border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 disabled:opacity-40 hover:bg-stone-50 dark:hover:bg-zinc-800 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            Предыдущая
          </button>

          <span className="font-mono-num text-xs text-stone-500 dark:text-zinc-400">
            Страница {page} из {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 disabled:opacity-40 hover:bg-stone-50 dark:hover:bg-zinc-800 cursor-pointer disabled:cursor-not-allowed"
          >
            Следующая
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
