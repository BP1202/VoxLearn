/**
 * Curiosity Mode — Fast, Random, Built-in Conversation Engine
 *
 * Zero AI latency: runs 100% locally with built-in categories,
 * Mystery Pick (1-10 & A-Z), light riddles/lame jokes, and optional
 * name personalization. Never blocks or delays background lesson generation.
 */

export type CuriosityCategory =
  | 'getting_to_know_you'
  | 'favorites'
  | 'imagination'
  | 'everyday_life'
  | 'fun_choices'
  | 'curiosity'
  | 'personal_experiences';

export type CuriosityActivityType =
  | 'icebreaker'
  | 'mystery_number'
  | 'mystery_letter'
  | 'riddle_joke'
  | 'funny_math'
  | 'name_optional';

export interface BuiltinPrompt {
  id: string;
  category: CuriosityCategory;
  text: string;
  riddleAnswer?: string;
  isMath?: boolean;
}

export interface CuriosityTurn {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  category?: CuriosityCategory;
}

export interface CuriositySessionState {
  sessionId: string;
  topic: string;
  learnerName?: string;
  askedQuestionIds: string[];
  lastCategory: CuriosityCategory | null;
  lastActivity: CuriosityActivityType | null;
  activeActivity: CuriosityActivityType;
  pendingRiddleAnswer?: string;
  learnerHighlights: string[];
  turnCount: number;
  turns: CuriosityTurn[];
}

export interface CuriosityRecap {
  topic: string;
  summary: string;
  learnerIdeas: string[];
  bridgeToLesson: string;
}

const LAST_OPENER_KEY = 'sc_curiosity_last_opener_id_v2';
const RECENT_IDS_KEY = 'vl_curiosity_recent_ids_v1';

