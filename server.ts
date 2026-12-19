import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import type {
  CatalogStats,
  IdiomDetail,
  IdiomSummary,
  StudySegment,
  VocabEntry,
  VocabItem,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface IndexedIdiom extends IdiomDetail {
  searchBlob: string;
}

function stripAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function cleanLine(line: string): string {
  return line.replace(/^[\s\u00A0\u3000]+|[\s\u00A0\u3000]+$/g, '');
}

function extractDynasty(source: string): string {
  if (!source) return '';
  const cleaned = source.replace(/^【?出处】?[:：]?\s*/, '').trim();
  const knownDynasties = [
    '先秦',
    '春秋',
    '战国',
    '秦',
    '西汉',
    '东汉',
    '汉',
    '三国',
    '西晋',
    '东晋',
    '晋',
    '南北朝',
    '南朝',
    '北朝',
    '隋',
    '唐',
    '五代',
    '北宋',
    '南宋',
    '宋',
    '元',
    '明',
    '清',
    '近代',
    '现代',
  ];
  for (const d of knownDynasties) {
    if (cleaned.startsWith(d)) return d;
  }
  const dotIdx = cleaned.indexOf('·');
  if (dotIdx > 0 && dotIdx <= 4) {
    return cleaned.slice(0, dotIdx);
  }
  return '';
}

function normalizeHskTag(rawTag: string): string {
  const lower = rawTag.toLowerCase();
  const match = lower.match(/hsk\s*([1-6])/);
  if (match) {
    return `HSK ${match[1]}`;
  }
  if (lower.includes('вне hsk')) {
    return 'Вне HSK';
  }
  return 'Вне HSK';
}

function parseVocabLine(line: string): VocabItem | null {
  const trimmed = line.replace(/^\*\s+/, '').trim();
  // Format: 词 (pinyin) — Russian meaning (HSK 5 / вне HSK)
  const match = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*[—–-]\s*(.+)$/);
  if (!match) return null;

  const word = match[1].trim();
  const pinyin = match[2].trim();
  let rest = match[3].trim();
  let hskLevel = 'Вне HSK';

  const parenMatch = rest.match(/\(([^()]*)\)\s*$/);
  if (parenMatch) {
    const tag = parenMatch[1];
    if (/hsk/i.test(tag)) {
      hskLevel = normalizeHskTag(tag);
      rest = rest.slice(0, parenMatch.index).trim();
    }
  }

  return {
    word,
    pinyin,
    meaning: rest,
    hskLevel,
  };
}

function hasCyrillic(text: string): boolean {
  return /[А-Яа-яЁё]/.test(text);
}

