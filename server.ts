import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import type {
  ArchiveStats,
  IdiomDetail,
  IdiomListResponse,
  IdiomSection,
  IdiomSummary,
  VocabItem,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = fs.existsSync(path.join(process.cwd(), 'idioms'))
  ? process.cwd()
  : path.resolve(__dirname, '..');
const IDIOMS_DIR = path.join(ROOT_DIR, 'idioms');

const CYRILLIC_RE = /[А-Яа-яЁё]/;
const LATIN_RE = /[A-Za-z]/;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface IndexedIdiom extends IdiomSummary {
  filename: string;
  pinyinNorm: string;
  searchBlob: string;
}

interface RawVocabEntry {
  word: string;
  pinyin: string;
  meaningWithTag: string;
  meaningOnly: string;
  rawTag: string | null;
}

function normalizePinyin(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanSpeakText(title: string): string {
  return title
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/min/gi, '民')
    .trim();
}

function extractHskTag(meaning: string): { cleanMeaning: string; hsk: string | null; rawTag: string | null } {
  const match = meaning.match(/\(([^)]*(?:HSK|вне HSK|non-HSK|outside HSK)[^)]*)\)\s*$/i);
  if (!match) {
    return { cleanMeaning: meaning.trim(), hsk: null, rawTag: null };
  }
  const inner = match[1];
  const levelMatch = inner.match(/HSK\s*(\d(?:\s*[–-]\s*\d)?)/i);
  let hsk: string | null = null;
  if (levelMatch) {
    hsk = `HSK ${levelMatch[1].replace(/\s+/g, '').replace('-', '–')}`;
  } else if (/вне HSK|non-HSK|outside HSK/i.test(inner)) {
    hsk = 'вне HSK';
  }
  const withoutLevel = inner
    .replace(/,?\s*HSK\s*\d(?:\s*[–-]\s*\d)?/i, '')
    .replace(/,?\s*(?:вне HSK|non-HSK|outside HSK)/i, '')
    .replace(/^,\s*|,\s*$/g, '')
    .trim();
  const baseMeaning = meaning.slice(0, match.index).trim();
  const cleanMeaning = withoutLevel ? `${baseMeaning} (${withoutLevel})` : baseMeaning;
  return { cleanMeaning, hsk, rawTag: inner.trim() };
}

function mapTagToEnglish(rawTag: string | null): string | null {
  if (!rawTag) return null;
  return rawTag
    .replace(/чэнъюй/gi, 'chengyu')
    .replace(/вне HSK/gi, 'non-HSK')
    .replace(/идиома/gi, 'idiom')
    .replace(/устар\./gi, 'archaic')
    .replace(/книжн\./gi, 'literary')
    .replace(/разг\./gi, 'colloquial')
    .replace(/диал\./gi, 'dialect')
    .replace(/собств\./gi, 'proper noun')
    .replace(/имя собств\./gi, 'proper noun')
    .trim();
}

function parseVocabLine(line: string): VocabItem | null {
  const trimmed = line.replace(/^\*\s+/, '').trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*[—–-]\s*(.+)$/);
  if (!match) {
    return {
      word: trimmed,
      pinyin: '',
      meaning: '',
      hsk: null,
    };
  }

  const word = match[1].trim();
  const pinyin = match[2].trim();
  const { cleanMeaning, hsk } = extractHskTag(match[3]);
  return { word, pinyin, meaning: cleanMeaning, hsk };
}

function parseRawVocabLine(line: string): RawVocabEntry | null {
  const trimmed = line.replace(/^\*\s+/, '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*[—–-]\s*(.+)$/);
  if (!match) return null;
  const word = match[1].trim();
  const pinyin = match[2].trim();
  const meaningWithTag = match[3].trim();
  const { cleanMeaning, rawTag } = extractHskTag(meaningWithTag);
  return {
    word,
    pinyin,
    meaningWithTag,
    meaningOnly: cleanMeaning,
    rawTag,
  };
}

function parseSection(block: string): IdiomSection {
  const lines = block
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const zh = lines[0] ?? '';
  const ruParts: string[] = [];
  const enParts: string[] = [];
  const vocab: VocabItem[] = [];
  const vocabEn: VocabItem[] = [];
  let mode: 'ru' | 'en' = 'ru';

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('* ')) {
      const item = parseVocabLine(line);
      if (item) {
        if (mode === 'en') vocabEn.push(item);
        else vocab.push(item);
      }
      continue;
    }

    if (mode === 'ru' && ruParts.length > 0 && !CYRILLIC_RE.test(line) && LATIN_RE.test(line)) {
      mode = 'en';
    }

    if (mode === 'en') {
      enParts.push(line);
    } else {
      ruParts.push(line);
    }
  }

  return {
    zh,
    ru: ruParts.join(' '),
    en: enParts.join(' '),
    vocab,
    vocabEn,
  };
}

