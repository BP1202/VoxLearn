/**
 * PlayForge Warm-up Content Service
 *
 * Zero-AI-cost, grounded & varied line-by-line warm-up passages.
 * Extracts real sentences from attached lessons/documents when present,
 * or selects varied passages from a built-in educational bank without
 * repeating recent passages in consecutive sessions.
 */

export interface WarmupPassage {
  id: string;
  formatLabel: string;
  sentences: string[];
  isGroundedFromSource: boolean;
}

interface BuiltinWarmupEntry {
  id: string;
  domain: 'ai' | 'science' | 'bio' | 'math' | 'security' | 'general';
  formatLabel: string;
  sentences: string[];
}

const RECENT_WARMUP_KEY = 'sc_warmup_recent_ids_v1';
const MAX_RECENT_IDS = 8;

const BUILTIN_WARMUP_BANK: BuiltinWarmupEntry[] = [
  {
    id: 'ai_maps',
    domain: 'ai',
    formatLabel: 'Real-World Situation',
    sentences: [
      'Every time a navigation app reroutes you around traffic, it is predicting patterns from thousands of moving cars.',
      'Instead of following one rigid rule, the system weighs recent speed data against historical road patterns.',
      'Good predictions depend on clean data, clear goals, and checking when real conditions suddenly change.',
    ],
  },
  {
    id: 'ai_bias',
    domain: 'ai',
    formatLabel: 'Surprising Insight',
    sentences: [
      'Collecting more data does not automatically make an intelligent system fairer or smarter.',
      'If the original examples contain hidden blind spots, scaling them up simply repeats those same mistakes faster.',
      'That is why testing edge cases and questioning assumptions matters more than raw data volume.',
    ],
  },
  {
    id: 'sci_sound',
    domain: 'science',
    formatLabel: 'Mini Mystery',
    sentences: [
      'In space, a massive explosion would look dramatic, yet you would hear complete silence.',
      'Sound waves travel by pushing nearby air or water molecules into each other like falling dominoes.',
      'Without a medium to vibrate, even the loudest energy cannot reach your ears as sound.',
    ],
  },
  {
    id: 'sci_heat',
    domain: 'science',
    formatLabel: 'Everyday Physics',
    sentences: [
      'When your phone feels warm during a heavy task, electrical energy is turning into thermal energy.',
      'Millions of tiny switches inside the processor flip billions of times each second.',
      'Managing that heat efficiently is what keeps modern chips fast without slowing down.',
    ],
  },
  {
    id: 'bio_leaf',
    domain: 'bio',
    formatLabel: 'Nature Spotlight',
    sentences: [
      'A single green leaf acts like a quiet solar factory powered by sunlight, water, and air.',
      'Plants capture light energy to build sugars while releasing oxygen back into the atmosphere.',
      'Almost every food chain on Earth depends on this microscopic energy conversion.',
    ],
  },
  {
    id: 'math_patterns',
    domain: 'math',
    formatLabel: 'Concept Hook',
    sentences: [
      'Mathematics is less about memorizing formulas and more about spotting reliable relationships.',
      'When one variable doubles and another halves, their balance tells a clear story about the system.',
      'Once you see the pattern behind an equation, solving new problems becomes much more intuitive.',
    ],
  },
  {
    id: 'sec_lock',
    domain: 'security',
    formatLabel: 'Practical Example',
    sentences: [
      'Strong digital security works like a layered building rather than a single front door.',
      'Even if one password is guessed, verification checks and least-privilege rules limit the damage.',
      'Spotting one weak link early often prevents an entire system outage.',
    ],
  },
  {
    id: 'gen_teach',
    domain: 'general',
    formatLabel: 'Learning Fact',
    sentences: [
      'Explaining an idea out loud exposes hidden gaps much faster than quietly rereading notes.',
      'Your brain strengthens memory pathways every time it retrieves a concept from scratch.',
      'Even a thirty-second warm-up primes your focus before tackling a harder challenge.',
    ],
  },
  {
    id: 'gen_mistake',
    domain: 'general',
    formatLabel: 'Thought Question',
    sentences: [
      'Why do we remember a puzzle we almost got wrong better than an answer we copied effortlessly?',
      'Struggling briefly with a misconception forces your mind to compare two competing explanations.',
      'Finding and fixing a single mistake builds deeper confidence than ten easy guesses.',
    ],
  },
];