const QUESTION_BANK: BuiltinPrompt[] = [
  // Getting to know you
  {
    id: 'gtky_1',
    category: 'getting_to_know_you',
    text: 'What is one small thing that usually puts you in a good mood before you start learning?',
  },
  {
    id: 'gtky_2',
    category: 'getting_to_know_you',
    text: 'Are you more of a morning thinker, an afternoon doer, or a late-night explorer?',
  },
  {
    id: 'gtky_3',
    category: 'getting_to_know_you',
    text: 'When you learn something new, do you prefer a story, a diagram, or trying it hands-on?',
  },

  // Favorites
  {
    id: 'fav_1',
    category: 'favorites',
    text: 'What kind of music or background sound helps you focus best?',
  },
  {
    id: 'fav_2',
    category: 'favorites',
    text: 'If you could only eat one comfort snack while studying, what would it be?',
  },
  {
    id: 'fav_3',
    category: 'favorites',
    text: 'What is a movie, show, or game that actually taught you something cool?',
  },

  // Imagination
  {
    id: 'img_1',
    category: 'imagination',
    text: 'If you could instantly master any skill for 24 hours, what would you try first?',
  },
  {
    id: 'img_2',
    category: 'imagination',
    text: 'If you could teleport anywhere in the world for lunch today, where would you go?',
  },
  {
    id: 'img_3',
    category: 'imagination',
    text: 'Imagine you had a pocket-sized robot assistant—what boring chore would you hand over first?',
  },

  // Everyday life
  {
    id: 'ev_1',
    category: 'everyday_life',
    text: 'What is an everyday app or tool you use without thinking twice, yet it feels kind of magical?',
  },
  {
    id: 'ev_2',
    category: 'everyday_life',
    text: 'Have you noticed anything today that made you pause and wonder "how does that work?"',
  },
  {
    id: 'ev_3',
    category: 'everyday_life',
    text: 'What is one tiny habit that saves you time during a busy week?',
  },

  // Fun choices
  {
    id: 'fc_1',
    category: 'fun_choices',
    text: 'Quick pick: would you rather explore the deep ocean or outer space for one day?',
  },
  {
    id: 'fc_2',
    category: 'fun_choices',
    text: 'Would you rather have a pause button for time or a rewind button for 10 seconds?',
  },
  {
    id: 'fc_3',
    category: 'fun_choices',
    text: 'Coffee, tea, or cold water—what is fueling your brain right now?',
  },

  // Curiosity
  {
    id: 'cur_1',
    category: 'curiosity',
    text: 'Why do you think our brains remember a catchy story way better than a plain list of facts?',
  },
  {
    id: 'cur_2',
    category: 'curiosity',
    text: 'What is a random fun fact or question you have been curious about lately?',
  },
  {
    id: 'cur_3',
    category: 'curiosity',
    text: 'If you could ask an expert any 10-second question right now, what would you ask?',
  },
  {
    id: 'cur_pronounce_1',
    category: 'curiosity',
    text: 'Quick voice warm-up: try saying the word "photosynthesis" out loud—or tell me what comes to mind when you hear it!',
  },
  {
    id: 'cur_vocab_1',
    category: 'curiosity',
    text: 'Mini word challenge: in one casual phrase, how would you describe what an "algorithm" is?',
  },

  // Personal experiences
  {
    id: 'pe_1',
    category: 'personal_experiences',
    text: 'Think of a time something suddenly "clicked" for you—what helped it make sense?',
  },
  {
    id: 'pe_2',
    category: 'personal_experiences',
    text: 'What is something you used to find tricky, but now feels totally natural?',
  },
  {
    id: 'pe_3',
    category: 'personal_experiences',
    text: 'Have you ever explained a concept to a friend and realized you understood it better afterward?',
  },

  // Light riddles & funny lame jokes
  {
    id: 'rj_stadium',
    category: 'fun_choices',
    text: 'Quick riddle: Why are stadiums always so cool? Take a wild guess!',
    riddleAnswer: 'Because there are too many fans!',
  },
  {
    id: 'rj_atom',
    category: 'curiosity',
    text: 'Tiny science joke: Why shouldn’t you trust atoms? Any guess?',
    riddleAnswer: 'Because they make up everything!',
  },
  {
    id: 'rj_stairs',
    category: 'everyday_life',
    text: 'Quick pun: Why don’t scientists trust stairs? What do you think?',
    riddleAnswer: 'Because they’re always up to something!',
  },
  {
    id: 'rj_echo',
    category: 'imagination',
    text: '5-second riddle: I speak without a mouth and hear without ears. What am I?',
    riddleAnswer: 'An echo!',
  },
  {
    id: 'rj_map',
    category: 'curiosity',
    text: 'Mini riddle: I have cities, but no houses; mountains, but no trees; and water, but no fish. What am I?',
    riddleAnswer: 'A map!',
  },
  {
    id: 'rj_towel',
    category: 'fun_choices',
    text: '5-second puzzle: What gets wetter the more it dries?',
    riddleAnswer: 'A towel!',
  },
  {
    id: 'rj_clock',
    category: 'everyday_life',
    text: 'Quick puzzle: What has hands and a face, but can’t hold anything or smile?',
    riddleAnswer: 'A clock!',
  },
  {
    id: 'rj_seq',
    category: 'curiosity',
    text: 'Mini brain teaser: What comes next in 2, 4, 8, 16, …?',
    riddleAnswer: '32 (each number doubles)!',
  },
  {
    id: 'rj_word',
    category: 'imagination',
    text: '5-second trick: Which word in the dictionary is always spelled incorrectly?',
    riddleAnswer: 'The word "incorrectly"!',
  },
  {
    id: 'rj_piano',
    category: 'curiosity',
    text: 'Quick riddle: What has lots of keys, yet can’t open a single door?',
    riddleAnswer: 'A piano (or your keyboard)!',
  },
  {
    id: 'rj_sponge',
    category: 'everyday_life',
    text: '5-second puzzle: I am full of holes, yet I can still hold water. What am I?',
    riddleAnswer: 'A sponge!',
  },
  {
    id: 'rj_shadow',
    category: 'imagination',
    text: 'Quick riddle: What follows you around all day on a sunny walk, but disappears in the dark?',
    riddleAnswer: 'Your shadow!',
  },
  {
    id: 'rj_silence',
    category: 'curiosity',
    text: '5-second riddle: What is so fragile that just saying its name breaks it?',
    riddleAnswer: 'Silence!',
  },
  {
    id: 'rj_banana',
    category: 'fun_choices',
    text: 'Silly joke: Why did the banana go to the doctor?',
    riddleAnswer: 'Because it wasn’t peeling well!',
  },
  {
    id: 'rj_book',
    category: 'curiosity',
    text: 'Quick pun: Why was the math book looking so sad?',
    riddleAnswer: 'Because it had too many problems!',
  },
  {
    id: 'rj_tea',
    category: 'fun_choices',
    text: '5-second trick: What starts with T, ends with T, and has T inside it?',
    riddleAnswer: 'A teapot!',
  },
  {
    id: 'rj_tomorrow',
    category: 'imagination',
    text: 'Mini riddle: What is always coming, but never actually arrives?',
    riddleAnswer: 'Tomorrow!',
  },

  // Funny, small, easy math problems
  {
    id: 'math_sheep',
    category: 'fun_choices',
    text: 'Funny math: A farmer has 17 sheep, and all but 9 run away. How many sheep are left?',
    riddleAnswer: '9 sheep ("all but 9" stay)!',
    isMath: true,
  },
  {
    id: 'math_apples',
    category: 'everyday_life',
    text: 'Easy math trick: If you have 3 apples and you take away 2, how many apples do YOU have?',
    riddleAnswer: '2 apples (the ones you took)!',
    isMath: true,
  },
  {
    id: 'math_order',
    category: 'curiosity',
    text: '5-second math: What is 2 + 2 × 2?',
    riddleAnswer: '6 (multiply 2 × 2 first, then add 2)!',
    isMath: true,
  },
  {
    id: 'math_rooster',
    category: 'fun_choices',
    text: 'Silly math: A rooster lays 2 eggs on Monday and 3 on Tuesday. How many eggs does he have?',
    riddleAnswer: '0 — roosters don’t lay eggs!',
    isMath: true,
  },
  {
    id: 'math_pizza',
    category: 'everyday_life',
    text: 'Pizza math: A pizza has 8 slices and you eat 3. How many slices are left?',
    riddleAnswer: '5 slices!',
    isMath: true,
  },
  {
    id: 'math_100',
    category: 'curiosity',
    text: 'Speed math: What is 100 - 37?',
    riddleAnswer: '63!',
    isMath: true,
  },
  {
    id: 'math_zero',
    category: 'curiosity',
    text: 'Tiny brain math: What is 10 × 0 + 5?',
    riddleAnswer: '5 (anything times 0 is 0, then + 5)!',
    isMath: true,
  },
  {
    id: 'math_race',
    category: 'fun_choices',
    text: 'Funny race math: You’re in a race and pass the person in 2nd place. What place are you in now?',
    riddleAnswer: '2nd place (you took their spot)!',
    isMath: true,
  },
  {
    id: 'math_coffee',
    category: 'everyday_life',
    text: 'Café math: If 1 coffee costs 3 coins, how much do 4 coffees cost?',
    riddleAnswer: '12 coins!',
    isMath: true,
  },
  {
    id: 'math_half50',
    category: 'curiosity',
    text: 'Quick math: What is half of 50, plus 5?',
    riddleAnswer: '30 (25 + 5)!',
    isMath: true,
  },
  {
    id: 'math_cookies',
    category: 'favorites',
    text: 'Cookie math: There are 4 cookies on a plate and you eat 4. How many are left on the plate?',
    riddleAnswer: '0 cookies (and a very happy you)!',
    isMath: true,
  },
  {
    id: 'math_9x9',
    category: 'curiosity',
    text: 'Speedy math: What is 9 × 9?',
    riddleAnswer: '81!',
    isMath: true,
  },
  {
    id: 'math_months',
    category: 'fun_choices',
    text: 'Funny calendar math: How many months of the year have 28 days?',
    riddleAnswer: 'All 12 of them!',
    isMath: true,
  },
  {
    id: 'math_quarters',
    category: 'everyday_life',
    text: 'Easy math: What is 25 + 25 + 50?',
    riddleAnswer: '100!',
    isMath: true,
  },
  {
    id: 'math_snail',
    category: 'imagination',
    text: 'Snail math: A snail climbs 3 steps up and slides 1 step back. Which step is it on now?',
    riddleAnswer: 'Step 2!',
    isMath: true,
  },
  {
    id: 'math_12x3',
    category: 'curiosity',
    text: 'Quick math: What is 12 × 3?',
    riddleAnswer: '36!',
    isMath: true,
  },
  {
    id: 'math_widgets',
    category: 'curiosity',
    text: 'Funny logic math: If 5 machines take 5 minutes to make 5 toys, how long does 1 machine take for 1 toy?',
    riddleAnswer: '5 minutes!',
    isMath: true,
  },
  {
    id: 'math_choc',
    category: 'favorites',
    text: 'Chocolate math: You have 6 chocolates and share half with a friend. How many do you keep?',
    riddleAnswer: '3 chocolates!',
    isMath: true,
  },

  // Extra quick icebreakers so nothing repeats
  {
    id: 'gtky_4',
    category: 'getting_to_know_you',
    text: 'Quick check-in: what is one small win you’re proud of from this week?',
  },
  {
    id: 'fav_4',
    category: 'favorites',
    text: 'If you could pick any city in the world for a weekend trip, where would you go?',
  },
  {
    id: 'img_4',
    category: 'imagination',
    text: 'If you could invent a tiny AI gadget for your desk, what single thing would it do?',
  },
  {
    id: 'fc_4',
    category: 'fun_choices',
    text: 'Quick pick: sweet snack or salty snack while learning?',
  },
  {
    id: 'ev_4',
    category: 'everyday_life',
    text: 'What is one skill you wish school had taught in 10 fun minutes?',
  },
];

