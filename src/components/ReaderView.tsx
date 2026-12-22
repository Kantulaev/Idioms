import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { IdiomDetail, VocabItem } from '../types';
import { isSpeechSupported, speakChinese, stopSpeaking } from '../utils/speech';
import type { ReaderPrefs } from '../utils/storage';

interface ReaderViewProps {
  idiomId: number;
  prefs: ReaderPrefs;
  savedIds: Set<number>;
  learnedIds: Set<number>;
  onUpdatePrefs: (patch: Partial<ReaderPrefs>) => void;
  onSelectIdiom: (id: number) => void;
  onBackToCatalog: () => void;
  onToggleSaved: (id: number) => void;
  onToggleLearned: (id: number) => void;
}

function VocabPairList({
  itemsRu,
  itemsEn,
  lang,
  onSpeak,
}: {
  itemsRu: VocabItem[];
  itemsEn: VocabItem[];
  lang: 'ru' | 'en' | 'both';
  onSpeak: (text: string) => void;
}) {
  const showRu = lang === 'ru' || lang === 'both' || itemsEn.length === 0;
  const showEn = (lang === 'en' || lang === 'both') && itemsEn.length > 0;

  if (itemsRu.length === 0 && itemsEn.length === 0) return null;

  const baseItems = showRu ? itemsRu : itemsEn;

  return (
    <ul className="space-y-2.5 text-sm">
      {baseItems.map((item, idx) => {
        const enItem = showRu ? itemsEn[idx] : item;
        const ruItem = showRu ? item : undefined;
        return (
          <li
            key={`${item.word}-${idx}`}
            className="border-b border-[var(--color-rule)]/70 pb-2 last:border-b-0 last:pb-0"
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <button
                type="button"
                onClick={() => onSpeak(item.word)}
                className="font-cjk text-base font-medium text-[var(--color-ink)] transition-colors hover:text-[var(--color-seal)]"
                title="Произнести слово"
              >
                {item.word}
              </button>
              {item.pinyin && (
                <span className="font-mono text-xs text-[var(--color-ink-muted)]">
                  {item.pinyin}
                </span>
              )}
              {item.hsk && (
                <span className="font-mono text-[11px] text-[var(--color-ink-muted)]">
                  · {item.hsk}
                </span>
              )}
            </div>
            {showRu && ruItem?.meaning && (
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-ink-soft)]">
                {ruItem.meaning}
              </p>
            )}
            {showEn && enItem?.meaning && (
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                {enItem.meaning}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ReaderView({
  idiomId,
  prefs,
  savedIds,
  learnedIds,
  onUpdatePrefs,
  onSelectIdiom,
  onBackToCatalog,
  onToggleSaved,
  onToggleLearned,
}: ReaderViewProps) {
  const [detail, setDetail] = useState<IdiomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    stopSpeaking();
    setSpeakingKey(null);

    fetch(`/api/idioms/${idiomId}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Не удалось загрузить запись');
        return res.json() as Promise<IdiomDetail>;
      })
      .then((payload) => {
        setDetail(payload);
        setLoading(false);
        window.scrollTo({ top: 0 });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError('Не удалось открыть выбранную запись.');
        setLoading(false);
      });

    return () => {
      controller.abort();
      stopSpeaking();
    };
  }, [idiomId]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      if (total <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [detail]);

  const handleSpeak = (text: string, key = text) => {
    if (!speechAvailable) return;
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    speakChinese(
      text,
      0.86,
      () => setSpeakingKey(null),
      () => setSpeakingKey(null)
    );
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 md:px-10">
        <div className="h-4 w-28 bg-[var(--color-paper-soft)]" />
        <div className="mt-8 h-16 w-72 bg-[var(--color-paper-soft)]" />
        <div className="mt-4 h-5 w-48 bg-[var(--color-paper-soft)]" />
        <div className="mt-10 h-40 w-full bg-[var(--color-paper-soft)]" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 text-center">
        <p className="font-serif text-xl text-[var(--color-ink)]">
          {error ?? 'Запись не найдена'}
        </p>
        <button
          type="button"
          onClick={onBackToCatalog}
          className="mt-6 border border-[var(--color-ink)] px-5 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)]"
        >
          Вернуться в каталог
        </button>
      </div>
    );
  }

  const isSaved = savedIds.has(detail.id);
  const isLearned = learnedIds.has(detail.id);
  const showRu = prefs.lang === 'ru' || prefs.lang === 'both' || !detail.hasEnglish;
  const showEn = (prefs.lang === 'en' || prefs.lang === 'both') && detail.hasEnglish;

  return (
    <div className="relative">
      <div className="fixed left-0 right-0 top-[61px] z-20 h-[2px] bg-transparent">
        <div
          className="h-full bg-[var(--color-seal)] transition-[width] duration-150"
          style={{ width: `${scrollProgress}%` }}
          aria-hidden="true"
        />
      </div>

      <article className="mx-auto max-w-6xl px-6 pb-24 pt-8 md:px-10 md:pt-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-rule)] pb-5">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-[var(--color-ink-soft)] transition-colors hover:text-[var(--color-ink)]"
          >
            <ArrowLeft size={16} />
            К каталогу
          </button>

          <div className="flex items-center gap-5">
            <button
              type="button"
              disabled={detail.prevId === null}
              onClick={() => detail.prevId !== null && onSelectIdiom(detail.prevId)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-[var(--color-ink-soft)] transition-colors hover:text-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowLeft size={15} />
              Пред.
            </button>
            <span className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
              № {String(detail.id).padStart(3, '0')}
            </span>
            <button
              type="button"
              disabled={detail.nextId === null}
              onClick={() => detail.nextId !== null && onSelectIdiom(detail.nextId)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-[var(--color-ink-soft)] transition-colors hover:text-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-35"
            >
              След.
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <header className="border-b border-[var(--color-rule)] py-10 md:py-14">
          <p className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
            № {String(detail.id).padStart(3, '0')}
            {' · '}
            {detail.vocabCount} слов в разборе
            {detail.hskLevels.length > 0 ? ` · ${detail.hskLevels.join(', ')}` : ' · вне HSK'}
            {detail.hasEnglish ? ' · RU / EN' : ''}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-4">
            <h1 className="font-cjk text-balance text-4xl font-semibold leading-tight tracking-wide text-[var(--color-ink)] sm:text-5xl md:text-6xl">
              {detail.title}
            </h1>
            <span
              className="inline-flex h-7 w-7 items-center justify-center border border-[var(--color-seal)] font-cjk text-xs text-[var(--color-seal)] select-none"
              aria-hidden="true"
            >
              典
            </span>
          </div>

          {prefs.showPinyin && (
            <p className="mt-4 font-mono text-base tracking-wide text-[var(--color-ink-muted)] md:text-lg">
              {detail.pinyin}
            </p>
          )}

          {prefs.showTranslation && (
            <div className="mt-5 max-w-3xl space-y-2.5">
              {showRu && (
                <p className="text-lg leading-relaxed text-[var(--color-ink)] md:text-xl">
                  {detail.translation}
                </p>
              )}
              {showEn && detail.translationEn && (
                <p className="text-base leading-relaxed text-[var(--color-ink-soft)] md:text-lg">
                  {detail.translationEn}
                </p>
              )}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleSpeak(detail.speakText, 'title')}
              disabled={!speechAvailable}
              className="inline-flex items-center gap-2 whitespace-nowrap border border-[var(--color-ink)] bg-[var(--color-ink)] px-4 py-2 text-sm text-[var(--color-paper)] transition-colors hover:bg-[var(--color-seal)] hover:border-[var(--color-seal)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {speakingKey === 'title' ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {speakingKey === 'title' ? 'Остановить' : 'Озвучить'}
            </button>

            <button
              type="button"
              onClick={() => onToggleSaved(detail.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap border px-4 py-2 text-sm transition-colors ${
                isSaved
                  ? 'border-[var(--color-seal)] text-[var(--color-seal)]'
                  : 'border-[var(--color-rule)] text-[var(--color-ink)] hover:border-[var(--color-ink)]'
              }`}
            >
              <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
              {isSaved ? 'В избранном' : 'В избранное'}
            </button>

            <button
              type="button"
              onClick={() => onToggleLearned(detail.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap border px-4 py-2 text-sm transition-colors ${
                isLearned
                  ? 'border-[var(--color-ink)] bg-[var(--color-paper-soft)] text-[var(--color-ink)]'
                  : 'border-[var(--color-rule)] text-[var(--color-ink)] hover:border-[var(--color-ink)]'
              }`}
            >
              <Check size={16} />
              {isLearned ? 'Изучено' : 'Отметить изученным'}
            </button>
          </div>
          {!speechAvailable && (
            <p className="mt-3 text-xs text-[var(--color-ink-muted)]">
              Озвучивание недоступно в этом браузере.
            </p>
          )}
        </header>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-rule)] py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ showPinyin: !prefs.showPinyin })}
              className={`whitespace-nowrap px-3 py-1.5 text-xs transition-colors ${
                prefs.showPinyin
                  ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                  : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
              }`}
            >
              Пиньинь
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ showTranslation: !prefs.showTranslation })}
              className={`whitespace-nowrap px-3 py-1.5 text-xs transition-colors ${
                prefs.showTranslation
                  ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                  : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
              }`}
            >
              Перевод
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ showVocab: !prefs.showVocab })}
              className={`whitespace-nowrap px-3 py-1.5 text-xs transition-colors ${
                prefs.showVocab
                  ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                  : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
              }`}
            >
              Лексика
            </button>

            {detail.hasEnglish && (
              <div className="ml-1 flex items-center bg-[var(--color-paper-soft)] p-0.5">
                {(['ru', 'en', 'both'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onUpdatePrefs({ lang: code })}
                    className={`whitespace-nowrap px-2.5 py-1 font-mono text-xs transition-colors ${
                      prefs.lang === code
                        ? 'bg-[var(--color-paper)] text-[var(--color-ink)]'
                        : 'text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {code === 'ru' ? 'RU' : code === 'en' ? 'EN' : 'RU + EN'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {detail.hasStory && (
            <div className="flex items-center bg-[var(--color-paper-soft)] p-0.5">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ mode: 'breakdown' })}
                className={`whitespace-nowrap px-3 py-1 text-xs transition-colors ${
                  prefs.mode === 'breakdown'
                    ? 'bg-[var(--color-paper)] text-[var(--color-ink)]'
                    : 'text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
                }`}
              >
                Попредложный разбор
              </button>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ mode: 'story' })}
                className={`whitespace-nowrap px-3 py-1 text-xs transition-colors ${
                  prefs.mode === 'story'
                    ? 'bg-[var(--color-paper)] text-[var(--color-ink)]'
                    : 'text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
                }`}
              >
                Текст 典故
              </button>
            </div>
          )}
        </div>

        {(detail.introVocab.length > 0 || detail.introVocabEn.length > 0) && prefs.showVocab && (
          <section className="border-b border-[var(--color-rule)] py-7">
            <h2 className="font-mono text-xs text-[var(--color-ink-muted)]">
              Лексика к заголовку
            </h2>
            <div className="mt-4 max-w-3xl">
              <VocabPairList
                itemsRu={detail.introVocab}
                itemsEn={detail.introVocabEn}
                lang={prefs.lang}
                onSpeak={(w) => handleSpeak(w, `intro-${w}`)}
              />
            </div>
          </section>
        )}

        {(detail.definition || detail.source) && (
          <section className="border-b border-[var(--color-rule)] py-8">
            <dl className="divide-y divide-[var(--color-rule)]">
              {detail.definition && (
                <div className="grid gap-6 pb-7 md:grid-cols-12">
                  <dt className="md:col-span-3">
                    <span className="font-cjk text-base text-[var(--color-ink)]">释义</span>
                    <span className="mt-1 block font-mono text-xs text-[var(--color-ink-muted)]">
                      Толкование
                    </span>
                  </dt>
                  <dd className="md:col-span-9">
                    <p className="font-cjk text-lg leading-relaxed text-[var(--color-ink)]">
                      {detail.definition.zh}
                    </p>
                    {prefs.showTranslation && showRu && detail.definition.ru && (
                      <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-[var(--color-ink-soft)]">
                        {detail.definition.ru}
                      </p>
                    )}
                    {prefs.showTranslation && showEn && detail.definition.en && (
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
                        {detail.definition.en}
                      </p>
                    )}
                    {prefs.showVocab &&
                      (detail.definition.vocab.length > 0 || detail.definition.vocabEn.length > 0) && (
                        <div className="mt-5 max-w-2xl border-t border-[var(--color-rule)]/70 pt-4">
                          <VocabPairList
                            itemsRu={detail.definition.vocab}
                            itemsEn={detail.definition.vocabEn}
                            lang={prefs.lang}
                            onSpeak={(w) => handleSpeak(w, `def-${w}`)}
                          />
                        </div>
                      )}
                  </dd>
                </div>
              )}

              {detail.source && (
                <div className="grid gap-6 pt-7 md:grid-cols-12">
                  <dt className="md:col-span-3">
                    <span className="font-cjk text-base text-[var(--color-ink)]">出处</span>
                    <span className="mt-1 block font-mono text-xs text-[var(--color-ink-muted)]">
                      Источник
                    </span>
                  </dt>
                  <dd className="md:col-span-9">
                    <p className="font-cjk text-lg leading-relaxed text-[var(--color-ink)]">
                      {detail.source.zh}
                    </p>
                    {prefs.showTranslation && showRu && detail.source.ru && (
                      <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--color-ink-soft)]">
                        {detail.source.ru}
                      </p>
                    )}
                    {prefs.showTranslation && showEn && detail.source.en && (
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
                        {detail.source.en}
                      </p>
                    )}
                    {prefs.showVocab &&
                      (detail.source.vocab.length > 0 || detail.source.vocabEn.length > 0) && (
                        <div className="mt-5 max-w-2xl border-t border-[var(--color-rule)]/70 pt-4">
                          <VocabPairList
                            itemsRu={detail.source.vocab}
                            itemsEn={detail.source.vocabEn}
                            lang={prefs.lang}
                            onSpeak={(w) => handleSpeak(w, `src-${w}`)}
                          />
                        </div>
                      )}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        )}

        {detail.hasStory && prefs.mode === 'breakdown' && detail.sentences.length > 0 && (
          <section className="pt-10">
            <h2 className="font-serif text-2xl font-semibold text-[var(--color-ink)]">
              История происхождения
            </h2>
            <div className="mt-6 divide-y divide-[var(--color-rule)] border-t border-[var(--color-rule)]">
              {detail.sentences.map((sentence, idx) => (
                <div
                  key={idx}
                  className="grid gap-8 py-8 lg:grid-cols-12 lg:items-start"
                >
                  <div className={prefs.showVocab ? 'lg:col-span-7' : 'lg:col-span-10'}>
                    <div className="flex items-start justify-between gap-4">
                      <span className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {speechAvailable && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(sentence.zh, `sent-${idx}`)}
                          aria-label="Озвучить предложение"
                          className={`p-1 transition-colors ${
                            speakingKey === `sent-${idx}`
                              ? 'text-[var(--color-seal)]'
                              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                          }`}
                        >
                          <Volume2 size={15} />
                        </button>
                      )}
                    </div>
                    <p className="mt-2 font-cjk text-xl leading-[1.9] text-[var(--color-ink)] md:text-2xl">
                      {sentence.zh}
                    </p>
                    {prefs.showTranslation && showRu && sentence.ru && (
                      <p className="mt-3.5 max-w-2xl text-base leading-relaxed text-[var(--color-ink-soft)]">
                        {sentence.ru}
                      </p>
                    )}
                    {prefs.showTranslation && showEn && sentence.en && (
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-muted)]">
                        {sentence.en}
                      </p>
                    )}
                  </div>

                  {prefs.showVocab && (sentence.vocab.length > 0 || sentence.vocabEn.length > 0) && (
                    <aside className="border-t border-[var(--color-rule)]/70 pt-4 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                      <VocabPairList
                        itemsRu={sentence.vocab}
                        itemsEn={sentence.vocabEn}
                        lang={prefs.lang}
                        onSpeak={(w) => handleSpeak(w, `s${idx}-${w}`)}
                      />
                    </aside>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {detail.hasStory && prefs.mode === 'story' && detail.fullStory && (
          <section className="mx-auto max-w-3xl pt-12">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--color-rule)] pb-4">
              <h2 className="font-cjk text-2xl font-semibold text-[var(--color-ink)]">
                典故
              </h2>
              {speechAvailable && (
                <button
                  type="button"
                  onClick={() => handleSpeak(detail.fullStory ?? '', 'full-story')}
                  className="inline-flex items-center gap-1.5 text-sm text-[var(--color-ink-soft)] transition-colors hover:text-[var(--color-seal)]"
                >
                  {speakingKey === 'full-story' ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  {speakingKey === 'full-story' ? 'Остановить' : 'Озвучить весь текст'}
                </button>
              )}
            </div>
            <p className="mt-7 font-cjk text-xl leading-[2.15] tracking-wide text-[var(--color-ink)] md:text-2xl">
              {detail.fullStory}
            </p>
            {prefs.showTranslation && detail.sentences.length > 0 && (
              <div className="mt-10 space-y-6 border-t border-[var(--color-rule)] pt-7">
                {showRu && (
                  <div>
                    <h3 className="font-mono text-xs text-[var(--color-ink-muted)]">
                      Перевод предания (RU)
                    </h3>
                    <p className="mt-3 text-base leading-[1.85] text-[var(--color-ink-soft)]">
                      {detail.sentences.map((s) => s.ru).filter(Boolean).join(' ')}
                    </p>
                  </div>
                )}
                {showEn && detail.sentences.some((s) => s.en) && (
                  <div>
                    <h3 className="font-mono text-xs text-[var(--color-ink-muted)]">
                      Origin Story (EN)
                    </h3>
                    <p className="mt-3 text-base leading-[1.85] text-[var(--color-ink-muted)]">
                      {detail.sentences.map((s) => s.en).filter(Boolean).join(' ')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {!detail.hasStory && (
          <section className="mx-auto max-w-2xl py-12 text-center">
            <p className="font-serif text-base leading-relaxed text-[var(--color-ink-soft)]">
              Для этой записи в исходном архиве нет текстовой истории происхождения.
            </p>
          </section>
        )}

        <footer className="mt-14 flex items-center justify-between gap-4 border-t border-[var(--color-rule)] pt-8">
          <button
            type="button"
            disabled={detail.prevId === null}
            onClick={() => detail.prevId !== null && onSelectIdiom(detail.prevId)}
            className="inline-flex items-center gap-2 whitespace-nowrap border border-[var(--color-rule)] px-4 py-2.5 text-sm text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowLeft size={16} />
            Предыдущая запись
          </button>

          <button
            type="button"
            disabled={detail.nextId === null}
            onClick={() => detail.nextId !== null && onSelectIdiom(detail.nextId)}
            className="inline-flex items-center gap-2 whitespace-nowrap border border-[var(--color-rule)] px-4 py-2.5 text-sm text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            Следующая запись
            <ArrowRight size={16} />
          </button>
        </footer>
      </article>
    </div>
  );
}
