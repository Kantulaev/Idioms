import { useEffect, useState } from 'react';
import { FileText, Play, Square } from 'lucide-react';

interface TranslationStatus {
  running: boolean;
  cancelRequested: boolean;
  start: number;
  end: number;
  total: number;
  completed: number;
  translatedCount: number;
  skippedCount: number;
  failed: { id: number; error: string }[];
  lastId: number | null;
  totalIdioms: number;
  totalWithEnglish: number;
  range1to200Total: number;
  range1to200Translated: number;
}

interface RawPreview {
  id: number;
  filename: string;
  hasEnglish: boolean;
  content: string;
}

interface TranslateViewProps {
  onOpenIdiom: (id: number) => void;
  onStatsChanged: () => void;
}

export function TranslateView({ onOpenIdiom, onStatsChanged }: TranslateViewProps) {
  const [status, setStatus] = useState<TranslationStatus | null>(null);
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(200);
  const [previewId, setPreviewId] = useState(1);
  const [preview, setPreview] = useState<RawPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/translate/status');
      if (!res.ok) return;
      const data = (await res.json()) as TranslationStatus;
      setStatus(data);
    } catch {
      // Ignore transient poll errors
    }
  };

  const fetchPreview = async (id: number) => {
    try {
      const res = await fetch(`/api/idioms/${id}/raw`);
      if (!res.ok) return;
      const data = (await res.json()) as RawPreview;
      setPreview(data);
    } catch {
      // Ignore preview fetch errors
    }
  };

  useEffect(() => {
    void fetchStatus();
    void fetchPreview(previewId);
  }, []);

  useEffect(() => {
    if (!status?.running) return;
    const timer = window.setInterval(() => {
      void fetchStatus();
      onStatsChanged();
    }, 1500);
    return () => window.clearInterval(timer);
  }, [status?.running, onStatsChanged]);

  const startBatch = async (start: number, end: number) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/translate/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start, end, concurrency: 5 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Не удалось запустить перевод.');
      } else {
        await fetchStatus();
      }
    } catch {
      setError('Сетевая ошибка при запуске пакетного перевода.');
    } finally {
      setBusy(false);
    }
  };

  const stopBatch = async () => {
    await fetch('/api/translate/stop', { method: 'POST' });
    await fetchStatus();
    onStatsChanged();
  };

  const progressPct =
    status && status.total > 0 ? Math.round((status.completed / status.total) * 100) : 0;

  return (
    <div className="mx-auto max-w-5xl px-6 pb-20 pt-10 md:px-10 md:pt-14">
      <header className="border-b border-[var(--color-rule)] pb-8">
        <p className="font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
          {status
            ? `Готово EN: ${status.totalWithEnglish} из ${status.totalIdioms} · Диапазон 1–200: ${status.range1to200Translated} / ${status.range1to200Total}`
            : 'Пакетное добавление английского перевода в Markdown'}
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-[var(--color-ink)] md:text-4xl">
          Перевод файлов .md на английский
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--color-ink-soft)]">
          После русских трудных слов в каждый блок добавляется перевод предложения и разбор тех же
          слов на английском. Уже переведённые файлы пропускаются автоматически.
        </p>
      </header>

      <section className="border-b border-[var(--color-rule)] py-8">
        <div className="flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="block font-mono text-xs text-[var(--color-ink-muted)]">С номера</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={rangeStart}
              onChange={(e) => setRangeStart(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1.5 w-28 border border-[var(--color-rule)] bg-white/75 px-3 py-2 font-mono text-sm tabular-nums focus:border-[var(--color-seal)] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="block font-mono text-xs text-[var(--color-ink-muted)]">По номер</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={rangeEnd}
              onChange={(e) => setRangeEnd(Math.min(1000, Number(e.target.value) || 200))}
              className="mt-1.5 w-28 border border-[var(--color-rule)] bg-white/75 px-3 py-2 font-mono text-sm tabular-nums focus:border-[var(--color-seal)] focus:outline-none"
            />
          </label>

          {!status?.running ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => startBatch(rangeStart, rangeEnd)}
              className="inline-flex items-center gap-2 whitespace-nowrap bg-[var(--color-seal)] px-5 py-2.5 text-sm text-[var(--color-paper)] transition-colors hover:bg-[var(--color-seal-hover)] disabled:opacity-50"
            >
              <Play size={15} />
              Запустить перевод ({rangeStart}–{rangeEnd})
            </button>
          ) : (
            <button
              type="button"
              onClick={stopBatch}
              className="inline-flex items-center gap-2 whitespace-nowrap border border-[var(--color-ink)] px-5 py-2.5 text-sm text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)] hover:text-[var(--color-paper)]"
            >
              <Square size={14} />
              Остановить
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            [1, 200],
            [201, 400],
            [401, 600],
            [601, 800],
            [801, 1000],
          ].map(([s, e]) => (
            <button
              key={`${s}-${e}`}
              type="button"
              onClick={() => {
                setRangeStart(s);
                setRangeEnd(e);
              }}
              className={`whitespace-nowrap px-3 py-1 font-mono text-xs tabular-nums transition-colors ${
                rangeStart === s && rangeEnd === e
                  ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                  : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
              }`}
            >
              {s}–{e}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-5 text-sm leading-relaxed text-[var(--color-seal)]">{error}</p>
        )}

        {status && (status.running || status.completed > 0) && (
          <div className="mt-7 border-t border-[var(--color-rule)] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[var(--color-ink-muted)] tabular-nums">
              <span>
                {status.running ? 'Выполняется перевод' : 'Последний запуск завершён'} ·{' '}
                {status.completed} / {status.total} ({progressPct}%)
              </span>
              <span>
                Переведено: {status.translatedCount} · Пропущено: {status.skippedCount} · Ошибок:{' '}
                {status.failed.length}
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full bg-[var(--color-paper-soft)]">
              <div
                className="h-full bg-[var(--color-seal)] transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {status.failed.length > 0 && (
              <div className="mt-4 space-y-1 text-xs text-[var(--color-seal)]">
                {status.failed.slice(0, 5).map((f) => (
                  <p key={f.id} className="font-mono">
                    № {f.id}: {f.error}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="pt-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[var(--color-ink)]">
              Просмотр исходного Markdown
            </h2>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Проверьте точный формат файла после добавления английского перевода.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {[1, 2, 3].map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setPreviewId(id);
                  void fetchPreview(id);
                }}
                className={`whitespace-nowrap px-3 py-1.5 font-mono text-xs tabular-nums transition-colors ${
                  previewId === id
                    ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                    : 'bg-[var(--color-paper-soft)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
                }`}
              >
                № {id}
              </button>
            ))}

            <button
              type="button"
              onClick={() => onOpenIdiom(previewId)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--color-rule)] px-3 py-1.5 text-xs text-[var(--color-ink)] hover:border-[var(--color-ink)]"
            >
              <FileText size={13} />
              Открыть в ридере
            </button>
          </div>
        </div>

        {preview && (
          <div className="mt-5 border border-[var(--color-rule)] bg-white/75">
            <div className="flex items-center justify-between border-b border-[var(--color-rule)] px-4 py-2.5 font-mono text-xs text-[var(--color-ink-muted)]">
              <span>idioms/{preview.filename}</span>
              <span>{preview.hasEnglish ? 'RU + EN' : 'Только RU'}</span>
            </div>
            <pre className="max-h-[460px] overflow-auto p-5 font-mono text-xs leading-relaxed text-[var(--color-ink)] whitespace-pre-wrap">
              {preview.content}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