// Each number 1-10 maps to multiple varied prompts so picking the same number feels fresh
const NUMBER_MYSTERY_POOLS: Record<number, BuiltinPrompt[]> = {
  1: [
    { id: 'num1_a', category: 'getting_to_know_you', text: 'Mystery #1: What is one word that describes your energy right now?' },
    { id: 'num1_b', category: 'personal_experiences', text: 'Mystery #1: What is the #1 thing you want to get better at this month?' },
  ],
  2: [
    { id: 'num2_a', category: 'fun_choices', text: 'Mystery #2: Tea or coffee—or something totally different?' },
    { id: 'num2_b', category: 'everyday_life', text: 'Mystery #2: Two-second check: what are you most looking forward to today?' },
  ],
  3: [
    { id: 'num3_a', category: 'fun_choices', text: 'Mystery #3 (Joke!): Why are stadiums always cool? Take a guess!', riddleAnswer: 'Because there are too many fans!' },
    { id: 'num3_b', category: 'imagination', text: 'Mystery #3: Name 3 things you would pack for a weekend on the Moon.' },
  ],
  4: [
    { id: 'num4_a', category: 'everyday_life', text: 'Mystery #4: What is your go-to way to take a 5-minute brain break?' },
    { id: 'num4_b', category: 'curiosity', text: 'Mystery #4: If you had 4 extra hours in a day, how would you spend them?' },
  ],
  5: [
    { id: 'num5_a', category: 'favorites', text: 'Mystery #5: What is a favorite song or artist you never skip?' },
    { id: 'num5_b', category: 'personal_experiences', text: 'Mystery #5: High-five moment—what is a small win you had this week?' },
  ],
  6: [
    { id: 'num6_a', category: 'curiosity', text: 'Mystery #6 (Riddle!): What has keys but opens no locks?', riddleAnswer: 'A piano (or a keyboard)!' },
    { id: 'num6_b', category: 'favorites', text: 'Mystery #6: What is a hobby or topic you could talk about for hours?' },
  ],
  7: [
    { id: 'num7_a', category: 'imagination', text: 'Mystery #7: Lucky 7! If you could pick one gentle superpower, what would it be?' },
    { id: 'num7_b', category: 'fun_choices', text: 'Mystery #7: Mountains or beach for a quiet study retreat?' },
  ],
  8: [
    { id: 'num8_a', category: 'everyday_life', text: 'Mystery #8: What is an app or website you use almost every single day?' },
    { id: 'num8_b', category: 'getting_to_know_you', text: 'Mystery #8: Do you prefer working in total silence or with background buzz?' },
  ],
  9: [
    { id: 'num9_a', category: 'curiosity', text: 'Mystery #9 (Joke!): Why did the scarecrow win an award?', riddleAnswer: 'Because he was outstanding in his field!' },
    { id: 'num9_b', category: 'personal_experiences', text: 'Mystery #9: What is the best piece of advice someone gave you recently?' },
  ],
  10: [
    { id: 'num10_a', category: 'favorites', text: 'Mystery #10: On a scale of 1–10, how curious are you feeling about this topic?' },
    { id: 'num10_b', category: 'imagination', text: 'Mystery #10: If you could invent a 10-second shortcut for anything, what would it do?' },
  ],
};

