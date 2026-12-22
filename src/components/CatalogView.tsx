import { useEffect, useState } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import type { ArchiveStats, IdiomListResponse, IdiomSummary } from '../types';

interface CatalogViewProps {
  stats: ArchiveStats | null;
  savedIds: Set<number>;
  learnedIds: Set<number>;
  onOpenIdiom: (id: number) => void;
  onToggleSaved: (id: number) => void;
}

const HSK_OPTIONS = [
  { value: 'all', label: 'Все уровни' },
  { value: 'HSK 4', label: 'HSK 4' },
  { value: 'HSK 5', label: 'HSK 5' },
  { value: 'HSK 6', label: 'HSK 6' },
  { value: 'HSK 7–9', label: 'HSK 7–9' },
  { value: 'none', label: 'Вне HSK' },
];

export function CatalogView({
  stats,
  savedIds,
  learnedIds,
  onOpenIdiom,
  onToggleSaved,
}: CatalogViewProps) {
  const [queryInput, setQueryInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [hskFilter, setHskFilter] = useState('all');
  const [firstChar, setFirstChar] = useState('');
  const [sort, setSort] = useState('id');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<IdiomListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
      setPage(1);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      page: String(page),
      limit: '28',
      sort,
    });
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (hskFilter !== 'all') params.set('hsk', hskFilter);
    if (firstChar) params.set('firstChar', firstChar);

    fetch(`/api/idioms?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Не удалось загрузить каталог');
        return res.json() as Promise<IdiomListResponse>;
      })
      .then((payload) => {
        setData(payload);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError('Не удалось получить записи каталога. Попробуйте обновить страницу.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedQuery, hskFilter, firstChar, sort, page]);

  const hasFilters = Boolean(queryInput.trim() || hskFilter !== 'all' || firstChar || sort !== 'id');

  const resetFilters = () => {
    setQueryInput('');
    setDebouncedQuery('');
    setHskFilter('all');
    setFirstChar('');
    setSort('id');
    setPage(1);
  };

  const featured: IdiomSummary | undefined = stats?.featured;

  return (
    <div className="mx-auto max-w-6xl px-6 pb-20 pt-10 md:px-10 md:pt-14">
      <section className="grid gap-10 border-b border-[var(--color-rule)] pb-12 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="font-mono text-xs tracking-wide text-[var(--color-ink-muted)] tabular-nums">
            {stats
              ? `${stats.total} записей · ${stats.withEnglish} с переводом EN · ${learnedIds.size} изучено`
              : 'Двуязычный архив китайских чэнъюй'}
          </p>
          <h1 className="mt-4 text-balance font-serif text-4xl font-semibold leading-tight tracking-tight text-[var(--color-ink)] md:text-5xl">
            Собрание китайских идиом и классических преданий
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--color-ink-soft)] md:text-lg">
            Каждая запись включает написание и пиньинь, русское толкование, указание на классический источник,
            попредложный разбор истории и лексику по уровням HSK.
          </p>
        </div>

        {featured && (
          <div className="border-t border-[var(--color-rule)] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <p className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
              Запись дня · № {String(featured.id).padStart(3, '0')}
            </p>
            <button
              type="button"
              onClick={() => onOpenIdiom(featured.id)}
              className="group mt-3 block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-seal)]"
            >
              <div className="font-cjk text-3xl font-semibold tracking-wide text-[var(--color-ink)] transition-colors group-hover:text-[var(--color-seal)] md:text-4xl">
                {featured.title}
              </div>
              <div className="mt-2 font-mono text-sm text-[var(--color-ink-muted)]">
                {featured.pinyin}
              </div>
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[var(--color-ink-soft)]">
                {featured.translation}
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 border-b border-[var(--color-seal)] pb-0.5 text-sm font-medium text-[var(--color-seal)] transition-opacity group-hover:opacity-80">
                Открыть разбор
              </span>
            </button>
          </div>
        )}
      </section>

      <section className="border-b border-[var(--color-rule)] py-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Поиск по иероглифам, пиньиню, переводу, источнику или номеру"
              aria-label="Поиск по каталогу"
              className="w-full border border-[var(--color-rule)] bg-white/70 py-2.5 pl-10 pr-10 font-serif text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-seal)] focus:outline-none"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => setQueryInput('')}
                aria-label="Очистить поиск"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
              <span className="whitespace-nowrap">Сортировка</span>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="border border-[var(--color-rule)] bg-white/70 px-3 py-2 font-serif text-sm text-[var(--color-ink)] focus:border-[var(--color-seal)] focus:outline-none"
              >
                <option value="id">По номеру (возр.)</option>
                <option value="id-desc">По номеру (убыв.)</option>
                <option value="pinyin">По пиньиню</option>
                <option value="vocab">По объёму лексики</option>
              </select>
            </label>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="whitespace-nowrap border border-[var(--color-rule)] px-3.5 py-2 text-sm text-[var(--color-ink-soft)] transition-colors hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
              >
                Сбросить
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-1.5">
          {HSK_OPTIONS.map((opt) => {
            const active = hskFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setHskFilter(opt.value);
                  setPage(1);
                }}
                className={`whitespace-nowrap shrink-0 px-3 py-1.5 text-sm transition-colors ${
                  active
                    ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                    : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:bg-[var(--color-paper-deep)] hover:text-[var(--color-ink)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {stats && stats.topFirstChars.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-1 font-mono text-xs text-[var(--color-ink-muted)]">
              По первому знаку:
            </span>
            {firstChar && (
              <button
                type="button"
                onClick={() => {
                  setFirstChar('');
                  setPage(1);
                }}
                className="whitespace-nowrap px-2 py-0.5 text-xs text-[var(--color-seal)] underline underline-offset-4 hover:opacity-80"
              >
                все
              </button>
            )}
            {stats.topFirstChars.slice(0, 14).map((entry) => {
              const active = firstChar === entry.char;
              return (
                <button
                  key={entry.char}
                  type="button"
                  onClick={() => {
                    setFirstChar(active ? '' : entry.char);
                    setPage(1);
                  }}
                  className={`font-cjk whitespace-nowrap px-2 py-0.5 text-base transition-colors ${
                    active
                      ? 'bg-[var(--color-seal)] text-[var(--color-paper)]'
                      : 'text-[var(--color-ink-soft)] hover:bg-[var(--color-paper-soft)] hover:text-[var(--color-ink)]'
                  }`}
                  title={`${entry.char} — ${entry.count}`}
                >
                  {entry.char}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="pt-4">
        <div className="flex items-center justify-between pb-3 text-xs text-[var(--color-ink-muted)]">
          <span className="font-mono tabular-nums">
            {data ? `Найдено: ${data.total}` : 'Загрузка…'}
          </span>
          {data && data.totalPages > 1 && (
            <span className="font-mono tabular-nums">
              Стр. {data.page} из {data.totalPages}
            </span>
          )}
        </div>

        {error && (
          <div className="border-y border-[var(--color-rule)] py-12 text-center text-sm text-[var(--color-seal)]">
            {error}
          </div>
        )}

        {loading && !error && (
          <div className="divide-y divide-[var(--color-rule)] border-y border-[var(--color-rule)]">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="grid gap-3 py-5 md:grid-cols-12">
                <div className="h-5 w-14 bg-[var(--color-paper-soft)] md:col-span-1" />
                <div className="h-7 w-40 bg-[var(--color-paper-soft)] md:col-span-3" />
                <div className="h-5 w-full bg-[var(--color-paper-soft)] md:col-span-6" />
                <div className="h-5 w-20 bg-[var(--color-paper-soft)] md:col-span-2" />
              </div>
            ))}
          </div>
        )}

        {!loading && !error && data && data.items.length === 0 && (
          <div className="border-y border-[var(--color-rule)] py-16 text-center">
            <p className="font-serif text-lg text-[var(--color-ink)]">
              По заданным условиям записи не найдены
            </p>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              Попробуйте изменить запрос или сбросить выбранные фильтры.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 border border-[var(--color-ink)] px-5 py-2 text-sm text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)]"
            >
              Показать все записи
            </button>
          </div>
        )}

        {!loading && !error && data && data.items.length > 0 && (
          <div className="divide-y divide-[var(--color-rule)] border-y border-[var(--color-rule)]">
            {data.items.map((item) => {
              const isSaved = savedIds.has(item.id);
              const isLearned = learnedIds.has(item.id);
              const metaParts = [
                `${item.vocabCount} сл.`,
                item.hskLevels.length > 0 ? item.hskLevels.slice(0, 2).join(', ') : 'вне HSK',
              ];
              if (isLearned) metaParts.push('изучено');

              return (
                <article
                  key={item.id}
                  className="group grid items-baseline gap-x-6 gap-y-2 py-5 transition-colors hover:bg-[var(--color-paper-soft)]/55 md:grid-cols-12 md:px-2"
                >
                  <div className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums md:col-span-1">
                    № {String(item.id).padStart(3, '0')}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenIdiom(item.id)}
                    className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-seal)] md:col-span-4"
                  >
                    <div className="font-cjk text-2xl font-medium tracking-wide text-[var(--color-ink)] transition-colors group-hover:text-[var(--color-seal)]">
                      {item.title}
                    </div>
                    <div className="mt-1 font-mono text-xs text-[var(--color-ink-muted)]">
                      {item.pinyin}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenIdiom(item.id)}
                    className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-seal)] md:col-span-5"
                  >
                    <p className="line-clamp-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">
                      {item.translation}
                    </p>
                    <p className="mt-1.5 font-mono text-xs text-[var(--color-ink-muted)]">
                      {metaParts.join(' · ')}
                    </p>
                  </button>

                  <div className="flex items-center justify-end gap-2 md:col-span-2">
                    {isLearned && (
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center text-[var(--color-ink-muted)]"
                        title="Отмечено как изученное"
                      >
                        <Check size={15} />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleSaved(item.id)}
                      aria-label={isSaved ? 'Убрать из избранного' : 'Добавить в избранное'}
                      className={`inline-flex h-9 w-9 items-center justify-center transition-colors ${
                        isSaved
                          ? 'text-[var(--color-seal)]'
                          : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {data && data.totalPages > 1 && (
          <nav
            aria-label="Страницы каталога"
            className="mt-8 flex items-center justify-between gap-4"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-rule)] px-4 py-2 text-sm text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Назад
            </button>

            <span className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
              {data.page} / {data.totalPages}
            </span>

            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => {
                setPage((p) => Math.min(data.totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-rule)] px-4 py-2 text-sm text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Далее
              <ChevronRight size={16} />
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
