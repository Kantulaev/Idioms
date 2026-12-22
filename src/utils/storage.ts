const SAVED_KEY = 'chengyu_saved_ids_v1';
const LEARNED_KEY = 'chengyu_learned_ids_v1';
const PREFS_KEY = 'chengyu_reader_prefs_v1';
const LAST_ID_KEY = 'chengyu_last_id_v1';

export interface ReaderPrefs {
  showPinyin: boolean;
  showTranslation: boolean;
  showVocab: boolean;
  mode: 'breakdown' | 'story';
  lang: 'ru' | 'en' | 'both';
}

export const DEFAULT_PREFS: ReaderPrefs = {
  showPinyin: true,
  showTranslation: true,
  showVocab: true,
  mode: 'breakdown',
  lang: 'both',
};

function readNumberSet(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  } catch {
    return [];
  }
}

export function loadSavedIds(): number[] {
  return readNumberSet(SAVED_KEY);
}

export function saveSavedIds(ids: number[]): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLearnedIds(): number[] {
  return readNumberSet(LEARNED_KEY);
}

export function saveLearnedIds(ids: number[]): void {
  try {
    localStorage.setItem(LEARNED_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadReaderPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      showPinyin: typeof parsed.showPinyin === 'boolean' ? parsed.showPinyin : true,
      showTranslation: typeof parsed.showTranslation === 'boolean' ? parsed.showTranslation : true,
      showVocab: typeof parsed.showVocab === 'boolean' ? parsed.showVocab : true,
      mode: parsed.mode === 'story' ? 'story' : 'breakdown',
      lang: parsed.lang === 'ru' || parsed.lang === 'en' || parsed.lang === 'both' ? parsed.lang : 'both',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveReaderPrefs(prefs: ReaderPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLastId(): number {
  try {
    const raw = localStorage.getItem(LAST_ID_KEY);
    const num = raw ? parseInt(raw, 10) : NaN;
    return Number.isFinite(num) && num > 0 ? num : 1;
  } catch {
    return 1;
  }
}

export function saveLastId(id: number): void {
  try {
    localStorage.setItem(LAST_ID_KEY, String(id));
  } catch {
    // Ignore storage quota errors
  }
}
