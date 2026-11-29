import type { LearningPack } from '../types';
import type { SavedVocabularyItem } from './storage';
import type { MasterySummary } from './masteryStorage';

export interface RecallTargetWord {
  word: string;
  normalized: string;
  sourceLabel: string;
  hint?: string;
  contextClue?: string;
  priority: 'missed' | 'dictionary' | 'lesson' | 'document';
}

export interface EvaluatedRecallToken {
  token: string;
  normalized: string;
  status: 'matched' | 'close' | 'neutral';
  matchedTarget?: RecallTargetWord;
}

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'all', 'also', 'always', 'among',
  'and', 'another', 'any', 'are', 'around', 'because', 'been', 'before', 'being',
  'below', 'between', 'both', 'but', 'can', 'could', 'did', 'does', 'doing', 'done',
  'down', 'during', 'each', 'even', 'every', 'few', 'for', 'from', 'further', 'get',
  'got', 'had', 'has', 'have', 'having', 'her', 'here', 'hers', 'herself', 'him',
  'himself', 'his', 'how', 'into', 'its', 'itself', 'just', 'like', 'made', 'make',
  'many', 'may', 'more', 'most', 'much', 'must', 'need', 'never', 'new', 'not',
  'now', 'off', 'often', 'once', 'one', 'only', 'other', 'our', 'ours', 'out',
  'over', 'own', 'same', 'she', 'should', 'since', 'some', 'such', 'than', 'that',
  'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they',
  'this', 'those', 'through', 'time', 'too', 'under', 'until', 'very', 'want',
  'was', 'way', 'well', 'were', 'what', 'when', 'where', 'which', 'while', 'who',
  'whom', 'why', 'will', 'with', 'without', 'would', 'you', 'your', 'yours',
]);

export function normalizeWordToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[^a-z0-9\u00C0-\u024F]+|[^a-z0-9\u00C0-\u024F]+$/gi, '')
    .trim();
}

function stemApprox(w: string): string {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1);
  return w;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function extractSignificantWords(text: string): string[] {
  return text
    .split(/[\s,.;:!?()[\]{}"'`/\\|]+/)
    .map((part) => part.trim())
    .filter((part) => {
      const norm = normalizeWordToken(part);
      return norm.length >= 4 && !STOP_WORDS.has(norm) && !/^\d+$/.test(norm);
    });
}

function maskWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sentence.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '______');
}

export function buildKnowledgeRecallBank(params: {
  packs: LearningPack[];
  vocabItems: SavedVocabularyItem[];
  mastery: MasterySummary;
  fallbackText?: string;
}): RecallTargetWord[] {
  const seen = new Set<string>();
  const bank: RecallTargetWord[] = [];

  const addWord = (entry: Omit<RecallTargetWord, 'normalized'>) => {
    const norm = normalizeWordToken(entry.word);
    if (!norm || norm.length < 4 || STOP_WORDS.has(norm) || seen.has(norm)) return;
    seen.add(norm);
    bank.push({ ...entry, normalized: norm });
  };

  // 1. Previously missed words from Speak & Master sessions
  for (const session of params.mastery.readingSessions) {
    for (const mw of session.missedWords) {
      addWord({
        word: mw,
        sourceLabel: `Missed in: ${session.topic}`,
        contextClue: `Term you missed earlier while reading about ${session.topic}.`,
        priority: 'missed',
      });
    }
  }

  // 2. Saved Dictionary words
  for (const item of params.vocabItems) {
    addWord({
      word: item.word,
      sourceLabel: 'My Dictionary',
      hint: item.simpleDefinition,
      contextClue: item.lessonContext
        ? maskWordInSentence(item.lessonContext, item.word)
        : item.simpleDefinition,
      priority: 'dictionary',
    });
  }

  // 3. Key terms from previous saved lessons (with masked sentence clue!)
  for (const pack of params.packs.slice(0, 8)) {
    const lessonLabel = `Lesson: ${pack.topic}`;
    const sentences = [
      ...(pack.content.quickNotes ?? []),
      ...pack.content.keyTakeaways,
      pack.content.title,
    ];
    for (const sentence of sentences) {
      for (const w of extractSignificantWords(sentence).slice(0, 3)) {
        addWord({
          word: w,
          sourceLabel: lessonLabel,
          contextClue: maskWordInSentence(sentence, w),
          priority: 'lesson',
        });
      }
    }
  }

  // 4. Fallback: top key terms from currently selected KnowledgeDesk document chunks
  if (bank.length < 6 && params.fallbackText) {
    for (const w of extractSignificantWords(params.fallbackText).slice(0, 16)) {
      addWord({
        word: w,
        sourceLabel: 'Selected Source',
        contextClue: 'Key term from your selected Knowledge source.',
        priority: 'document',
      });
    }
  }

  return bank.slice(0, 48);
}

export function matchesBlankTarget(
  rawInput: string,
  target: RecallTargetWord
): boolean {
  const parts = rawInput
    .split(/[\s,.;:!?()[\]{}"'`/\\|\n]+/)
    .map(normalizeWordToken)
    .filter((p) => p.length >= 2);

  const targetStem = stemApprox(target.normalized);
  const maxDist = target.normalized.length >= 7 ? 2 : 1;

  return parts.some((part) => {
    if (part === target.normalized || stemApprox(part) === targetStem) {
      return true;
    }
    return levenshtein(part, target.normalized) <= maxDist;
  });
}

export function evaluateRecalledTokens(
  rawInput: string,
  bank: RecallTargetWord[]
): EvaluatedRecallToken[] {
  const parts = rawInput
    .split(/[\s,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const uniqueTokens: string[] = [];
  const seenNorm = new Set<string>();
  for (const part of parts) {
    const norm = normalizeWordToken(part);
    if (!norm || norm.length < 2 || seenNorm.has(norm)) continue;
    seenNorm.add(norm);
    uniqueTokens.push(part);
  }

  return uniqueTokens.map((token) => {
    const norm = normalizeWordToken(token);
    const normStem = stemApprox(norm);

    const exact = bank.find(
      (b) => b.normalized === norm || stemApprox(b.normalized) === normStem
    );
    if (exact) {
      return {
        token,
        normalized: norm,
        status: 'matched',
        matchedTarget: exact,
      };
    }

    const maxDist = norm.length >= 7 ? 2 : 1;
    const close = bank.find((b) => levenshtein(norm, b.normalized) <= maxDist);
    if (close) {
      return {
        token,
        normalized: norm,
        status: 'close',
        matchedTarget: close,
      };
    }

    return {
      token,
      normalized: norm,
      status: 'neutral',
    };
  });
}

