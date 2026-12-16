import { useCallback, useEffect, useState } from 'react';

export interface ReaderPrefs {
  showPinyin: boolean;
  showRussian: boolean;
  showVocab: boolean;
  viewMode: 'breakdown' | 'full';
  darkMode: boolean;
}

const BOOKMARKS_KEY = 'chengyu_bookmarks_v1';
const STUDIED_KEY = 'chengyu_studied_v1';
const PREFS_KEY = 'chengyu_prefs_v1';

const DEFAULT_PREFS: ReaderPrefs = {
  showPinyin: true,
  showRussian: true,
  showVocab: true,
  viewMode: 'breakdown',
  darkMode: false,
};

function readNumberSet(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
    }
    return [];
  } catch {
    return [];
  }
}

function readPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useStudyState() {
  const [bookmarks, setBookmarks] = useState<number[]>(() => readNumberSet(BOOKMARKS_KEY));
  const [studied, setStudied] = useState<number[]>(() => readNumberSet(STUDIED_KEY));
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => readPrefs());

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore storage quota errors
    }
  }, [bookmarks]);

  useEffect(() => {
    try {
      localStorage.setItem(STUDIED_KEY, JSON.stringify(studied));
    } catch {
      // ignore storage quota errors
    }
  }, [studied]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota errors
    }
    const root = document.documentElement;
    if (prefs.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [prefs]);

  const toggleBookmark = useCallback((id: number) => {
    setBookmarks((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].sort((a, b) => a - b)
    );
  }, []);

  const toggleStudied = useCallback((id: number) => {
    setStudied((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].sort((a, b) => a - b)
    );
  }, []);

  const updatePrefs = useCallback((patch: Partial<ReaderPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  return {
    bookmarks,
    studied,
    prefs,
    toggleBookmark,
    toggleStudied,
    updatePrefs,
  };
}
