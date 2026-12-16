export interface VocabItem {
  word: string;
  pinyin: string;
  meaning: string;
  hskLevel: string; // e.g. "HSK 4", "HSK 5", "HSK 6", "Вне HSK"
}

export interface StudySegment {
  type: 'meaning' | 'source' | 'story' | 'header';
  zh: string;
  pinyin: string;
  ru: string;
  vocab: VocabItem[];
}

export interface IdiomSummary {
  id: number;
  title: string;
  filename: string;
  pinyin: string;
  ruSummary: string;
  zhMeaning: string;
  zhSource: string;
  dynasty: string;
  hasRussian: boolean;
  vocabCount: number;
  segmentCount: number;
}

export interface IdiomDetail extends IdiomSummary {
  segments: StudySegment[];
  fullZhStory: string[];
  rawMarkdown: string;
  prevId: number | null;
  nextId: number | null;
}

export interface VocabEntry {
  word: string;
  pinyin: string;
  meaning: string;
  hskLevel: string;
  idiomIds: number[];
  sampleIdiomTitle: string;
  count: number;
}

export interface CatalogStats {
  total: number;
  bilingualCount: number;
  chineseOnlyCount: number;
  uniqueVocabCount: number;
  hskBreakdown: Record<string, number>;
  dynasties: Array<{ name: string; count: number }>;
}
