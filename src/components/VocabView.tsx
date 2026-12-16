import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Square, Volume2 } from 'lucide-react';
import type { CatalogStats, VocabEntry } from '../types';
import { useChineseSpeech } from '../utils/speech';

interface VocabViewProps {
  stats: CatalogStats | null;
  initialQuery: string;
  onSelectIdiom: (id: number) => void;
}

const LEVELS = ['all', 'HSK 4', 'HSK 5', 'HSK 6', 'Вне HSK'];

export function VocabView({ stats, initialQuery, onSelectIdiom }: VocabViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [level, setLevel] = useState('all');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<VocabEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const { speak, speakingKey, supported: ttsSupported } = useChineseSpeech();

  useEffect(() => {
    setQuery(initialQuery);
    setPage(1);
  }, [initialQuery]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '50',
        level,
      });
      if (query.trim()) params.set('q', query.trim());

      fetch(`/api/vocab?${params.toString()}`)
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
  }, [query, level, page]);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-8 sm:py-10">
      <section className="pb-6 border-b border-stone-200 dark:border-zinc-800">
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] dark:text-white">
          Словарь лексики HSK из чэнъюй
        </h1>
        <p className="mt-2 text-sm sm:text-base text-stone-600 dark:text-zinc-400 max-w-2xl">
          Указатель всех слов, разобранных в {stats?.bilingualCount ?? 312} комментированных
          историях, отсортированный по частоте встречаемости. Нажмите на номер идиомы, чтобы
          увидеть слово в контексте.
        </p>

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
              placeholder="Найти слово по иероглифам, пиньиню или значению..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-[#16181C] border border-stone-300 dark:border-zinc-700 rounded-md text-[#141413] dark:text-[#EDEDEB] placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#1E3A8A] dark:focus:border-[#60A5FA]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-md border border-stone-200 dark:border-zinc-800 overflow-x-auto">
            {LEVELS.map((lvl) => {
              const count =
                lvl === 'all'
                  ? stats?.uniqueVocabCount
                  : stats?.hskBreakdown?.[lvl];
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLevel(lvl);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    level === lvl
                      ? 'bg-white dark:bg-zinc-800 text-[#141413] dark:text-white shadow-xs'
                      : 'text-stone-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-200'
                  }`}
                >
                  {lvl === 'all' ? 'Все' : lvl}
                  {typeof count === 'number' && (
                    <span className="ml-1.5 font-mono-num text-[11px] opacity-65">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="py-4 flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400">
        <span className="font-mono-num">Найдено слов: {total}</span>
        <span className="font-mono-num">
          Страница {page} из {totalPages}
        </span>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-stone-500 dark:text-zinc-400">
          Загрузка словаря…
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center text-sm text-stone-500 dark:text-zinc-400">
          Слова не найдены.
        </div>
      ) : (
        <div className="border border-stone-200 dark:border-zinc-800 rounded-lg overflow-hidden bg-white dark:bg-[#16181C]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 dark:border-zinc-800 text-xs text-stone-500 dark:text-zinc-400 bg-[#F7F6F2] dark:bg-[#1A1C21]">
                  <th className="py-3 px-4 font-medium w-[150px]">Слово</th>
                  <th className="py-3 px-4 font-medium w-[170px]">Пиньинь</th>
                  <th className="py-3 px-4 font-medium">Значение</th>
                  <th className="py-3 px-4 font-medium w-[95px]">Уровень</th>
                  <th className="py-3 px-4 font-medium w-[180px]">Встречается в</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/80 text-sm">
                {items.map((entry, idx) => {
                  const key = `vlist-${entry.word}-${entry.hskLevel}-${idx}`;
                  return (
                    <tr
                      key={key}
                      className="hover:bg-stone-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-editorial text-lg font-semibold text-[#141413] dark:text-white">
                            {entry.word}
                          </span>
                          {ttsSupported && (
                            <button
                              type="button"
                              onClick={() => speak(entry.word, key, 0.82)}
                              aria-label={`Произнести ${entry.word}`}
                              className={`p-1 rounded cursor-pointer transition-colors ${
                                speakingKey === key
                                  ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
                                  : 'text-stone-400 hover:text-[#141413] dark:hover:text-white'
                              }`}
                            >
                              {speakingKey === key ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-[#1E3A8A] dark:text-[#93C5FD]">
                        {entry.pinyin}
                      </td>
                      <td className="py-3 px-4 align-top text-stone-700 dark:text-zinc-300 leading-relaxed">
                        {entry.meaning}
                      </td>
                      <td className="py-3 px-4 align-top font-mono-num text-xs text-stone-500 dark:text-zinc-400 whitespace-nowrap">
                        {entry.hskLevel}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-num text-xs">
                          {entry.idiomIds.slice(0, 5).map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onSelectIdiom(id)}
                              className="text-[#1E3A8A] dark:text-[#93C5FD] hover:underline cursor-pointer"
                            >
                              №{id}
                            </button>
                          ))}
                          {entry.idiomIds.length > 5 && (
                            <span className="text-stone-400 dark:text-zinc-500">
                              +{entry.idiomIds.length - 5}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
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
            Назад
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
            Вперёд
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
