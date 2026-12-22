import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  RotateCcw,
  Shuffle,
  Volume2,
} from 'lucide-react';
import type { IdiomListResponse, IdiomSummary } from '../types';
import { isSpeechSupported, speakChinese, stopSpeaking } from '../utils/speech';

interface FlashcardsViewProps {
  savedIds: Set<number>;
  learnedIds: Set<number>;
  initialDeck?: 'all' | 'saved';
  onOpenIdiom: (id: number) => void;
  onToggleSaved: (id: number) => void;
  onMarkLearned: (id: number) => void;
}

function shuffleList<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function FlashcardsView({
  savedIds,
  learnedIds,
  initialDeck = 'all',
  onOpenIdiom,
  onToggleSaved,
  onMarkLearned,
}: FlashcardsViewProps) {
  const [deckMode, setDeckMode] = useState<'all' | 'saved' | 'unlearned'>(initialDeck);
  const [hskLevel, setHskLevel] = useState('all');
  const [showPinyinHint, setShowPinyinHint] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [seed, setSeed] = useState(0);

  const [cards, setCards] = useState<IdiomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const speechAvailable = isSpeechSupported();

  const savedKey = useMemo(() => [...savedIds].sort((a, b) => a - b).join(','), [savedIds]);

  useEffect(() => {
    setDeckMode(initialDeck);
  }, [initialDeck]);

  useEffect(() => {
    if (deckMode === 'saved' && savedIds.size === 0) {
      setCards([]);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setFlipped(false);
    setIndex(0);

    const params = new URLSearchParams({
      limit: '100',
      page: '1',
      sort: 'id',
    });
    if (deckMode === 'saved') params.set('ids', savedKey);
    if (hskLevel !== 'all') params.set('hsk', hskLevel);

    fetch(`/api/idioms?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Не удалось загрузить карточки');
        return res.json() as Promise<IdiomListResponse>;
      })
      .then((payload) => {
        let pool = payload.items.filter((item) => item.hasStory);
        if (deckMode === 'unlearned') {
          pool = pool.filter((item) => !learnedIds.has(item.id));
        }
        setCards(shuffleList(pool));
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError('Не удалось подготовить колоду карточек.');
        setLoading(false);
      });

    return () => {
      controller.abort();
      stopSpeaking();
    };
  }, [deckMode, hskLevel, savedKey, seed]);

  const current = cards[index] ?? null;

  const goNext = () => {
    setFlipped(false);
    setIndex((i) => (cards.length === 0 ? 0 : (i + 1) % cards.length));
  };

  const goPrev = () => {
    setFlipped(false);
    setIndex((i) => (cards.length === 0 ? 0 : (i - 1 + cards.length) % cards.length));
  };

  const handleKnow = () => {
    if (!current) return;
    onMarkLearned(current.id);
    goNext();
  };

  return (
    <div className="mx-auto max-w-4xl px-6 pb-20 pt-10 md:px-10 md:pt-14">
      <header className="border-b border-[var(--color-rule)] pb-8">
        <p className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
          Самопроверка · {cards.length} карточек в колоде · {learnedIds.size} изучено
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-[var(--color-ink)] md:text-4xl">
          Карточки для повторения
        </h1>
        <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-[var(--color-ink-soft)]">
          Нажмите на карточку, чтобы открыть значение, классический источник и перейти к полному разбору.
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-rule)] py-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { value: 'all', label: 'Общая колода' },
            { value: 'unlearned', label: 'Не изученные' },
            { value: 'saved', label: `Избранное (${savedIds.size})` },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setDeckMode(opt.value as 'all' | 'saved' | 'unlearned')}
              className={`whitespace-nowrap px-3.5 py-1.5 text-sm transition-colors ${
                deckMode === opt.value
                  ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                  : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={hskLevel}
            onChange={(e) => setHskLevel(e.target.value)}
            aria-label="Фильтр по HSK"
            className="border border-[var(--color-rule)] bg-white/70 px-3 py-1.5 font-serif text-sm text-[var(--color-ink)] focus:border-[var(--color-seal)] focus:outline-none"
          >
            <option value="all">Все уровни HSK</option>
            <option value="HSK 5">HSK 5</option>
            <option value="HSK 6">HSK 6</option>
            <option value="HSK 7–9">HSK 7–9</option>
          </select>

          <button
            type="button"
            onClick={() => setShowPinyinHint((v) => !v)}
            className={`whitespace-nowrap border px-3 py-1.5 text-sm transition-colors ${
              showPinyinHint
                ? 'border-[var(--color-ink)] text-[var(--color-ink)]'
                : 'border-[var(--color-rule)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
            }`}
          >
            Пиньинь
          </button>

          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-rule)] px-3 py-1.5 text-sm text-[var(--color-ink-soft)] transition-colors hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
          >
            <Shuffle size={14} />
            Перемешать
          </button>
        </div>
      </div>

      {loading && (
        <div className="mt-10 h-80 border border-[var(--color-rule)] bg-[var(--color-paper-soft)]/60" />
      )}

      {!loading && error && (
        <div className="mt-10 border-y border-[var(--color-rule)] py-14 text-center text-sm text-[var(--color-seal)]">
          {error}
        </div>
      )}

      {!loading && !error && !current && (
        <div className="mt-10 border-y border-[var(--color-rule)] py-16 text-center">
          <p className="font-serif text-xl text-[var(--color-ink)]">
            {deckMode === 'saved'
              ? 'В избранном пока нет карточек'
              : 'В выбранной колоде нет доступных карточек'}
          </p>
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            {deckMode === 'saved'
              ? 'Сохраните несколько чэнъюй в каталоге или переключитесь на общую колоду.'
              : 'Попробуйте выбрать другой уровень HSK.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setDeckMode('all');
              setHskLevel('all');
            }}
            className="mt-6 border border-[var(--color-ink)] px-5 py-2 text-sm text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)]"
          >
            Открыть общую колоду
          </button>
        </div>
      )}

      {!loading && !error && current && (
        <div className="mt-10">
          <div className="mb-3 flex items-center justify-between font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
            <span>
              Карточка {index + 1} из {cards.length} · № {String(current.id).padStart(3, '0')}
            </span>
            <span>
              {current.hskLevels.length > 0 ? current.hskLevels.slice(0, 2).join(', ') : 'вне HSK'}
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((f) => !f)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFlipped((f) => !f);
              }
            }}
            aria-label={flipped ? 'Скрыть перевод' : 'Показать перевод'}
            className="flex min-h-[340px] cursor-pointer flex-col justify-between border border-[var(--color-rule)] bg-white/75 p-8 transition-colors hover:border-[var(--color-ink-muted)] md:p-12"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[var(--color-ink-muted)]">
                {flipped ? 'Значение и источник' : 'Лицевая сторона'}
              </span>
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() => speakChinese(current.speakText, 0.85)}
                    aria-label="Озвучить идиому"
                    className="inline-flex h-9 w-9 items-center justify-center text-[var(--color-ink-soft)] transition-colors hover:text-[var(--color-seal)]"
                  >
                    <Volume2 size={17} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleSaved(current.id)}
                  aria-label={savedIds.has(current.id) ? 'Убрать из избранного' : 'В избранное'}
                  className={`inline-flex h-9 w-9 items-center justify-center transition-colors ${
                    savedIds.has(current.id)
                      ? 'text-[var(--color-seal)]'
                      : 'text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <Bookmark size={17} fill={savedIds.has(current.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            <div className="my-8 text-center">
              <div className="font-cjk text-4xl font-semibold leading-snug tracking-wider text-[var(--color-ink)] md:text-6xl">
                {current.title}
              </div>

              {(showPinyinHint || flipped) && (
                <div className="mt-4 font-mono text-base text-[var(--color-ink-muted)] md:text-lg">
                  {current.pinyin}
                </div>
              )}

              {flipped && (
                <div className="mx-auto mt-7 max-w-2xl border-t border-[var(--color-rule)] pt-6 text-left">
                  <p className="text-base leading-relaxed text-[var(--color-ink)] md:text-lg">
                    {current.translation}
                  </p>
                  {current.sourceZh && (
                    <p className="mt-4 font-mono text-xs text-[var(--color-ink-muted)]">
                      Источник: <span className="font-cjk text-sm text-[var(--color-ink-soft)]">{current.sourceZh}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
              <span>{flipped ? 'Нажмите, чтобы скрыть ответ' : 'Нажмите, чтобы перевернуть'}</span>
              {flipped && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenIdiom(current.id);
                  }}
                  className="border-b border-[var(--color-seal)] pb-0.5 text-sm font-medium text-[var(--color-seal)] hover:opacity-80"
                >
                  Полный разбор
                </button>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-rule)] px-4 py-2 text-sm text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)]"
            >
              <ArrowLeft size={16} />
              Назад
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-rule)] px-4 py-2 text-sm text-[var(--color-ink-soft)] transition-colors hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
              >
                <RotateCcw size={15} />
                Повторить позже
              </button>
              <button
                type="button"
                onClick={handleKnow}
                className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-ink)] bg-[var(--color-ink)] px-5 py-2 text-sm text-[var(--color-paper)] transition-colors hover:border-[var(--color-seal)] hover:bg-[var(--color-seal)]"
              >
                <Check size={16} />
                Знаю
              </button>
            </div>

            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-rule)] px-4 py-2 text-sm text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)]"
            >
              Далее
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