function parseMarkdownFile(filename: string, raw: string): IndexedIdiom | null {
  const fileMatch = filename.match(/^(\d+)\s*-\s*(.+)\.md$/);
  if (!fileMatch) return null;

  const id = Number.parseInt(fileMatch[1], 10);
  const titleFromFile = fileMatch[2].trim();
  const normalized = raw.replace(/\r\n/g, '\n');
  const isBilingual = hasCyrillic(normalized);

  // Strip the top audio link line if present
  const withoutAudio = normalized.replace(/^\[🔊[^\]]*\]\([^)]*\)\s*\n?/, '').trim();

  if (!isBilingual) {
    // Classic Chinese-only format
    const lines = withoutAudio.split('\n').map(cleanLine).filter(Boolean);
    let title = titleFromFile;
    let zhMeaning = '';
    let zhSource = '';
    const storyLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('# ')) {
        title = line.slice(2).trim() || titleFromFile;
        continue;
      }
      if (line === title || line === titleFromFile) {
        continue;
      }
      if (/^【?释义】?[:：]?/.test(line)) {
        zhMeaning = line.replace(/^【?释义】?[:：]?\s*/, '').trim();
        continue;
      }
      if (/^【?出处】?[:：]?/.test(line)) {
        zhSource = line.replace(/^【?出处】?[:：]?\s*/, '').trim();
        continue;
      }
      if (line === '---' || line === '**【典故】**') {
        continue;
      }
      storyLines.push(line);
    }

    const dynasty = extractDynasty(zhSource);
    const searchBlob = stripAccents(
      `${id} ${title} ${zhMeaning} ${zhSource} ${dynasty}`
    );

    return {
      id,
      title,
      filename,
      pinyin: '',
      ruSummary: '',
      zhMeaning,
      zhSource,
      dynasty,
      hasRussian: false,
      vocabCount: 0,
      segmentCount: storyLines.length,
      segments: [],
      fullZhStory: storyLines,
      rawMarkdown: normalized,
      prevId: null,
      nextId: null,
      searchBlob,
    };
  }

  // Bilingual Russian + Pinyin + HSK annotated format
  const rawBlocks = withoutAudio.split(/\n---+\n/);
  let title = titleFromFile;
  let pinyin = '';
  let ruSummary = '';
  let zhMeaning = '';
  let zhSource = '';
  const segments: StudySegment[] = [];
  const fullZhStory: string[] = [];
  let inSummaryFooter = false;

  for (let i = 0; i < rawBlocks.length; i++) {
    const block = rawBlocks[i].trim();
    if (!block) continue;

    const lines = block.split('\n').map(cleanLine).filter(Boolean);
    if (lines.length === 0) continue;

    // Detect the bottom Chinese-only summary block (starts with second `# Title` or `**【典故】**`)
    if (
      i > 0 &&
      (lines[0].startsWith('# ') ||
        lines[0].startsWith('**【典故】**') ||
        lines.some((l) => l.startsWith('> **【释义】**')))
    ) {
      inSummaryFooter = true;
    }

    if (inSummaryFooter) {
      for (const line of lines) {
        if (line.startsWith('# ') || line.startsWith('**【典故】**')) continue;
        if (line.startsWith('>')) {
          const stripped = line.replace(/^>\s*/, '').replace(/\*\*/g, '').trim();
          if (stripped.startsWith('【释义】') && !zhMeaning) {
            zhMeaning = stripped.replace(/^【释义】\s*/, '').trim();
          } else if (stripped.startsWith('【出处】') && !zhSource) {
            zhSource = stripped.replace(/^【出处】\s*/, '').trim();
          }
          continue;
        }
        fullZhStory.push(line);
      }
      continue;
    }

    const vocab: VocabItem[] = [];
    const contentLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('* ')) {
        const parsedVocab = parseVocabLine(line);
        if (parsedVocab) {
          vocab.push(parsedVocab);
        }
      } else {
        contentLines.push(line);
      }
    }

    if (i === 0) {
      // Header block: # Title, Pinyin, Russian summary
      const firstLine = contentLines[0] || '';
      if (firstLine.startsWith('# ')) {
        title = firstLine.slice(2).trim() || titleFromFile;
        pinyin = contentLines[1] || '';
        ruSummary = contentLines.slice(2).join(' ');
      } else {
        pinyin = contentLines[0] || '';
        ruSummary = contentLines.slice(1).join(' ');
      }

      if (vocab.length > 0) {
        segments.push({
          type: 'header',
          zh: title,
          pinyin,
          ru: ruSummary,
          vocab,
        });
      }
      continue;
    }

    // Standard study segment: [0]=Chinese, [1]=Russian (or optional Pinyin followed by Russian)
    const zh = contentLines[0] || '';
    let segPinyin = '';
    let ru = '';
    if (contentLines.length >= 2) {
      if (!hasCyrillic(contentLines[1]) && !/[\u4e00-\u9fff]/.test(contentLines[1])) {
        segPinyin = contentLines[1];
        ru = contentLines.slice(2).join(' ');
      } else {
        ru = contentLines.slice(1).join(' ');
      }
    }

    let type: StudySegment['type'] = 'story';
    if (/^【?释义】?[:：]/.test(zh)) {
      type = 'meaning';
      if (!zhMeaning) {
        zhMeaning = zh.replace(/^【?释义】?[:：]\s*/, '').trim();
      }
    } else if (/^【?出处】?[:：]/.test(zh)) {
      type = 'source';
      if (!zhSource) {
        zhSource = zh.replace(/^【?出处】?[:：]\s*/, '').trim();
      }
    }

    segments.push({
      type,
      zh,
      pinyin: segPinyin,
      ru,
      vocab,
    });
  }

  // Fallback fullZhStory if the file didn't have the bottom 【典故】 section
  if (fullZhStory.length === 0) {
    const storyParts = segments
      .filter((s) => s.type === 'story' && s.zh)
      .map((s) => s.zh);
    if (storyParts.length > 0) {
      fullZhStory.push(storyParts.join('。') + '。');
    }
  }

  const totalVocab = segments.reduce((acc, s) => acc + s.vocab.length, 0);
  const dynasty = extractDynasty(zhSource);
  const compactPinyin = stripAccents(pinyin).replace(/\s+/g, '');
  const searchBlob = stripAccents(
    `${id} ${title} ${pinyin} ${compactPinyin} ${ruSummary} ${zhMeaning} ${zhSource} ${dynasty}`
  );

  return {
    id,
    title,
    filename,
    pinyin,
    ruSummary,
    zhMeaning,
    zhSource,
    dynasty,
    hasRussian: true,
    vocabCount: totalVocab,
    segmentCount: segments.length,
    segments,
    fullZhStory,
    rawMarkdown: normalized,
    prevId: null,
    nextId: null,
    searchBlob,
  };
}

