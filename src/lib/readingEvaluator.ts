/**
 * Pure word-level reading alignment & evaluation for Speak & Master.
 * Preserves original tokens/punctuation and supports Unicode scripts (e.g. Hindi/Devanagari).
 */

export type WordReadingStatus = 'pending' | 'recognized' | 'uncertain' | 'missed';

export interface ReadingToken {
  index: number;
  raw: string;
  normalized: string;
  status: WordReadingStatus;
}

export interface ReadingReport {
  totalWords: number;
  recognizedCount: number;
  uncertainCount: number;
  missedCount: number;
  pendingCount: number;
  completionPct: number;
  missedWords: string[];
  uncertainWords: string[];
  retryWords: string[];
}

export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();
}

export function tokenizeReadingText(text: string): ReadingToken[] {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  return parts.map((raw, index) => ({
    index,
    raw,
    normalized: normalizeWord(raw),
    status: 'pending',
  }));
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[b.length];
}

function wordsMatch(
  targetNorm: string,
  spokenNorm: string
): 'exact' | 'near' | 'none' {
  if (!targetNorm || !spokenNorm) return 'none';
  if (targetNorm === spokenNorm) return 'exact';
  if (targetNorm.length >= 4 && editDistance(targetNorm, spokenNorm) <= 1) {
    return 'near';
  }
  return 'none';
}

/**
 * Aligns spoken words sequentially against original tokens with a bounded lookahead
 * window (+1..+3) so skipped words are marked 'missed' (red) and reading resumes cleanly.
 */
export function alignSpokenTranscript(
  tokens: ReadingToken[],
  spokenTranscript: string,
  confidence?: number
): ReadingToken[] {
  const spokenWords = spokenTranscript
    .trim()
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean);

  if (spokenWords.length === 0) return tokens;

  const next = tokens.map((t) => ({ ...t }));
  let cursor = 0;

  for (const spoken of spokenWords) {
    // Advance past punctuation-only tokens automatically
    while (cursor < next.length && !next[cursor].normalized) {
      next[cursor].status = 'recognized';
      cursor++;
    }
    if (cursor >= next.length) break;

    let matchedOffset = -1;
    let matchKind: 'exact' | 'near' = 'exact';

    for (let offset = 0; offset <= 3 && cursor + offset < next.length; offset++) {
      const kind = wordsMatch(next[cursor + offset].normalized, spoken);
      if (kind === 'exact') {
        matchedOffset = offset;
        matchKind = 'exact';
        break;
      }
      if (kind === 'near' && matchedOffset === -1) {
        matchedOffset = offset;
        matchKind = 'near';
      }
    }

    if (matchedOffset !== -1) {
      // Any skipped words before matchedOffset are marked 'missed'
      for (let skip = 0; skip < matchedOffset; skip++) {
        if (next[cursor + skip].normalized) {
          next[cursor + skip].status = 'missed';
        } else {
          next[cursor + skip].status = 'recognized';
        }
      }

      const lowConfidence =
        confidence !== undefined && confidence > 0 && confidence < 0.65;
      next[cursor + matchedOffset].status =
        matchKind === 'near' || lowConfidence ? 'uncertain' : 'recognized';

      cursor += matchedOffset + 1;
    }
  }

  return next;
}

export function computeReadingReport(tokens: ReadingToken[]): ReadingReport {
  const readable = tokens.filter((t) => t.normalized.length > 0);
  const totalWords = readable.length;
  const recognizedCount = readable.filter((t) => t.status === 'recognized').length;
  const uncertainTokens = readable.filter((t) => t.status === 'uncertain');
  const missedTokens = readable.filter((t) => t.status === 'missed');
  const pendingCount = readable.filter((t) => t.status === 'pending').length;

  const completionPct =
    totalWords === 0 ? 0 : Math.round((recognizedCount / totalWords) * 100);

  const missedWords = missedTokens.map((t) => t.raw);
  const uncertainWords = uncertainTokens.map((t) => t.raw);
  const retryWords = Array.from(
    new Set([...missedWords, ...uncertainWords])
  );

  return {
    totalWords,
    recognizedCount,
    uncertainCount: uncertainTokens.length,
    missedCount: missedTokens.length,
    pendingCount,
    completionPct,
    missedWords,
    uncertainWords,
    retryWords,
  };
}