// A-Z letter groups each map to multiple varied prompts
const LETTER_MYSTERY_POOLS: BuiltinPrompt[][] = [
  [
    { id: 'let_a1', category: 'favorites', text: 'Letter pick! Name a favorite food, place, or song starting with that letter!' },
    { id: 'let_a2', category: 'imagination', text: 'Nice letter! If you opened a cozy café starting with that letter, what would it serve?' },
    { id: 'let_a3', category: 'curiosity', text: 'Fun letter! What is one cool word or invention that starts with that letter?' },
  ],
  [
    { id: 'let_b1', category: 'personal_experiences', text: 'Great pick! Think of a friend, city, or memory connected to that letter—what comes to mind?' },
    { id: 'let_b2', category: 'everyday_life', text: 'Spot-check! Look around you—can you name one object nearby starting with that letter?' },
    { id: 'let_b3', category: 'fun_choices', text: 'Creative pick! If that letter were a movie title, would it be comedy, sci-fi, or mystery?' },
  ],
];

function getRecentQuestionIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_IDS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function recordAskedQuestionId(id: string): void {
  try {
    const prev = getRecentQuestionIds().filter((x) => x !== id);
    const next = [...prev, id].slice(-40);
    localStorage.setItem(RECENT_IDS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

function getLastOpenerId(): string | null {
  try {
    return sessionStorage.getItem(LAST_OPENER_KEY);
  } catch {
    return null;
  }
}

function saveLastOpenerId(id: string): void {
  try {
    sessionStorage.setItem(LAST_OPENER_KEY, id);
  } catch {
    // Ignore sessionStorage errors
  }
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function withNamePrefix(name: string | undefined, text: string): string {
  if (!name) return text;
  return `${name}, ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

function selectUnusedPrompt(
  pool: BuiltinPrompt[],
  askedIds: string[],
  avoidCategory: CuriosityCategory | null
): BuiltinPrompt {
  const unused = pool.filter((q) => !askedIds.includes(q.id));
  const candidates = unused.length > 0 ? unused : pool;
  if (avoidCategory) {
    const diffCategory = candidates.filter((q) => q.category !== avoidCategory);
    if (diffCategory.length > 0) return pickRandom(diffCategory);
  }
  return pickRandom(candidates);
}

function chooseNextActivity(
  state: CuriositySessionState
): CuriosityActivityType {
  const activities: CuriosityActivityType[] = [
    'funny_math',
    'funny_math',
    'riddle_joke',
    'riddle_joke',
    'icebreaker',
    'mystery_number',
    'mystery_letter',
  ];
  const filtered = activities.filter((a) => a !== state.lastActivity);
  return pickRandom(filtered);
}

export function createInitialCuriosityState(topic: string): CuriositySessionState {
  return {
    sessionId: `cur_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    topic: topic.trim() || 'your topic',
    askedQuestionIds: [],
    lastCategory: null,
    lastActivity: null,
    activeActivity: 'icebreaker',
    learnerHighlights: [],
    turnCount: 0,
    turns: [],
  };
}

export function startBuiltinCuriositySession(
  topic: string
): CuriositySessionState {
  const base = createInitialCuriosityState(topic);
  const lastOpenerId = getLastOpenerId();

  // Randomly choose an opening activity (including funny math, riddle, icebreaker, mystery number, or optional name)
  const openerActivities: CuriosityActivityType[] = [
    'funny_math',
    'funny_math',
    'riddle_joke',
    'icebreaker',
    'mystery_number',
    'name_optional',
  ];
  const chosenActivity = pickRandom(openerActivities);

  if (chosenActivity === 'name_optional') {
    const id = 'open_name_optional';
    const text =
      'Hey! While I prepare your lesson, what should I call you? (You can also tap Skip!)';
    saveLastOpenerId(id);
    return {
      ...base,
      askedQuestionIds: [id],
      lastCategory: 'getting_to_know_you',
      lastActivity: 'name_optional',
      activeActivity: 'name_optional',
      turns: [{ id: `a_${Date.now()}`, role: 'assistant', text, category: 'getting_to_know_you' }],
    };
  }

  if (chosenActivity === 'mystery_number') {
    const id = 'open_mystery_number';
    const text =
      'A little break while we prepare… Pick a number from 1 to 10! You don’t know what question is hiding behind it.';
    saveLastOpenerId(id);
    return {
      ...base,
      askedQuestionIds: [id],
      lastCategory: 'fun_choices',
      lastActivity: 'mystery_number',
      activeActivity: 'mystery_number',
      turns: [{ id: `a_${Date.now()}`, role: 'assistant', text, category: 'fun_choices' }],
    };
  }

  const pool =
    chosenActivity === 'funny_math'
      ? QUESTION_BANK.filter((q) => Boolean(q.isMath))
      : chosenActivity === 'riddle_joke'
        ? QUESTION_BANK.filter((q) => Boolean(q.riddleAnswer) && !q.isMath)
        : QUESTION_BANK.filter((q) => !q.riddleAnswer);

  const recentIds = getRecentQuestionIds();
  const avoidedIds = lastOpenerId
    ? Array.from(new Set([...recentIds, lastOpenerId]))
    : recentIds;
  const picked = selectUnusedPrompt(pool, avoidedIds, null);
  saveLastOpenerId(picked.id);
  recordAskedQuestionId(picked.id);

  return {
    ...base,
    askedQuestionIds: [picked.id],
    lastCategory: picked.category,
    lastActivity: chosenActivity,
    activeActivity: chosenActivity,
    pendingRiddleAnswer: picked.riddleAnswer,
    turns: [
      {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: picked.text,
        category: picked.category,
      },
    ],
  };
}

function parseNumberPick(input: string): number | null {
  const match = input.match(/\b(10|[1-9])\b/);
  if (match) return Number(match[1]);
  const wordMap: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  };
  const lower = input.toLowerCase();
  for (const [word, num] of Object.entries(wordMap)) {
    if (new RegExp(`\\b${word}\\b`).test(lower)) return num;
  }
  return null;
}

function parseLetterPick(input: string): string | null {
  const cleaned = input.trim().replace(/^letter\s+/i, '');
  const single = cleaned.match(/^([a-zA-Z])\b/);
  if (single) return single[1].toUpperCase();
  const anyLetter = cleaned.match(/\b([a-zA-Z])\b/);
  return anyLetter ? anyLetter[1].toUpperCase() : null;
}

export function advanceBuiltinCuriosity(params: {
  state: CuriositySessionState;
  learnerReply: string;
  isLessonReady: boolean;
}): {
  assistantText: string;
  nextState: CuriositySessionState;
} {
  const raw = params.learnerReply.trim().slice(0, 300);
  const lower = raw.toLowerCase();
  const isSkip = lower === 'skip' || lower === 'pass' || lower === 'next';

  const userTurn: CuriosityTurn = {
    id: `u_${Date.now()}`,
    role: 'user',
    text: isSkip ? 'Skipped' : raw,
  };

  let learnerName = params.state.learnerName;
  if (params.state.activeActivity === 'name_optional' && !isSkip && raw.length > 0) {
    const cleanedName = raw
      .replace(/^(my name is|i am|i'm|call me)\s+/i, '')
      .split(/\s+/)[0]
      ?.replace(/[^a-zA-Z'-]/g, '');
    if (cleanedName && cleanedName.length >= 2) {
      learnerName = cleanedName.charAt(0).toUpperCase() + cleanedName.slice(1);
    }
  }

  const nextHighlights =
    !isSkip &&
    params.state.activeActivity !== 'name_optional' &&
    params.state.activeActivity !== 'mystery_number' &&
    params.state.activeActivity !== 'mystery_letter'
      ? [...params.state.learnerHighlights, raw].slice(-3)
      : params.state.learnerHighlights;

  const baseState: CuriositySessionState = {
    ...params.state,
    learnerName,
    learnerHighlights: nextHighlights,
    turnCount: params.state.turnCount + 1,
    turns: [...params.state.turns, userTurn],
  };

  // Stop selecting new questions if lesson is already ready or we hit the short 2-4 turn cap
  if (params.isLessonReady) {
    const prefix = params.state.pendingRiddleAnswer
      ? `Answer: ${params.state.pendingRiddleAnswer} `
      : '';
    const namePart = learnerName ? `${learnerName}, ` : '';
    const handoffText = `${prefix}That was fun! ${namePart}your learning experience is ready. Let’s explore it together!`;
    return {
      assistantText: handoffText,
      nextState: {
        ...baseState,
        pendingRiddleAnswer: undefined,
        turns: [
          ...baseState.turns,
          { id: `a_${Date.now()}`, role: 'assistant', text: handoffText },
        ],
      },
    };
  }

  // Build brief deterministic acknowledgment
  let ack: string;
  if (params.state.pendingRiddleAnswer) {
    ack = isSkip
      ? `The answer was: ${params.state.pendingRiddleAnswer}`
      : `Haha, ${params.state.pendingRiddleAnswer}`;
  } else if (params.state.activeActivity === 'name_optional') {
    ack = learnerName
      ? `Nice to meet you, ${learnerName}!`
      : 'No worries at all!';
  } else if (isSkip) {
    ack = 'Let’s try another one!';
  } else if (
    lower.includes("don't know") ||
    lower.includes('dont know') ||
    lower.includes('not sure')
  ) {
    ack = 'Totally fine—no pressure here!';
  } else {
    const acks = [
      learnerName ? `Love that, ${learnerName}.` : 'Love that!',
      learnerName ? `Good one, ${learnerName}!` : 'Good one!',
      'Fun answer!',
      'That’s a great pick.',
    ];
    ack = pickRandom(acks);
  }

  // If user just picked a number 1-10 in mystery_number, reveal the hidden question behind that number!
  if (params.state.activeActivity === 'mystery_number' && !isSkip) {
    const pickedNum = parseNumberPick(raw);
    if (pickedNum && NUMBER_MYSTERY_POOLS[pickedNum]) {
      const prompt = selectUnusedPrompt(
        NUMBER_MYSTERY_POOLS[pickedNum],
        baseState.askedQuestionIds,
        baseState.lastCategory
      );
      const text = `${ack} ${prompt.text}`.trim();
      return {
        assistantText: text,
        nextState: {
          ...baseState,
          askedQuestionIds: [...baseState.askedQuestionIds, prompt.id],
          lastCategory: prompt.category,
          lastActivity: 'mystery_number',
          activeActivity: prompt.riddleAnswer ? 'riddle_joke' : 'icebreaker',
          pendingRiddleAnswer: prompt.riddleAnswer,
          turns: [
            ...baseState.turns,
            { id: `a_${Date.now()}`, role: 'assistant', text, category: prompt.category },
          ],
        },
      };
    }
  }

  // If user just picked a letter A-Z in mystery_letter, reveal a varied prompt for that letter!
  if (params.state.activeActivity === 'mystery_letter' && !isSkip) {
    const letter = parseLetterPick(raw);
    if (letter) {
      const group = LETTER_MYSTERY_POOLS[letter.charCodeAt(0) % LETTER_MYSTERY_POOLS.length];
      const prompt = selectUnusedPrompt(
        group,
        baseState.askedQuestionIds,
        baseState.lastCategory
      );
      const text = `Letter ${letter}! ${prompt.text}`;
      return {
        assistantText: text,
        nextState: {
          ...baseState,
          askedQuestionIds: [...baseState.askedQuestionIds, prompt.id],
          lastCategory: prompt.category,
          lastActivity: 'mystery_letter',
          activeActivity: 'icebreaker',
          pendingRiddleAnswer: undefined,
          turns: [
            ...baseState.turns,
            { id: `a_${Date.now()}`, role: 'assistant', text, category: prompt.category },
          ],
        },
      };
    }
  }

  // Keep asking fresh activities/questions/puzzles as long as the lesson is still generating!
  const nextActivity = chooseNextActivity(baseState);

  if (nextActivity === 'mystery_number') {
    const promptText = withNamePrefix(
      learnerName,
      'Pick a mystery number from 1 to 10!'
    );
    const text = `${ack} ${promptText}`.trim();
    return {
      assistantText: text,
      nextState: {
        ...baseState,
        lastActivity: 'mystery_number',
        activeActivity: 'mystery_number',
        pendingRiddleAnswer: undefined,
        turns: [
          ...baseState.turns,
          { id: `a_${Date.now()}`, role: 'assistant', text, category: 'fun_choices' },
        ],
      },
    };
  }

  if (nextActivity === 'mystery_letter') {
    const promptText = withNamePrefix(
      learnerName,
      'Pick your favorite letter from A to Z!'
    );
    const text = `${ack} ${promptText}`.trim();
    return {
      assistantText: text,
      nextState: {
        ...baseState,
        lastActivity: 'mystery_letter',
        activeActivity: 'mystery_letter',
        pendingRiddleAnswer: undefined,
        turns: [
          ...baseState.turns,
          { id: `a_${Date.now()}`, role: 'assistant', text, category: 'favorites' },
        ],
      },
    };
  }

  const pool =
    nextActivity === 'funny_math'
      ? QUESTION_BANK.filter((q) => Boolean(q.isMath))
      : nextActivity === 'riddle_joke'
        ? QUESTION_BANK.filter((q) => Boolean(q.riddleAnswer) && !q.isMath)
        : QUESTION_BANK.filter((q) => !q.riddleAnswer);

  const recentIds = getRecentQuestionIds();
  const combinedAvoided = Array.from(
    new Set([...recentIds, ...baseState.askedQuestionIds])
  );
  const picked = selectUnusedPrompt(
    pool,
    combinedAvoided,
    baseState.lastCategory
  );
  recordAskedQuestionId(picked.id);
  const text = `${ack} ${picked.text}`.trim();

  return {
    assistantText: text,
    nextState: {
      ...baseState,
      askedQuestionIds: [...baseState.askedQuestionIds, picked.id],
      lastCategory: picked.category,
      lastActivity: nextActivity,
      activeActivity: nextActivity,
      pendingRiddleAnswer: picked.riddleAnswer,
      turns: [
        ...baseState.turns,
        { id: `a_${Date.now()}`, role: 'assistant', text, category: picked.category },
      ],
    },
  };
}

export function revealTimedPuzzle(params: {
  state: CuriositySessionState;
  isLessonReady: boolean;
}): {
  assistantText: string;
  nextState: CuriositySessionState;
} {
  const answer = params.state.pendingRiddleAnswer;
  if (!answer) {
    return { assistantText: '', nextState: params.state };
  }

  if (params.isLessonReady) {
    const namePart = params.state.learnerName ? `${params.state.learnerName}, ` : '';
    const text = `Time’s up! The answer is: ${answer} ${namePart}your learning experience is ready—let’s explore it together!`;
    return {
      assistantText: text,
      nextState: {
        ...params.state,
        pendingRiddleAnswer: undefined,
        turns: [
          ...params.state.turns,
          { id: `a_${Date.now()}`, role: 'assistant', text },
        ],
      },
    };
  }

  const nextActivity = chooseNextActivity(params.state);
  const pool =
    nextActivity === 'riddle_joke'
      ? QUESTION_BANK.filter((q) => Boolean(q.riddleAnswer))
      : QUESTION_BANK.filter((q) => !q.riddleAnswer);

  let nextPromptText: string;
  let nextCategory: CuriosityCategory = 'fun_choices';
  let nextRiddle: string | undefined;
  let nextAskedIds = params.state.askedQuestionIds;

  if (nextActivity === 'mystery_number') {
    nextPromptText = withNamePrefix(
      params.state.learnerName,
      'Pick a mystery number from 1 to 10!'
    );
  } else if (nextActivity === 'mystery_letter') {
    nextPromptText = withNamePrefix(
      params.state.learnerName,
      'Pick your favorite letter from A to Z!'
    );
    nextCategory = 'favorites';
  } else {
    const picked = selectUnusedPrompt(
      pool,
      params.state.askedQuestionIds,
      params.state.lastCategory
    );
    nextPromptText = picked.text;
    nextCategory = picked.category;
    nextRiddle = picked.riddleAnswer;
    nextAskedIds = [...params.state.askedQuestionIds, picked.id];
  }

  const text = `Time’s up! The answer is: ${answer} Next up: ${nextPromptText}`;
  return {
    assistantText: text,
    nextState: {
      ...params.state,
      askedQuestionIds: nextAskedIds,
      lastCategory: nextCategory,
      lastActivity: nextActivity,
      activeActivity: nextActivity,
      pendingRiddleAnswer: nextRiddle,
      turns: [
        ...params.state.turns,
        { id: `a_${Date.now()}`, role: 'assistant', text, category: nextCategory },
      ],
    },
  };
}

export function buildCuriosityRecap(state: CuriositySessionState): CuriosityRecap | null {
  if (state.turns.length === 0) return null;
  const namePart = state.learnerName ? `${state.learnerName}, before` : 'Before';
  const summary =
    state.learnerHighlights.length > 0
      ? `${namePart} jumping into "${state.topic}", you shared: "${state.learnerHighlights[state.learnerHighlights.length - 1]}".`
      : `${namePart} jumping into "${state.topic}", we took a quick warm-up break together.`;

  return {
    topic: state.topic,
    summary,
    learnerIdeas: state.learnerHighlights,
    bridgeToLesson: 'Now let’s dive into your interactive learning experience.',
  };
}
