export interface VocabItem {
  word: string;
  pinyin: string;
  meaning: string;
  hsk: string | null;
}

export interface IdiomSection {
  zh: string;
  ru: string;
  en: string;
  vocab: VocabItem[];
  vocabEn: VocabItem[];
}

export interface IdiomSummary {
  id: number;
  title: string;
  speakText: string;
  pinyin: string;
  translation: string;
  translationEn: string;
  hasEnglish: boolean;
  firstChar: string;
  hskLevels: string[];
  hasStory: boolean;
  sourceZh: string;
  sourceRu: string;
  sourceEn: string;
  vocabCount: number;
}

export interface IdiomDetail extends IdiomSummary {
  audioRef: string | null;
  introVocab: VocabItem[];
  introVocabEn: VocabItem[];
  definition: IdiomSection | null;
  source: IdiomSection | null;
  sentences: IdiomSection[];
  fullStory: string | null;
  summaryDefinition: string | null;
  summarySource: string | null;
  prevId: number | null;
  nextId: number | null;
}

export interface IdiomListResponse {
  items: IdiomSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ArchiveStats {
  total: number;
  withStory: number;
  withEnglish: number;
  hskCounts: { level: string; count: number }[];
  topFirstChars: { char: string; count: number }[];
  featured: IdiomSummary;
}