function parseIdiomFile(id: number, filename: string, raw: string) {
  const blocks = raw
    .split(/\r?\n---\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const introBlock = blocks[0] ?? '';
  const introLines = introBlock.split(/\r?\n/).map((l) => l.trim());

  let audioRef: string | null = null;
  let title = '';
  let pinyin = '';
  const translationRuParts: string[] = [];
  const translationEnParts: string[] = [];
  const introVocab: VocabItem[] = [];
  const introVocabEn: VocabItem[] = [];
  let introMode: 'ru' | 'en' = 'ru';

  for (const line of introLines) {
    if (!line) continue;
    if (line.startsWith('[') && line.includes('](')) {
      const linkMatch = line.match(/\]\(([^)]+)\)/);
      if (linkMatch) audioRef = linkMatch[1];
      continue;
    }
    if (line.startsWith('# ')) {
      title = line.slice(2).trim();
      continue;
    }
    if (line.startsWith('* ')) {
      const item = parseVocabLine(line);
      if (item) {
        if (introMode === 'en') introVocabEn.push(item);
        else introVocab.push(item);
      }
      continue;
    }
    if (!pinyin) {
      pinyin = line;
      continue;
    }

    if (
      introMode === 'ru' &&
      translationRuParts.length > 0 &&
      !CYRILLIC_RE.test(line) &&
      LATIN_RE.test(line)
    ) {
      introMode = 'en';
    }

    if (introMode === 'en') {
      translationEnParts.push(line);
    } else {
      translationRuParts.push(line);
    }
  }

  if (!title) {
    title = filename.replace(/^\d+\s*-\s*/, '').replace(/\.md$/, '').trim();
  }

  const translation = translationRuParts.join(' ');
  const translationEn = translationEnParts.join(' ');
  let definition: IdiomSection | null = null;
  let source: IdiomSection | null = null;
  const sentences: IdiomSection[] = [];
  let fullStory: string | null = null;
  let summaryDefinition: string | null = null;
  let summarySource: string | null = null;

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];

    if (/^#\s+/.test(block) && /【释义】|【出处】/.test(block)) {
      const defMatch = block.match(/【释义】\*\*\s*(.+)/);
      const srcMatch = block.match(/【出处】\*\*\s*(.+)/);
      if (defMatch) summaryDefinition = defMatch[1].trim();
      if (srcMatch) summarySource = srcMatch[1].trim();
      continue;
    }

    if (block.includes('【典故】')) {
      const storyText = block
        .replace(/^\*\*【典故】\*\*\s*/, '')
        .replace(/^【典故】\s*/, '')
        .trim();
      if (storyText) fullStory = storyText;
      continue;
    }

    const section = parseSection(block);
    if (!definition && /^释义[:：]/.test(section.zh)) {
      definition = {
        zh: section.zh.replace(/^释义[:：]\s*/, ''),
        ru: section.ru.replace(/^Толкование[:：]\s*/i, ''),
        en: section.en.replace(/^(?:Definition|Meaning|Interpretation)[:：]\s*/i, ''),
        vocab: section.vocab,
        vocabEn: section.vocabEn,
      };
      continue;
    }

    if (!source && /^出处[:：]/.test(section.zh)) {
      source = {
        zh: section.zh.replace(/^出处[:：]\s*/, ''),
        ru: section.ru.replace(/^Источник[:：]\s*/i, ''),
        en: section.en.replace(/^Source[:：]\s*/i, ''),
        vocab: section.vocab,
        vocabEn: section.vocabEn,
      };
      continue;
    }

    if (section.zh || section.ru || section.en || section.vocab.length > 0) {
      sentences.push(section);
    }
  }

  const allVocab = [
    ...introVocab,
    ...(definition?.vocab ?? []),
    ...(source?.vocab ?? []),
    ...sentences.flatMap((s) => s.vocab),
  ];

  const hskSet = new Set<string>();
  for (const item of allVocab) {
    if (item.hsk && item.hsk !== 'вне HSK') {
      hskSet.add(item.hsk);
    }
  }

  const hskLevels = [...hskSet].sort((a, b) => {
    const numA = parseInt(a.replace(/\D/g, ''), 10) || 99;
    const numB = parseInt(b.replace(/\D/g, ''), 10) || 99;
    return numA - numB;
  });

  const firstChar = Array.from(title)[0] ?? '';
  const hasEnglish = Boolean(
    translationEn &&
      (!definition || definition.en) &&
      (!source || source.en) &&
      (sentences.length === 0 || sentences.every((s) => Boolean(s.en)))
  );

  return {
    id,
    filename,
    title,
    speakText: cleanSpeakText(title),
    pinyin,
    translation,
    translationEn,
    hasEnglish,
    firstChar,
    hskLevels,
    hasStory: Boolean(fullStory || sentences.length > 0),
    sourceZh: source?.zh ?? summarySource ?? '',
    sourceRu: source?.ru ?? '',
    sourceEn: source?.en ?? '',
    vocabCount: allVocab.length,
    audioRef,
    introVocab,
    introVocabEn,
    definition,
    source,
    sentences,
    fullStory,
    summaryDefinition,
    summarySource,
  };
}