function loadCorpus(): {
  idioms: IndexedIdiom[];
  byId: Map<number, IndexedIdiom>;
  vocabList: VocabEntry[];
  stats: CatalogStats;
} {
  const idiomsDir = path.join(ROOT_DIR, 'idioms');
  const files = fs
    .readdirSync(idiomsDir)
    .filter((name) => /^\d+\s*-\s*.+\.md$/.test(name));

  const idioms: IndexedIdiom[] = [];
  for (const filename of files) {
    const fullPath = path.join(idiomsDir, filename);
    const content = fs.readFileSync(fullPath, 'utf-8');
    const parsed = parseMarkdownFile(filename, content);
    if (parsed) {
      idioms.push(parsed);
    }
  }

  idioms.sort((a, b) => a.id - b.id);

  const byId = new Map<number, IndexedIdiom>();
  for (let i = 0; i < idioms.length; i++) {
    idioms[i].prevId = i > 0 ? idioms[i - 1].id : null;
    idioms[i].nextId = i < idioms.length - 1 ? idioms[i + 1].id : null;
    byId.set(idioms[i].id, idioms[i]);
  }

  // Aggregate unique HSK vocabulary across all bilingual idioms
  const vocabMap = new Map<
    string,
    {
      word: string;
      pinyin: string;
      meaning: string;
      hskLevel: string;
      idiomIds: Set<number>;
      sampleIdiomTitle: string;
    }
  >();

  const dynastyCounts = new Map<string, number>();

  for (const idiom of idioms) {
    if (idiom.dynasty) {
      dynastyCounts.set(idiom.dynasty, (dynastyCounts.get(idiom.dynasty) || 0) + 1);
    }
    for (const seg of idiom.segments) {
      for (const v of seg.vocab) {
        const key = `${v.word}__${v.hskLevel}`;
        const existing = vocabMap.get(key);
        if (existing) {
          existing.idiomIds.add(idiom.id);
        } else {
          vocabMap.set(key, {
            word: v.word,
            pinyin: v.pinyin,
            meaning: v.meaning,
            hskLevel: v.hskLevel,
            idiomIds: new Set([idiom.id]),
            sampleIdiomTitle: idiom.title,
          });
        }
      }
    }
  }

  const hskBreakdown: Record<string, number> = {};
  const vocabList: VocabEntry[] = Array.from(vocabMap.values())
    .map((entry) => {
      hskBreakdown[entry.hskLevel] = (hskBreakdown[entry.hskLevel] || 0) + 1;
      const ids = Array.from(entry.idiomIds).sort((a, b) => a - b);
      return {
        word: entry.word,
        pinyin: entry.pinyin,
        meaning: entry.meaning,
        hskLevel: entry.hskLevel,
        idiomIds: ids,
        sampleIdiomTitle: entry.sampleIdiomTitle,
        count: ids.length,
      };
    })
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'zh-CN'));

  const dynasties = Array.from(dynastyCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 14);

  const bilingualCount = idioms.filter((i) => i.hasRussian).length;

  const stats: CatalogStats = {
    total: idioms.length,
    bilingualCount,
    chineseOnlyCount: idioms.length - bilingualCount,
    uniqueVocabCount: vocabList.length,
    hskBreakdown,
    dynasties,
  };

  return { idioms, byId, vocabList, stats };
}

