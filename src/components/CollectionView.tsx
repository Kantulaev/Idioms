import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, Trash2 } from 'lucide-react';
import type { IdiomListResponse, IdiomSummary } from '../types';

interface CollectionViewProps {
  savedIds: Set<number>;
  learnedIds: Set<number>;
  onOpenIdiom: (id: number) => void;
  onToggleSaved: (id: number) => void;
  onToggleLearned: (id: number) => void;
  onStudySaved: () => void;
  onBrowseCatalog: () => void;
}

export function CollectionView({
  savedIds,
  learnedIds,
  onOpenIdiom,
  onToggleSaved,
  onToggleLearned,
  onStudySaved,
  onBrowseCatalog,
}: CollectionViewProps) {
  const [tab, setTab] = useState<'saved' | 'learned'>('saved');
  const [items, setItems] = useState<IdiomSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const activeIds = useMemo(() => {
    const source = tab === 'saved' ? savedIds : learnedIds;
    return [...source].sort((a, b) => a - b);
  }, [tab, savedIds, learnedIds]);

  const idsParam = activeIds.join(',');

  useEffect(() => {
    if (!idsParam) {
      setItems([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    fetch(`/api/idioms?ids=${encodeURIComponent(idsParam)}&limit=100`, {
      signal: controller.signal,
    })
      .then((res) => res.json() as Promise<IdiomListResponse>)
      .then((payload) => {
        setItems(payload.items);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setLoading(false);
      });

    return () => controller.abort();
  }, [idsParam]);

  return (
    <div className="mx-auto max-w-5xl px-6 pb-20 pt-10 md:px-10 md:pt-14">
      <header className="border-b border-[var(--color-rule)] pb-8">
        <p className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
          Личная подборка · сохраняется в браузере
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-[var(--color-ink)] md:text-4xl">
          Избранное и изученное
        </h1>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-rule)] py-5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`whitespace-nowrap px-4 py-1.5 text-sm transition-colors ${
              tab === 'saved'
                ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
            }`}
          >
            Избранное ({savedIds.size})
          </button>
          <button
            type="button"
            onClick={() => setTab('learned')}
            className={`whitespace-nowrap px-4 py-1.5 text-sm transition-colors ${
              tab === 'learned'
                ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
            }`}
          >
            Изученные ({learnedIds.size})
          </button>
        </div>

        {tab === 'saved' && savedIds.size > 0 && (
          <button
            type="button"
            onClick={onStudySaved}
            className="whitespace-nowrap border border-[var(--color-seal)] px-4 py-1.5 text-sm text-[var(--color-seal)] transition-colors hover:bg-[var(--color-seal)] hover:text-[var(--color-paper)]"
          >
            Повторить в карточках
          </button>
        )}
      </div>

      {loading && (
        <div className="divide-y divide-[var(--color-rule)] border-b border-[var(--color-rule)]">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-[var(--color-paper-soft)]/50 my-2" />
          ))}
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="border-b border-[var(--color-rule)] py-16 text-center">
          <p className="font-serif text-xl text-[var(--color-ink)]">
            {tab === 'saved'
              ? 'Вы ещё не добавили ни одной записи в избранное'
              : 'Список изученных записей пока пуст'}
          </p>
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            {tab === 'saved'
              ? 'Нажимайте на значок закладки в каталоге или при чтении, чтобы собрать свою подборку.'
              : 'Отмечайте изученные чэнъюй во время чтения или тренировки по карточкам.'}
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="mt-6 border border-[var(--color-ink)] px-5 py-2 text-sm text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)]"
          >
            Перейти в каталог
          </button>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="divide-y divide-[var(--color-rule)] border-b border-[var(--color-rule)]">
          {items.map((item) => (
            <article
              key={item.id}
              className="grid items-baseline gap-4 py-5 md:grid-cols-12"
            >
              <div className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums md:col-span-1">
                № {String(item.id).padStart(3, '0')}
              </div>

              <button
                type="button"
                onClick={() => onOpenIdiom(item.id)}
                className="text-left md:col-span-4"
              >
                <div className="font-cjk text-2xl font-medium text-[var(--color-ink)] transition-colors hover:text-[var(--color-seal)]">
                  {item.title}
                </div>
                <div className="mt-1 font-mono text-xs text-[var(--color-ink-muted)]">
                  {item.pinyin}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenIdiom(item.id)}
                className="text-left md:col-span-5"
              >
                <p className="line-clamp-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">
                  {item.translation}
                </p>
              </button>

              <div className="flex items-center justify-end gap-2 md:col-span-2">
                {tab === 'saved' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleLearned(item.id)}
                      aria-label={learnedIds.has(item.id) ? 'Снять отметку изучено' : 'Отметить изученным'}
                      className={`inline-flex h-9 w-9 items-center justify-center transition-colors ${
                        learnedIds.has(item.id)
                          ? 'text-[var(--color-ink)]'
                          : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      <Check size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSaved(item.id)}
                      aria-label="Убрать из избранного"
                      className="inline-flex h-9 w-9 items-center justify-center text-[var(--color-seal)] transition-opacity hover:opacity-75"
                    >
                      <Bookmark size={16} fill="currentColor" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleLearned(item.id)}
                    aria-label="Убрать из изученных"
                    className="inline-flex h-9 w-9 items-center justify-center text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-seal)]"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
