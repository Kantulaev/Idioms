import { useEffect, useState } from 'react';
import { Bookmark, Check, Trash2 } from 'lucide-react';
import type { IdiomSummary } from '../types';

interface SavedViewProps {
  bookmarks: number[];
  studied: number[];
  onSelectIdiom: (id: number) => void;
  onToggleBookmark: (id: number) => void;
  onToggleStudied: (id: number) => void;
}

export function SavedView({
  bookmarks,
  studied,
  onSelectIdiom,
  onToggleBookmark,
  onToggleStudied,
}: SavedViewProps) {
  const [subTab, setSubTab] = useState<'bookmarks' | 'studied'>('bookmarks');
  const [items, setItems] = useState<IdiomSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const activeIds = subTab === 'bookmarks' ? bookmarks : studied;

  useEffect(() => {
    let cancelled = false;
    if (activeIds.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/idioms?ids=${activeIds.join(',')}&limit=200`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setItems(data.items || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeIds]);

  const formatId = (id: number) => String(id).padStart(3, '0');

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-8 py-8 sm:py-10">
      <section className="pb-6 border-b border-stone-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] dark:text-white">
            Личный прогресс и закладки
          </h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400">
            Сохранённые чэнъюй и отмеченные изученные истории хранятся локально в вашем браузере.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-md border border-stone-200 dark:border-zinc-800 self-start">
          <button
            type="button"
            onClick={() => setSubTab('bookmarks')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'bookmarks'
                ? 'bg-white dark:bg-zinc-800 text-[#141413] dark:text-white shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            Закладки
            <span className="font-mono-num opacity-70">{bookmarks.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('studied')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'studied'
                ? 'bg-white dark:bg-zinc-800 text-[#141413] dark:text-white shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-zinc-200'
            }`}
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            Изучено
            <span className="font-mono-num opacity-70">{studied.length}</span>
          </button>
        </div>
      </section>

      <div className="mt-6">
        {loading ? (
          <div className="py-16 text-center text-sm text-stone-500 dark:text-zinc-400">
            Загрузка списка…
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-stone-300 dark:border-zinc-800 rounded-lg px-6">
            <p className="text-sm text-stone-600 dark:text-zinc-400">
              {subTab === 'bookmarks'
                ? 'У вас пока нет сохранённых закладок. Нажмите «Сохранить» в ридере, чтобы добавить чэнъюй сюда.'
                : 'Вы ещё не отметили ни одной идиомы как изученной. Нажмите «Отметить» при чтении статьи.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-200 dark:divide-zinc-800 border border-stone-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-[#16181C]">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex items-start justify-between gap-4 hover:bg-stone-50/70 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectIdiom(item.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="font-mono-num text-xs text-stone-400 dark:text-zinc-500">
                      № {formatId(item.id)}
                    </span>
                    <span className="font-editorial text-xl font-semibold text-[#141413] dark:text-white hover:text-[#1E3A8A] dark:hover:text-[#93C5FD]">
                      {item.title}
                    </span>
                    {item.pinyin && (
                      <span className="text-xs text-[#1E3A8A] dark:text-[#93C5FD]">
                        {item.pinyin}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-stone-600 dark:text-zinc-300 line-clamp-2">
                    {item.ruSummary || item.zhMeaning || item.zhSource}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    subTab === 'bookmarks'
                      ? onToggleBookmark(item.id)
                      : onToggleStudied(item.id)
                  }
                  aria-label="Удалить из списка"
                  title="Удалить из списка"
                  className="p-2 text-stone-400 hover:text-red-700 dark:text-zinc-500 dark:hover:text-red-400 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