function toSummary(idiom: IndexedIdiom): IdiomSummary {
  return {
    id: idiom.id,
    title: idiom.title,
    filename: idiom.filename,
    pinyin: idiom.pinyin,
    ruSummary: idiom.ruSummary,
    zhMeaning: idiom.zhMeaning,
    zhSource: idiom.zhSource,
    dynasty: idiom.dynasty,
    hasRussian: idiom.hasRussian,
    vocabCount: idiom.vocabCount,
    segmentCount: idiom.segmentCount,
  };
}

async function startServer() {
  const startTime = Date.now();
  const { idioms, byId, vocabList, stats } = loadCorpus();
  console.log(
    `Loaded ${idioms.length} idioms (${stats.bilingualCount} bilingual, ${stats.uniqueVocabCount} vocab items) in ${Date.now() - startTime}ms`
  );

  const app = express();

  app.get('/api/stats', (_req: Request, res: Response) => {
    res.json(stats);
  });

  app.get('/api/idioms', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? stripAccents(req.query.q.trim()) : '';
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const dynasty = typeof req.query.dynasty === 'string' ? req.query.dynasty.trim() : '';
    const idsParam = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(
      200,
      Math.max(1, Number.parseInt(String(req.query.limit || '60'), 10) || 60)
    );

    let filtered = idioms;

    if (idsParam) {
      const idSet = new Set(
        idsParam
          .split(',')
          .map((s) => Number.parseInt(s, 10))
          .filter((n) => Number.isFinite(n))
      );
      filtered = filtered.filter((item) => idSet.has(item.id));
    }

    if (filter === 'bilingual') {
      filtered = filtered.filter((item) => item.hasRussian);
    } else if (filter === 'original') {
      filtered = filtered.filter((item) => !item.hasRussian);
    }

    if (dynasty) {
      filtered = filtered.filter((item) => item.dynasty === dynasty);
    }

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      filtered = filtered.filter((item) =>
        tokens.every((token) => item.searchBlob.includes(token))
      );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const items = filtered.slice(start, start + limit).map(toSummary);

    res.json({
      items,
      total,
      page: safePage,
      limit,
      totalPages,
    });
  });

  app.get('/api/idioms/random', (req: Request, res: Response) => {
    const bilingualOnly = req.query.bilingual === 'true';
    const pool = bilingualOnly ? idioms.filter((i) => i.hasRussian) : idioms;
    if (pool.length === 0) {
      res.status(404).json({ error: 'No idioms available' });
      return;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    res.json(toSummary(chosen));
  });

  app.get('/api/idioms/:id', (req: Request, res: Response) => {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid idiom ID' });
      return;
    }
    const found = byId.get(id);
    if (!found) {
      res.status(404).json({ error: 'Idiom not found' });
      return;
    }
    const { searchBlob: _ignored, ...detail } = found;
    res.json(detail);
  });

  app.get('/api/vocab', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? stripAccents(req.query.q.trim()) : '';
    const level = typeof req.query.level === 'string' ? req.query.level.trim() : 'all';
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(
      120,
      Math.max(1, Number.parseInt(String(req.query.limit || '60'), 10) || 60)
    );

    let filtered = vocabList;
    if (level && level !== 'all') {
      filtered = filtered.filter((v) => v.hskLevel === level);
    }
    if (q) {
      filtered = filtered.filter((v) =>
        stripAccents(`${v.word} ${v.pinyin} ${v.meaning}`).includes(q)
      );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const items = filtered.slice(start, start + limit);

    res.json({
      items,
      total,
      page: safePage,
      limit,
      totalPages,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