function toSummary(item: IndexedIdiom): IdiomSummary {
  return {
    id: item.id,
    title: item.title,
    speakText: item.speakText,
    pinyin: item.pinyin,
    translation: item.translation,
    translationEn: item.translationEn,
    hasEnglish: item.hasEnglish,
    firstChar: item.firstChar,
    hskLevels: item.hskLevels,
    hasStory: item.hasStory,
    sourceZh: item.sourceZh,
    sourceRu: item.sourceRu,
    sourceEn: item.sourceEn,
    vocabCount: item.vocabCount,
  };
}

function buildIndexedEntry(id: number, filename: string, raw: string): IndexedIdiom {
  const parsed = parseIdiomFile(id, filename, raw);
  const pinyinNorm = normalizePinyin(parsed.pinyin);
  const searchBlob = [
    String(id),
    parsed.title,
    parsed.pinyin,
    pinyinNorm,
    pinyinNorm.replace(/\s+/g, ''),
    parsed.translation,
    parsed.translationEn,
    parsed.sourceZh,
    parsed.sourceRu,
    parsed.sourceEn,
  ]
    .join(' ')
    .toLowerCase();

  return {
    id: parsed.id,
    filename: parsed.filename,
    title: parsed.title,
    speakText: parsed.speakText,
    pinyin: parsed.pinyin,
    translation: parsed.translation,
    translationEn: parsed.translationEn,
    hasEnglish: parsed.hasEnglish,
    firstChar: parsed.firstChar,
    hskLevels: parsed.hskLevels,
    hasStory: parsed.hasStory,
    sourceZh: parsed.sourceZh,
    sourceRu: parsed.sourceRu,
    sourceEn: parsed.sourceEn,
    vocabCount: parsed.vocabCount,
    pinyinNorm,
    searchBlob,
  };
}