function readRecentWarmupIds(): string[] {
  try {
    const raw = sessionStorage.getItem(RECENT_WARMUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function recordWarmupId(id: string): void {
  try {
    const next = [...readRecentWarmupIds().filter((x) => x !== id), id].slice(
      -MAX_RECENT_IDS
    );
    sessionStorage.setItem(RECENT_WARMUP_KEY, JSON.stringify(next));
  } catch {
    // Ignore sessionStorage errors
  }
}

function chunkLongSentence(sentence: string): string[] {
  const words = sentence.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 22) return [words.join(' ')];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function extractSentencesFromText(rawText: string): string[] {
  const cleaned = rawText
    .replace(/\[Page \d+\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];
  const matches = cleaned.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [];
  const valid = matches
    .map((s) => s.trim())
    .filter((s) => {
      const wc = s.split(/\s+/).length;
      return wc >= 5 && wc <= 32;
    });
  return valid.flatMap(chunkLongSentence);
}

function extractFromSourceContent(sourceContent: string): string[] {
  const trimmed = sourceContent.trim();
  if (!trimmed) return [];

  // Try parsing saved LearningPack JSON structure first
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        introduction?: string;
        keyTakeaways?: string[];
        visualShortcut?: { hook?: string; realWorldExample?: string };
        story?: { chapters?: Array<{ content?: string; realWorldBridge?: { analogy?: string } }> };
      };
      const pool: string[] = [];
      if (parsed.visualShortcut?.hook) pool.push(parsed.visualShortcut.hook);
      if (parsed.introduction) pool.push(...extractSentencesFromText(parsed.introduction));
      if (parsed.keyTakeaways) pool.push(...parsed.keyTakeaways);
      if (parsed.visualShortcut?.realWorldExample) {
        pool.push(...extractSentencesFromText(parsed.visualShortcut.realWorldExample));
      }
      parsed.story?.chapters?.forEach((ch) => {
        if (ch.realWorldBridge?.analogy) {
          pool.push(...extractSentencesFromText(ch.realWorldBridge.analogy));
        }
      });
      const deduped = Array.from(new Set(pool.map((s) => s.trim()).filter(Boolean)));
      if (deduped.length >= 2) {
        // Rotate starting offset using recent session history so repeated runs vary
        const recent = readRecentWarmupIds();
        const offset = recent.length % deduped.length;
        const rotated = [...deduped.slice(offset), ...deduped.slice(0, offset)];
        return rotated.slice(0, 4).flatMap(chunkLongSentence).slice(0, 4);
      }
    } catch {
      // Fall through to plain-text extraction
    }
  }

  const plainSentences = extractSentencesFromText(trimmed);
  if (plainSentences.length >= 2) {
    const recent = readRecentWarmupIds();
    const offset = recent.length % plainSentences.length;
    const rotated = [
      ...plainSentences.slice(offset),
      ...plainSentences.slice(0, offset),
    ];
    return rotated.slice(0, 4);
  }
  return [];
}

function detectDomain(topic: string): BuiltinWarmupEntry['domain'] {
  const t = topic.toLowerCase();
  if (/\b(ai|ml|neural|model|llm|claude|gemini|algorithm|data|gpt)\b/.test(t)) return 'ai';
  if (/\b(physics|gravity|force|heat|energy|sound|light|ohm|circuit|quantum|space)\b/.test(t)) return 'science';
  if (/\b(bio|cell|plant|photosynthesis|dna|human|heart|brain|nature)\b/.test(t)) return 'bio';
  if (/\b(math|algebra|calculus|geometry|equation|probability|number)\b/.test(t)) return 'math';
  if (/\b(security|cyber|network|dns|https|encryption|auth|privacy)\b/.test(t)) return 'security';
  return 'general';
}

export function selectWarmupPassage(
  topic: string,
  sourceContent?: string
): WarmupPassage {
  if (sourceContent && sourceContent.trim().length > 20) {
    const extracted = extractFromSourceContent(sourceContent);
    if (extracted.length >= 2) {
      const id = `src_${extracted[0].slice(0, 24)}`;
      recordWarmupId(id);
      return {
        id,
        formatLabel: 'From Your Material',
        sentences: extracted,
        isGroundedFromSource: true,
      };
    }
  }

  const recentIds = readRecentWarmupIds();
  const domain = detectDomain(topic);
  const domainMatches = BUILTIN_WARMUP_BANK.filter((b) => b.domain === domain);
  const generalPool = BUILTIN_WARMUP_BANK.filter(
    (b) => b.domain === 'general' || b.domain === domain
  );

  const unusedDomain = domainMatches.filter((b) => !recentIds.includes(b.id));
  const unusedGeneral = generalPool.filter((b) => !recentIds.includes(b.id));
  const unusedAny = BUILTIN_WARMUP_BANK.filter((b) => !recentIds.includes(b.id));

  const pool =
    unusedDomain.length > 0
      ? unusedDomain
      : unusedGeneral.length > 0
        ? unusedGeneral
        : unusedAny.length > 0
          ? unusedAny
          : BUILTIN_WARMUP_BANK;

  const chosen = pool[Math.floor(Math.random() * pool.length)];
  recordWarmupId(chosen.id);

  return {
    id: chosen.id,
    formatLabel: chosen.formatLabel,
    sentences: chosen.sentences,
    isGroundedFromSource: false,
  };
}

