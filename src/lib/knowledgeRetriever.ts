import {
  GroundedAnswerSchema,
  MAX_RETRIEVED_CHUNKS,
  type DocumentChunk,
  type VerifiedCitation,
  type VerifiedGroundedAnswer,
} from '../types/knowledgeSpec';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'are',
  'but',
  'not',
  'you',
  'all',
  'any',
  'can',
  'her',
  'was',
  'one',
  'our',
  'out',
  'with',
  'that',
  'this',
  'from',
  'have',
  'what',
  'how',
  'why',
  'when',
  'where',
  'which',
  'using',
  'about',
  'explain',
  'describe',
  'into',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

/**
 * Lightweight local BM25-style keyword retriever.
 * Ranks chunks across selected documents and guarantees coverage across sources
 * for broad summary questions.
 */
export function retrieveRelevantChunks(
  query: string,
  chunks: DocumentChunk[],
  limit = MAX_RETRIEVED_CHUNKS
): DocumentChunk[] {
  if (chunks.length <= limit) return chunks;

  const queryTerms = Array.from(new Set(tokenize(query)));
  if (queryTerms.length === 0) {
    return pickBalancedChunks(chunks, limit);
  }

  const scored = chunks.map((chunk) => {
    const lower = chunk.text.toLowerCase();
    let score = 0;
    let uniqueHits = 0;

    for (const term of queryTerms) {
      let idx = lower.indexOf(term);
      if (idx !== -1) {
        uniqueHits += 1;
        let tf = 0;
        while (idx !== -1) {
          tf += 1;
          idx = lower.indexOf(term, idx + term.length);
        }
        score += 1 + Math.log(1 + tf);
      }
    }

    // Boost chunks that match multiple distinct query terms
    score += uniqueHits * 1.5;
    return { chunk, score };
  });

  const nonZero = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.chunk);

  if (nonZero.length > 0) {
    return nonZero;
  }

  return pickBalancedChunks(chunks, limit);
}

function pickBalancedChunks(
  chunks: DocumentChunk[],
  limit: number
): DocumentChunk[] {
  const bySource = new Map<string, DocumentChunk[]>();
  for (const ch of chunks) {
    const arr = bySource.get(ch.sourceId) ?? [];
    arr.push(ch);
    bySource.set(ch.sourceId, arr);
  }

  const picked: DocumentChunk[] = [];
  let round = 0;
  while (picked.length < limit) {
    let addedInRound = false;
    for (const arr of bySource.values()) {
      if (round < arr.length && picked.length < limit) {
        picked.push(arr[round]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }
  return picked;
}

export function verifyAndBuildGroundedAnswer(
  rawParsed: unknown,
  retrievedChunks: DocumentChunk[],
  isModelDerivedOnly: boolean
): VerifiedGroundedAnswer {
  const parsed = GroundedAnswerSchema.parse(rawParsed);
  const chunkMap = new Map(retrievedChunks.map((c) => [c.chunkId, c]));

  const segments = parsed.answerSegments.map((seg) => {
    const citations: VerifiedCitation[] = [];
    const seen = new Set<string>();

    for (const cid of seg.citationChunkIds) {
      const ch = chunkMap.get(cid);
      if (ch && !seen.has(cid)) {
        seen.add(cid);
        citations.push({
          chunkId: ch.chunkId,
          sourceId: ch.sourceId,
          sourceName: ch.sourceName,
          pageNumber: ch.pageNumber,
          snippet: ch.text.slice(0, 140) + (ch.text.length > 140 ? '...' : ''),
          verified: true,
        });
      }
    }

    return {
      statement: seg.statement,
      citations,
      modelDerivedNote: seg.modelDerivedNote,
    };
  });

  return {
    segments,
    notFoundInSources: parsed.notFoundInSources,
    suggestedLearningTopic: parsed.suggestedLearningTopic,
    suggestedMiniAppPrompt: parsed.suggestedMiniAppPrompt,
    isModelDerivedOnly,
  };
}