function computeStats(indexList: IndexedIdiom[]): ArchiveStats | null {
  if (indexList.length === 0) return null;
  const hskCounter = new Map<string, number>();
  const firstCharCounter = new Map<string, number>();
  let withStory = 0;
  let withEnglish = 0;

  for (const item of indexList) {
    if (item.hasStory) withStory++;
    if (item.hasEnglish) withEnglish++;
    for (const level of item.hskLevels) {
      hskCounter.set(level, (hskCounter.get(level) ?? 0) + 1);
    }
    if (item.firstChar && /[\u4e00-\u9fff]/.test(item.firstChar)) {
      firstCharCounter.set(item.firstChar, (firstCharCounter.get(item.firstChar) ?? 0) + 1);
    }
  }

  const hskCounts = [...hskCounter.entries()]
    .map(([level, count]) => ({ level, count }))
    .sort((a, b) => (parseInt(a.level.replace(/\D/g, ''), 10) || 99) - (parseInt(b.level.replace(/\D/g, ''), 10) || 99));

  const topFirstChars = [...firstCharCounter.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([char, count]) => ({ char, count }));

  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % Math.max(indexList.length, 1);
  const featuredSource =
    indexList.find((item) => item.hasStory && item.id === indexList[dayIndex]?.id) ?? indexList[0];

  return {
    total: indexList.length,
    withStory,
    withEnglish,
    hskCounts,
    topFirstChars,
    featured: toSummary(featuredSource),
  };
}

function loadArchiveIndex() {
  const indexList: IndexedIdiom[] = [];
  const byId = new Map<number, IndexedIdiom>();

  if (!fs.existsSync(IDIOMS_DIR)) {
    return { indexList, byId, sortedIds: [] as number[], stats: null as ArchiveStats | null };
  }

  const files = fs.readdirSync(IDIOMS_DIR).filter((f) => f.endsWith('.md'));

  for (const filename of files) {
    const match = filename.match(/^(\d+)\s*-\s*(.+)\.md$/);
    if (!match) continue;
    const id = parseInt(match[1], 10);
    const fullPath = path.join(IDIOMS_DIR, filename);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const entry = buildIndexedEntry(id, filename, raw);
    indexList.push(entry);
    byId.set(id, entry);
  }

  indexList.sort((a, b) => a.id - b.id);
  const sortedIds = indexList.map((item) => item.id);
  const stats = computeStats(indexList);

  return { indexList, byId, sortedIds, stats };
}

let archive = loadArchiveIndex();

function refreshArchiveEntry(id: number) {
  const existing = archive.byId.get(id);
  if (!existing) return;
  const fullPath = path.join(IDIOMS_DIR, existing.filename);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const updated = buildIndexedEntry(id, existing.filename, raw);
  archive.byId.set(id, updated);
  const idx = archive.indexList.findIndex((item) => item.id === id);
  if (idx !== -1) archive.indexList[idx] = updated;
  archive.stats = computeStats(archive.indexList);
}

interface TranslatableBlock {
  blockIndex: number;
  kind: 'intro' | 'definition' | 'source' | 'sentence';
  baseBlock: string;
  zh: string;
  ru: string;
  vocab: RawVocabEntry[];
  alreadyHasEnglish: boolean;
}

function extractTranslatableBlocks(raw: string): {
  blocks: string[];
  targets: TranslatableBlock[];
} {
  const blocks = raw.split(/\r?\n---\r?\n/).map((b) => b.trim());
  const targets: TranslatableBlock[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!block) continue;

    if (
      block.includes('【典故】') ||
      (/^#\s+/.test(block) && (/【释义】/.test(block) || /【出处】/.test(block)))
    ) {
      continue;
    }

    const rawLines = block.split(/\r?\n/);
    const cleanLines: string[] = [];
    const ruProse: string[] = [];
    const ruVocab: RawVocabEntry[] = [];
    let zh = '';
    let seenPinyin = false;
    let inEnglish = false;

    for (const rawLine of rawLines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        if (!inEnglish) cleanLines.push('');
        continue;
      }

      if (i === 0) {
        if (trimmed.startsWith('[') && trimmed.includes('](')) {
          cleanLines.push(trimmed);
          continue;
        }
        if (trimmed.startsWith('# ')) {
          zh = trimmed.slice(2).trim();
          cleanLines.push(trimmed);
          continue;
        }
        if (!seenPinyin) {
          seenPinyin = true;
          cleanLines.push(trimmed);
          continue;
        }
      } else if (!zh) {
        zh = trimmed;
        cleanLines.push(trimmed);
        continue;
      }

      if (trimmed.startsWith('* ')) {
        if (!inEnglish) {
          cleanLines.push(trimmed);
          const v = parseRawVocabLine(trimmed);
          if (v) ruVocab.push(v);
        }
        continue;
      }

      if (!inEnglish && ruProse.length > 0 && !CYRILLIC_RE.test(trimmed) && LATIN_RE.test(trimmed)) {
        inEnglish = true;
        continue;
      }

      if (!inEnglish) {
        cleanLines.push(trimmed);
        ruProse.push(trimmed);
      }
    }

    if (ruProse.length === 0) continue;

    const baseBlock = cleanLines.join('\n').replace(/\n+$/, '');
    const kind: TranslatableBlock['kind'] =
      i === 0
        ? 'intro'
        : /^释义[:：]/.test(zh)
          ? 'definition'
          : /^出处[:：]/.test(zh)
            ? 'source'
            : 'sentence';

    targets.push({
      blockIndex: i,
      kind,
      baseBlock,
      zh,
      ru: ruProse.join(' '),
      vocab: ruVocab,
      alreadyHasEnglish: inEnglish,
    });
  }

  return { blocks, targets };
}

