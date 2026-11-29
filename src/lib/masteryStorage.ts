/**
 * StoryCraft AI — Local Mastery, Spaced-Retrieval & Weak-Concept Progress Store
 * Tracks completed Practice scenarios, Speak & Master reading sessions,
 * mastered concepts (>= 80%), weak concepts needing revision, and upcoming reviews.
 */

export interface ReadingSessionRecord {
  id: string;
  topic: string;
  completionPct: number;
  missedWords: string[];
  timestamp: number;
}

export interface ConceptMasteryStat {
  bestScore: number;
  attempts: number;
  lastPracticedAt: number;
  nextReviewAt: number;
}

export interface PracticeAttemptRecord {
  id: string;
  topic: string;
  mode: string;
  score: number;
  hintsUsed: number;
  timestamp: number;
}

export interface MasterySummary {
  completedScenarios: number;
  masteredConcepts: string[];
  weakConcepts: string[];
  readingSessions: ReadingSessionRecord[];
  conceptStats: Record<string, ConceptMasteryStat>;
  recentAttempts: PracticeAttemptRecord[];
}

const STORAGE_KEY = 'storycraft_mastery_v1';

export const EMPTY_MASTERY: MasterySummary = {
  completedScenarios: 0,
  masteredConcepts: [],
  weakConcepts: [],
  readingSessions: [],
  conceptStats: {},
  recentAttempts: [],
};

export function computeUpdatedMastery(
  current: MasterySummary,
  outcome: {
    topic: string;
    scorePct: number;
    kind: 'practice' | 'reading' | 'teachback';
    missedWords?: string[];
    mode?: string;
    hintsUsed?: number;
  }
): MasterySummary {
  const cleanTopic = outcome.topic.trim();
  const mastered = new Set(current.masteredConcepts);
  const weak = new Set(current.weakConcepts);
  const now = Date.now();
  const nextStats = { ...(current.conceptStats ?? {}) };

  if (cleanTopic) {
    if (outcome.scorePct >= 80) {
      mastered.add(cleanTopic);
      weak.delete(cleanTopic);
    } else if (!mastered.has(cleanTopic)) {
      weak.add(cleanTopic);
    }

    const prev = nextStats[cleanTopic];
    const attempts = (prev?.attempts ?? 0) + 1;
    const bestScore = Math.max(prev?.bestScore ?? 0, outcome.scorePct);
    // Spaced retrieval interval: 12h if < 80%, else 3 days * attempts (capped at 21 days)
    const intervalMs =
      outcome.scorePct >= 80
        ? Math.min(21, 3 * attempts) * 24 * 60 * 60 * 1000
        : 12 * 60 * 60 * 1000;

    nextStats[cleanTopic] = {
      bestScore,
      attempts,
      lastPracticedAt: now,
      nextReviewAt: now + intervalMs,
    };
  }

  const nextReading =
    outcome.kind === 'reading'
      ? [
          {
            id: `${now}`,
            topic: cleanTopic || 'Reading Practice',
            completionPct: outcome.scorePct,
            missedWords: outcome.missedWords ?? [],
            timestamp: now,
          },
          ...current.readingSessions,
        ].slice(0, 15)
      : current.readingSessions;

  const nextAttempts =
    outcome.kind === 'practice'
      ? [
          {
            id: `${now}`,
            topic: cleanTopic || 'Practice Mission',
            mode: outcome.mode ?? 'practice',
            score: outcome.scorePct,
            hintsUsed: outcome.hintsUsed ?? 0,
            timestamp: now,
          },
          ...(current.recentAttempts ?? []),
        ].slice(0, 20)
      : current.recentAttempts ?? [];

  return {
    completedScenarios:
      outcome.kind === 'practice'
        ? current.completedScenarios + 1
        : current.completedScenarios,
    masteredConcepts: Array.from(mastered).slice(0, 30),
    weakConcepts: Array.from(weak).slice(0, 20),
    readingSessions: nextReading,
    conceptStats: nextStats,
    recentAttempts: nextAttempts,
  };
}

export function getDueReviews(summary: MasterySummary, now = Date.now()): string[] {
  const entries = Object.entries(summary.conceptStats ?? {});
  return entries
    .filter(([, stat]) => stat.nextReviewAt <= now)
    .sort((a, b) => a[1].nextReviewAt - b[1].nextReviewAt)
    .map(([topic]) => topic);
}

export function loadMasterySummary(): MasterySummary {
  if (typeof window === 'undefined') return EMPTY_MASTERY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_MASTERY;
    const parsed = JSON.parse(raw) as Partial<MasterySummary>;
    return {
      completedScenarios: Number(parsed.completedScenarios) || 0,
      masteredConcepts: Array.isArray(parsed.masteredConcepts)
        ? parsed.masteredConcepts
        : [],
      weakConcepts: Array.isArray(parsed.weakConcepts)
        ? parsed.weakConcepts
        : [],
      readingSessions: Array.isArray(parsed.readingSessions)
        ? parsed.readingSessions
        : [],
      conceptStats:
        parsed.conceptStats && typeof parsed.conceptStats === 'object'
          ? parsed.conceptStats
          : {},
      recentAttempts: Array.isArray(parsed.recentAttempts)
        ? parsed.recentAttempts
        : [],
    };
  } catch {
    return EMPTY_MASTERY;
  }
}

export function recordMasteryOutcome(outcome: {
  topic: string;
  scorePct: number;
  kind: 'practice' | 'reading' | 'teachback';
  missedWords?: string[];
  mode?: string;
  hintsUsed?: number;
}): MasterySummary {
  const current = loadMasterySummary();
  const next = computeUpdatedMastery(current, outcome);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