function formatEnglishPrefix(kind: TranslatableBlock['kind'], text: string): string {
  const cleaned = text.trim();
  if (kind === 'definition' && !/^(?:Definition|Meaning|Interpretation):/i.test(cleaned)) {
    return `Definition: ${cleaned}`;
  }
  if (kind === 'source' && !/^Source:/i.test(cleaned)) {
    return `Source: ${cleaned}`;
  }
  return cleaned;
}

async function translateIdiomFileById(
  id: number,
  force = false
): Promise<{ id: number; status: 'translated' | 'skipped'; sections: number }> {
  const indexed = archive.byId.get(id);
  if (!indexed) {
    throw new Error(`Idiom #${id} not found`);
  }

  const fullPath = path.join(IDIOMS_DIR, indexed.filename);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const { blocks, targets } = extractTranslatableBlocks(raw);

  if (targets.length === 0) {
    return { id, status: 'skipped', sections: 0 };
  }

  if (!force && targets.every((t) => t.alreadyHasEnglish)) {
    return { id, status: 'skipped', sections: targets.length };
  }

  const ai = getAiClient();
  const payload = targets.map((t, idx) => ({
    i: idx,
    kind: t.kind,
    zh: t.zh,
    ru: t.ru,
    vocab: t.vocab.map((v) => ({
      word: v.word,
      pinyin: v.pinyin,
      ru: v.meaningOnly,
    })),
  }));

  const systemInstruction = [
    'You are an expert Chinese-Russian-English translator and sinologist.',
    'Translate each section of a Chinese chengyu study note into natural, idiomatic, accurate English based on both the Chinese original (zh) and the Russian translation (ru).',
    'Rules:',
    '1. Return strictly matching JSON with the exact same number of sections and exact same index `i`.',
    '2. For kind="definition", start `en` with "Definition: ". For kind="source", start `en` with "Source: ".',
    '3. For `vocabEn`, return an array of concise English gloss strings in the EXACT same order and length as `vocab` (do NOT include the Chinese word, pinyin, or HSK tag—only the concise English meaning, e.g. "generously thank, richly reward").',
    '4. Output strictly English (no Russian/Cyrillic characters). Keep historical names and book titles in standard English/Pinyin romanization (e.g., Han Xin, Sima Qian, Records of the Grand Historian).',
  ].join('\n');

  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: JSON.stringify(payload),
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    i: { type: 'integer' },
                    en: { type: 'string' },
                    vocabEn: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                  },
                  required: ['i', 'en', 'vocabEn'],
                },
              },
            },
            required: ['sections'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) throw new Error('Empty response from Gemini');
      const parsed = JSON.parse(rawJson) as {
        sections?: Array<{ i: number; en: string; vocabEn: string[] }>;
      };

      if (!Array.isArray(parsed.sections) || parsed.sections.length !== targets.length) {
        throw new Error(
          `Section count mismatch for #${id}: expected ${targets.length}, got ${parsed.sections?.length ?? 0}`
        );
      }

      const byIndex = new Map<number, { en: string; vocabEn: string[] }>();
      for (const sec of parsed.sections) {
        byIndex.set(sec.i, { en: sec.en, vocabEn: sec.vocabEn });
      }

      const updatedBlocks = [...blocks];

      for (let idx = 0; idx < targets.length; idx++) {
        const target = targets[idx];
        const translated = byIndex.get(idx);
        if (!translated || !translated.en?.trim()) {
          throw new Error(`Missing English sentence for #${id} section ${idx}`);
        }
        if (CYRILLIC_RE.test(translated.en)) {
          throw new Error(`Cyrillic leaked into English sentence for #${id} section ${idx}`);
        }
        if (!Array.isArray(translated.vocabEn) || translated.vocabEn.length !== target.vocab.length) {
          throw new Error(
            `Vocab count mismatch for #${id} section ${idx}: expected ${target.vocab.length}, got ${translated.vocabEn?.length ?? 0}`
          );
        }

        const enSentence = formatEnglishPrefix(target.kind, translated.en);
        const enVocabLines = target.vocab.map((orig, vIdx) => {
          const enMeaning = translated.vocabEn[vIdx]?.trim();
          if (!enMeaning || CYRILLIC_RE.test(enMeaning)) {
            throw new Error(`Invalid English vocab meaning for #${id} section ${idx} item ${vIdx}`);
          }
          const cleanMeaning = enMeaning
            .replace(/\s*\([^)]*(?:HSK|non-HSK|вне HSK)[^)]*\)\s*$/i, '')
            .trim();
          const enTag = mapTagToEnglish(orig.rawTag);
          return enTag
            ? `* ${orig.word} (${orig.pinyin}) — ${cleanMeaning} (${enTag})`
            : `* ${orig.word} (${orig.pinyin}) — ${cleanMeaning}`;
        });

        const addition =
          enVocabLines.length > 0 ? `\n\n${enSentence}\n\n${enVocabLines.join('\n')}` : `\n\n${enSentence}`;
        updatedBlocks[target.blockIndex] = `${target.baseBlock}${addition}`;
      }

      const finalContent = `${updatedBlocks.join('\n\n---\n\n')}\n`;
      fs.writeFileSync(fullPath, finalContent, 'utf8');
      refreshArchiveEntry(id);

      return { id, status: 'translated', sections: targets.length };
    } catch (err) {
      lastError = err;
      const delayMs = Math.min(12000, 1000 * 2 ** attempt);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/stats', (_req, res) => {
    if (!archive.stats) {
      res.status(404).json({ error: 'Архив чэнъюй не найден' });
      return;
    }
    res.json(archive.stats);
  });

  app.get('/api/idioms/random', (_req, res) => {
    const candidates = archive.indexList.filter((item) => item.hasStory);
    const pool = candidates.length > 0 ? candidates : archive.indexList;
    if (pool.length === 0) {
      res.status(404).json({ error: 'Записи не найдены' });
      return;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    res.json(toSummary(chosen));
  });

  app.get('/api/idioms', (req, res) => {
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const hsk = typeof req.query.hsk === 'string' ? req.query.hsk.trim() : '';
    const firstChar = typeof req.query.firstChar === 'string' ? req.query.firstChar.trim() : '';
    const idsParam = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'id';
    const page = Math.max(1, parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? '30'), 10) || 30));

    let results = archive.indexList;

    if (idsParam) {
      const idSet = new Set(
        idsParam
          .split(',')
          .map((v) => parseInt(v.trim(), 10))
          .filter((n) => !Number.isNaN(n))
      );
      results = results.filter((item) => idSet.has(item.id));
    }

    if (firstChar) {
      results = results.filter((item) => item.firstChar === firstChar);
    }

    if (hsk && hsk !== 'all') {
      if (hsk === 'none') {
        results = results.filter((item) => item.hskLevels.length === 0);
      } else {
        results = results.filter((item) => item.hskLevels.includes(hsk));
      }
    }

    if (qRaw) {
      const qLower = qRaw.toLowerCase();
      const qNorm = normalizePinyin(qRaw);
      const qCompact = qNorm.replace(/\s+/g, '');
      results = results.filter(
        (item) =>
          item.searchBlob.includes(qLower) ||
          (qNorm.length > 0 && item.pinyinNorm.includes(qNorm)) ||
          (qCompact.length > 1 && item.pinyinNorm.replace(/\s+/g, '').includes(qCompact))
      );
    }

    const sorted = [...results];
    if (sort === 'pinyin') {
      sorted.sort((a, b) => a.pinyinNorm.localeCompare(b.pinyinNorm));
    } else if (sort === 'vocab') {
      sorted.sort((a, b) => b.vocabCount - a.vocabCount || a.id - b.id);
    } else if (sort === 'id-desc') {
      sorted.sort((a, b) => b.id - a.id);
    } else {
      sorted.sort((a, b) => a.id - b.id);
    }

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const items = sorted.slice(start, start + limit).map(toSummary);

    const payload: IdiomListResponse = {
      items,
      total,
      page: safePage,
      limit,
      totalPages,
    };
    res.json(payload);
  });

  app.get('/api/idioms/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Некорректный номер записи' });
      return;
    }

    const indexed = archive.byId.get(id);
    if (!indexed) {
      res.status(404).json({ error: 'Идиома не найдена' });
      return;
    }

    const fullPath = path.join(IDIOMS_DIR, indexed.filename);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const parsed = parseIdiomFile(id, indexed.filename, raw);

    const pos = archive.sortedIds.indexOf(id);
    const prevId = pos > 0 ? archive.sortedIds[pos - 1] : null;
    const nextId = pos >= 0 && pos < archive.sortedIds.length - 1 ? archive.sortedIds[pos + 1] : null;

    const detail: IdiomDetail = {
      id: parsed.id,
      title: parsed.title,
      speakText: parsed.speakText,
      pinyin: parsed.pinyin,
      translation: parsed.translation,
      translationEn: parsed.translationEn,
      hasEnglish: parsed.hasEnglish,
      firstChar: parsed.firstChar,
      hskLevels: parsed.hskLevels,
      hasStory: parsed.hasStory,
      sourceZh: parsed.sourceZh,
      sourceRu: parsed.sourceRu,
      sourceEn: parsed.sourceEn,
      vocabCount: parsed.vocabCount,
      audioRef: parsed.audioRef,
      introVocab: parsed.introVocab,
      introVocabEn: parsed.introVocabEn,
      definition: parsed.definition,
      source: parsed.source,
      sentences: parsed.sentences,
      fullStory: parsed.fullStory,
      summaryDefinition: parsed.summaryDefinition,
      summarySource: parsed.summarySource,
      prevId,
      nextId,
    };

    res.json(detail);
  });

  app.get('/api/idioms/:id/raw', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Некорректный номер записи' });
      return;
    }
    const indexed = archive.byId.get(id);
    if (!indexed) {
      res.status(404).json({ error: 'Идиома не найдена' });
      return;
    }
    const fullPath = path.join(IDIOMS_DIR, indexed.filename);
    const content = fs.readFileSync(fullPath, 'utf8');
    res.json({ id, filename: indexed.filename, hasEnglish: indexed.hasEnglish, content });
  });

  interface TranslationJob {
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
    startedAt: number | null;
    finishedAt: number | null;
  }

  const job: TranslationJob = {
    running: false,
    cancelRequested: false,
    start: 1,
    end: 200,
    total: 0,
    completed: 0,
    translatedCount: 0,
    skippedCount: 0,
    failed: [],
    lastId: null,
    startedAt: null,
    finishedAt: null,
  };

  app.get('/api/translate/status', (_req, res) => {
    const range1to200 = archive.indexList.filter((i) => i.id >= 1 && i.id <= 200);
    const translatedIn1to200 = range1to200.filter((i) => i.hasEnglish).length;
    res.json({
      ...job,
      totalIdioms: archive.indexList.length,
      totalWithEnglish: archive.indexList.filter((i) => i.hasEnglish).length,
      range1to200Total: range1to200.length,
      range1to200Translated: translatedIn1to200,
    });
  });

  app.post('/api/translate/stop', (_req, res) => {
    if (job.running) {
      job.cancelRequested = true;
    }
    res.json({ ok: true, running: job.running });
  });

  app.post('/api/translate/start', (req, res) => {
    if (job.running) {
      res.status(409).json({ error: 'Пакетный перевод уже выполняется.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Серверный ключ GEMINI_API_KEY не подключён. Проверьте настройки ключа в Settings > Secrets.',
      });
      return;
    }

    const start = Math.max(1, parseInt(String(req.body?.start ?? '1'), 10) || 1);
    const end = Math.min(1000, Math.max(start, parseInt(String(req.body?.end ?? '200'), 10) || 200));
    const concurrency = Math.min(8, Math.max(1, parseInt(String(req.body?.concurrency ?? '5'), 10) || 5));
    const force = Boolean(req.body?.force);

    const ids: number[] = [];
    for (let id = start; id <= end; id++) {
      if (archive.byId.has(id)) ids.push(id);
    }

    job.running = true;
    job.cancelRequested = false;
    job.start = start;
    job.end = end;
    job.total = ids.length;
    job.completed = 0;
    job.translatedCount = 0;
    job.skippedCount = 0;
    job.failed = [];
    job.lastId = null;
    job.startedAt = Date.now();
    job.finishedAt = null;

    let cursor = 0;
    const runWorker = async () => {
      while (cursor < ids.length && !job.cancelRequested) {
        const currentId = ids[cursor++];
        try {
          const result = await translateIdiomFileById(currentId, force);
          if (result.status === 'translated') job.translatedCount++;
          else job.skippedCount++;
          job.lastId = currentId;
        } catch (err) {
          job.failed.push({
            id: currentId,
            error: err instanceof Error ? err.message : String(err),
          });
        } finally {
          job.completed++;
        }
      }
    };

    void Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, () => runWorker()))
      .finally(() => {
        job.running = false;
        job.finishedAt = Date.now();
      });

    res.json({ started: true, start, end, total: ids.length });
  });

  app.post('/api/translate/idiom/:id', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Invalid idiom id' });
      return;
    }
    const force = Boolean(req.body?.force);
    try {
      const result = await translateIdiomFileById(id, force);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Translation failed';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/translate/range', async (req, res) => {
    const start = Math.max(1, parseInt(String(req.body?.start ?? '1'), 10) || 1);
    const end = Math.min(1000, Math.max(start, parseInt(String(req.body?.end ?? start), 10) || start));
    const concurrency = Math.min(12, Math.max(1, parseInt(String(req.body?.concurrency ?? '6'), 10) || 6));
    const force = Boolean(req.body?.force);

    const ids: number[] = [];
    for (let id = start; id <= end; id++) {
      if (archive.byId.has(id)) ids.push(id);
    }

    const translated: number[] = [];
    const skipped: number[] = [];
    const failed: { id: number; error: string }[] = [];
    let cursor = 0;

    async function worker() {
      while (cursor < ids.length) {
        const currentId = ids[cursor++];
        try {
          const result = await translateIdiomFileById(currentId, force);
          if (result.status === 'translated') translated.push(currentId);
          else skipped.push(currentId);
        } catch (err) {
          failed.push({
            id: currentId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, () => worker()));

    res.json({
      start,
      end,
      total: ids.length,
      translatedCount: translated.length,
      skippedCount: skipped.length,
      failedCount: failed.length,
      failed,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.join(ROOT_DIR, 'dist');

  if (isProd && fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const args = process.argv.slice(2);
  const readArg = (name: string): string | undefined => {
    const idx = args.indexOf(name);
    if (idx !== -1 && args[idx + 1]) return args[idx + 1];
    const prefix = `${name}=`;
    const match = args.find((a) => a.startsWith(prefix));
    return match ? match.slice(prefix.length) : undefined;
  };

  const argPort = Number(readArg('--port'));
  const envPort = Number(process.env.PORT);
  const reservedPorts = new Set(
    [process.env.NGINX_PORT, process.env.CONTROL_PLANE_PORT]
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n) && n > 0)
  );
  const defaultPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
  const port =
    Number.isFinite(argPort) && argPort > 0
      ? argPort
      : Number.isFinite(envPort) && envPort > 0 && !reservedPorts.has(envPort)
        ? envPort
        : defaultPort;
  const host = readArg('--host') || '0.0.0.0';

  const server = app.listen(port, host, () => {
    console.log(`Chengyu archive server running on http://${host}:${port} (${archive.indexList.length} idioms indexed)`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
