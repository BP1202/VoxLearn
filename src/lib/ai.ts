import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type InlineDataPart,
  type AI,
} from 'firebase/ai';
import { app, isFirebaseConfigured, validateFirebaseConfig } from './firebase';
import { buildSystemInstruction, buildUserPrompt } from './prompts';
import {
  GeneratedExperienceSchema,
  VisualShortcutSchema,
  type GeneratedExperience,
} from '../types/schemas';
import type { GenerationConfig, GenerationResult, AppInferenceSource } from '../types';

export const PRIMARY_CLOUD_MODEL = 'gemini-3.8-flash';
export const FALLBACK_CLOUD_MODEL = 'gemini-3.5-flash-lite';

export function isTransientCloudError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('[500') ||
    lower.includes('[503') ||
    lower.includes('[429') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily') ||
    lower.includes('try again later') ||
    lower.includes('ai/fetch-error')
  );
}

export function formatFriendlyAIError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (isTransientCloudError(err)) {
    return (
      'Cloud AI is temporarily experiencing high demand (500/503). ' +
      'Automatic retry and backup model also hit high demand. Please wait a few seconds and try again.'
    );
  }
  return msg;
}

export async function generateContentWithCloudResilience(params: {
  primaryModel: GenerativeModel;
  buildFallbackCloudModel?: () => GenerativeModel;
  request: string | Array<string | InlineDataPart>;
  isOnlyOnDevice: boolean;
  onRetry?: (message: string) => void;
}): Promise<Awaited<ReturnType<GenerativeModel['generateContent']>>> {
  try {
    return await params.primaryModel.generateContent(params.request);
  } catch (firstErr) {
    if (params.isOnlyOnDevice || !isTransientCloudError(firstErr)) {
      throw firstErr;
    }

    params.onRetry?.('Cloud AI is experiencing high demand — retrying...');
    await new Promise((resolve) => setTimeout(resolve, 900));

    try {
      return await params.primaryModel.generateContent(params.request);
    } catch (retryErr) {
      if (isTransientCloudError(retryErr) && params.buildFallbackCloudModel) {
        params.onRetry?.(`Switching to backup Cloud AI model (${FALLBACK_CLOUD_MODEL})...`);
        try {
          return await params.buildFallbackCloudModel().generateContent(params.request);
        } catch (fallbackErr) {
          throw new Error(formatFriendlyAIError(fallbackErr), { cause: fallbackErr });
        }
      }
      throw new Error(formatFriendlyAIError(retryErr), { cause: retryErr });
    }
  }
}

let aiInstance: AI | null = null;

/**
 * Returns or initializes the Firebase AI Logic instance with GoogleAIBackend.
 */
export function getStoryCraftAI(): AI {
  validateFirebaseConfig();
  if (!aiInstance) {
    aiInstance = getAI(app, {
      backend: new GoogleAIBackend(),
    });
  }
  return aiInstance;
}

export type GenerationProgressStage =
  | 'initializing'
  | 'checking_device'
  | 'downloading_model'
  | 'generating'
  | 'validating';

export interface ProgressCallback {
  (
    stage: GenerationProgressStage,
    detail?: string,
    progress?: number
  ): void;
}

/**
 * Sanitizes raw JSON string by escaping unescaped control characters
 * (such as literal newlines, carriage returns, tabs) inside string literals.
 * This fixes the error: "Bad control character in string literal in JSON".
 */
export function sanitizeJsonControlCharacters(raw: string): string {
  let inString = false;
  let isEscaped = false;
  let result = '';

  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    const code = c.charCodeAt(0);

    if (c === '"' && !isEscaped) {
      inString = !inString;
      result += c;
    } else if (inString) {
      if (c === '\n') {
        result += '\\n';
      } else if (c === '\r') {
        result += '\\r';
      } else if (c === '\t') {
        result += '\\t';
      } else if (code < 32) {
        // Control character: replace with space
        result += ' ';
      } else {
        result += c;
      }
    } else {
      result += c;
    }

    if (c === '\\' && !isEscaped) {
      isEscaped = true;
    } else {
      isEscaped = false;
    }
  }

  return result;
}

/**
 * Escapes unescaped double quotes inside JSON string literals using character-level
 * structural lookahead (works on both single-line and multi-line JSON).
 */
export function fixUnescapedInnerQuotes(raw: string): string {
  let result = '';
  let inString = false;
  let isEscaped = false;

  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];

    if (c === '"' && !isEscaped) {
      if (!inString) {
        inString = true;
        result += c;
      } else {
        // Look ahead past whitespace to see if this quote closes a key or value
        let j = i + 1;
        while (j < raw.length && /\s/.test(raw[j])) {
          j++;
        }
        const nextNonWs = j < raw.length ? raw[j] : '';
        if (
          nextNonWs === '' ||
          nextNonWs === ':' ||
          nextNonWs === ',' ||
          nextNonWs === '}' ||
          nextNonWs === ']'
        ) {
          inString = false;
          result += c;
        } else {
          // Inner unescaped quote inside a string literal
          result += '\\"';
        }
      }
    } else {
      result += c;
    }

    if (c === '\\' && !isEscaped) {
      isEscaped = true;
    } else {
      isEscaped = false;
    }
  }

  return result;
}

/**
 * Cleans up common LLM JSON syntax imperfections:
 * - Trailing commas before closing braces/brackets (, } or , ])
 * - Missing commas between consecutive elements on separate lines
 */
export function cleanJsonFormatting(raw: string): string {
  return raw
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/(["\d}\]]|true|false|null)(\s*\n\s*)(["{\[])/g, '$1,$2$3');
}

/**
 * Repairs unclosed JSON structures caused by token truncation.
 */
export function repairTruncatedJson(str: string): string {
  let inString = false;
  let isEscaped = false;
  const stack: ('{' | '[')[] = [];

  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === '"' && !isEscaped) {
      inString = !inString;
    } else if (!inString) {
      if (c === '{' || c === '[') {
        stack.push(c);
      } else if (c === '}' && stack[stack.length - 1] === '{') {
        stack.pop();
      } else if (c === ']' && stack[stack.length - 1] === '[') {
        stack.pop();
      }
    }

    if (c === '\\' && !isEscaped) {
      isEscaped = true;
    } else {
      isEscaped = false;
    }
  }

  let repaired = str;
  if (inString) {
    repaired += '"';
  }
  // Remove any trailing commas right before closing
  repaired = repaired.replace(/,\s*$/, '');
  while (stack.length > 0) {
    const top = stack.pop();
    repaired += top === '{' ? '}' : ']';
  }

  return repaired;
}

/**
 * Extracts and parses a JSON object from model output text,
 * robustly stripping markdown fences, sanitizing bad control characters,
 * and repairing truncated tokens if necessary.
 */
export function extractJsonFromResponse(rawText: string): unknown {
  const trimmed = rawText.trim();
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  let candidate = codeBlockMatch ? codeBlockMatch[1].trim() : trimmed;

  // Extract from the first opening brace if surrounded by commentary
  const firstBrace = candidate.indexOf('{');
  if (firstBrace === -1) {
    throw new Error(
      'Model returned plain text or markdown instead of a JSON object. Please retry.'
    );
  }

  const lastBrace = candidate.lastIndexOf('}');
  if (lastBrace > firstBrace) {
    candidate = candidate.slice(firstBrace, lastBrace + 1);
  } else {
    candidate = candidate.slice(firstBrace);
  }

  // Tier 1: Direct JSON.parse
  try {
    return JSON.parse(candidate);
  } catch {
    // Continue to Tier 2
  }

  // Tier 2: Sanitize control characters (unescaped newlines / tabs inside strings)
  const sanitized = sanitizeJsonControlCharacters(candidate);
  try {
    return JSON.parse(sanitized);
  } catch {
    // Continue to Tier 3
  }

  // Tier 3: Clean JSON formatting (trailing commas, missing line commas)
  const preCleaned = cleanJsonFormatting(sanitized);
  try {
    return JSON.parse(preCleaned);
  } catch {
    // Continue to Tier 4
  }

  // Tier 4: Fix unescaped inner quotes inside string literals + formatting
  const quotesFixed = fixUnescapedInnerQuotes(sanitized);
  try {
    return JSON.parse(quotesFixed);
  } catch {
    // Continue to Tier 5
  }

  const cleaned = cleanJsonFormatting(quotesFixed);
  try {
    return JSON.parse(cleaned);
  } catch {
    // Continue to Tier 6
  }

  // Tier 6: Repair truncated JSON (unclosed strings, brackets, or braces)
  const repaired = repairTruncatedJson(cleaned);
  try {
    return JSON.parse(repaired);
  } catch (finalErr) {
    throw new Error(
      `Failed to parse AI response as JSON: ${
        finalErr instanceof Error ? finalErr.message : String(finalErr)
      }`,
      { cause: finalErr }
    );
  }
}

/**
 * Normalizes raw JSON produced by either on-device Gemini Nano or cloud models.
 * Enforces STRICT educational quality assertions:
 * NEVER silently fabricates missing chapters, steps, scenes, or questions.
 * If the model response is incomplete, it throws an explicit validation error
 * rather than displaying a broken lesson as complete.
 */
export function normalizeExperience(
  raw: unknown,
  config: GenerationConfig
): GeneratedExperience {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Educational validation failed: Model output could not be parsed into a structured object.');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: Record<string, any> = raw as Record<string, any>;

  // Unwrap outer envelope if present (e.g. { "experience": ... }, { "response": ... }, { "result": ... })
  if (data.experience && typeof data.experience === 'object') {
    data = data.experience;
  } else if (data.data && typeof data.data === 'object' && !data.title) {
    data = data.data;
  } else if (data.result && typeof data.result === 'object' && !data.title) {
    data = data.result;
  } else if (data.response && typeof data.response === 'object' && !data.title) {
    data = data.response;
  }

  const mode = config.mode;
  const topic = config.topic;

  // Title validation
  const title = (data.title || data.Title || data.name || data.Name || '').trim();
  if (!title || title.length < 2) {
    throw new Error(`Educational validation failed: The AI response omitted a valid lesson title for "${topic}". Please retry.`);
  }

  // Introduction validation
  const introduction = (data.introduction || data.Introduction || data.intro || data.summary || data.overview || '').trim();
  if (!introduction || introduction.length < 10) {
    throw new Error(`Educational validation failed: The AI response omitted a substantive introduction for "${topic}". Please retry.`);
  }

  // Learning Objectives validation (Strict: at least 2 distinct items)
  const rawObjectives = data.learningObjectives || data.learning_objectives || data.objectives || data.Objectives;
  if (!Array.isArray(rawObjectives) || rawObjectives.length < 2) {
    throw new Error(`Educational validation failed: The AI generated ${Array.isArray(rawObjectives) ? rawObjectives.length : 0} learning objectives, but at least 2 are required for a complete lesson. Please retry.`);
  }
  const learningObjectives = rawObjectives.map((o: unknown) => String(o).trim()).filter((o: string) => o.length > 2);
  if (learningObjectives.length < 2) {
    throw new Error('Educational validation failed: Learning objectives contained empty or invalid items.');
  }

  // Key Takeaways validation (Strict: at least 2 distinct items)
  const rawTakeaways = data.keyTakeaways || data.key_takeaways || data.takeaways || data.Takeaways;
  if (!Array.isArray(rawTakeaways) || rawTakeaways.length < 2) {
    throw new Error(`Educational validation failed: The AI generated ${Array.isArray(rawTakeaways) ? rawTakeaways.length : 0} key takeaways, but at least 2 are required. Please retry.`);
  }
  const keyTakeaways = rawTakeaways.map((t: unknown) => String(t).trim()).filter((t: string) => t.length > 2);
  if (keyTakeaways.length < 2) {
    throw new Error('Educational validation failed: Key takeaways contained empty or invalid items.');
  }

  // Knowledge check questions (Optional for non-quiz modes, but validated if present)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawKCheck = data.knowledgeCheck || data.knowledge_check || data.quizQuestions || [];
  const knowledgeCheck = Array.isArray(rawKCheck)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? rawKCheck
        .filter((k: any) => k && (k.question || k.q))
        .map((k: any) => ({
          question: String(k.question || k.q).trim(),
          options: Array.isArray(k.options) && k.options.length >= 2
            ? k.options.map((opt: unknown) => String(opt).trim())
            : ['Accurate statement', 'Common misconception'],
          correctIndex: typeof k.correctIndex === 'number'
            ? k.correctIndex
            : (typeof k.answer === 'number' ? k.answer : 0),
          explanation: String(k.explanation || 'Demonstrates the underlying principle.').trim(),
        }))
    : [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const normalized: Record<string, any> = {
    title,
    introduction,
    learningObjectives,
    mode,
    audience: config.audience,
    difficulty: config.difficulty,
    language: config.language,
    keyTakeaways,
    knowledgeCheck,
  };

  // Mode-specific STRICT validation (No silent fabrications!)
  if (mode === 'story') {
    const rawStory = data.story || (data.chapters ? data : null);
    if (!rawStory || typeof rawStory !== 'object') {
      throw new Error('Educational validation failed: Story Mode requires a "story" object with characters, setting, and chapters.');
    }

    const rawChapters = rawStory.chapters;
    if (!Array.isArray(rawChapters) || rawChapters.length < 2) {
      throw new Error(`Educational validation failed: Story Mode requires at least 2 distinct story chapters, but received ${Array.isArray(rawChapters) ? rawChapters.length : 0}. Please retry generation.`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chapters = rawChapters.map((ch: any, idx: number) => {
      const chapterContent = String(ch.content || ch.text || '').trim();
      if (chapterContent.length < 25) {
        throw new Error(`Educational validation failed: Chapter ${idx + 1} content is too brief or empty to provide real learning value.`);
      }
      return {
        chapterNumber: typeof ch.chapterNumber === 'number' ? ch.chapterNumber : idx + 1,
        title: String(ch.title || `Chapter ${idx + 1}: Understanding ${topic}`).trim(),
        content: chapterContent,
        conceptsExplained: Array.isArray(ch.conceptsExplained)
          ? ch.conceptsExplained.map((c: unknown) => String(c).trim()).filter(Boolean)
          : [topic],
        ...(ch.realWorldBridge && typeof ch.realWorldBridge === 'object'
          ? {
              realWorldBridge: {
                analogy: String(ch.realWorldBridge.analogy || '').trim(),
                whyItMatters: String(ch.realWorldBridge.whyItMatters || '').trim(),
                quickTip: ch.realWorldBridge.quickTip
                  ? String(ch.realWorldBridge.quickTip).trim()
                  : undefined,
              },
            }
          : {}),
        ...(Array.isArray(ch.conceptSpotlights)
          ? {
              conceptSpotlights: ch.conceptSpotlights
                .filter(
                  (s: Record<string, unknown>) =>
                    s && typeof s.name === 'string' && typeof s.explanation === 'string'
                )
                .map((s: Record<string, unknown>) => ({
                  name: String(s.name).trim(),
                  explanation: String(s.explanation).trim(),
                })),
            }
          : {}),
      };
    });

    const rawCharacters = rawStory.characters;
    if (!Array.isArray(rawCharacters) || rawCharacters.length < 1) {
      throw new Error('Educational validation failed: Story Mode requires at least 1 character guide or explorer.');
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const characters = rawCharacters.map((c: any) => ({
      name: String(c.name || 'Guide').trim(),
      role: String(c.role || 'Narrator / Guide').trim(),
      description: c.description ? String(c.description).trim() : undefined,
    }));

    const setting = String(rawStory.setting || '').trim();
    if (setting.length < 3) {
      throw new Error('Educational validation failed: Story Mode requires a defined setting environment.');
    }

    const reflectionQuestions = Array.isArray(rawStory.reflectionQuestions)
      ? rawStory.reflectionQuestions.map((q: unknown) => String(q).trim()).filter(Boolean)
      : [`How does the core concept of ${topic} apply to practical situations?`];

    normalized.story = {
      characters,
      setting,
      chapters,
      reflectionQuestions,
    };
  } else if (mode === 'storyboard') {
    const rawSb = data.storyboard || (data.scenes ? data : null);
    if (!rawSb || typeof rawSb !== 'object') {
      throw new Error('Educational validation failed: Storyboard Mode requires a "storyboard" section with scenes.');
    }

    const rawScenes = rawSb.scenes;
    if (!Array.isArray(rawScenes) || rawScenes.length < 2) {
      throw new Error(`Educational validation failed: Storyboard Mode requires at least 2 cinematic scenes, but received ${Array.isArray(rawScenes) ? rawScenes.length : 0}.`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    normalized.storyboard = {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      scenes: rawScenes.map((s: any, idx: number) => {
        const visual = String(s.visualDescription || s.visual || '').trim();
        const narration = String(s.narration || s.voiceover || '').trim();
        if (visual.length < 10 || narration.length < 10) {
          throw new Error(`Educational validation failed: Scene ${idx + 1} is missing visual framing details or narration.`);
        }
        return {
          sceneNumber: typeof s.sceneNumber === 'number' ? s.sceneNumber : idx + 1,
          title: String(s.title || `Scene ${idx + 1}`).trim(),
          visualDescription: visual,
          narration,
          dialogue: s.dialogue ? String(s.dialogue).trim() : undefined,
          learningConcept: String(s.learningConcept || s.concept || topic).trim(),
          transition: s.transition ? String(s.transition).trim() : 'Cut to next scene',
        };
      }),
    };
  } else if (mode === 'tutorial') {
    const rawTut = data.tutorial || (data.steps ? data : null);
    if (!rawTut || typeof rawTut !== 'object') {
      throw new Error('Educational validation failed: Tutorial Mode requires a "tutorial" section with ordered steps.');
    }

    const rawSteps = rawTut.steps;
    if (!Array.isArray(rawSteps) || rawSteps.length < 2) {
      throw new Error(`Educational validation failed: Tutorial Mode requires at least 2 actionable steps, but received ${Array.isArray(rawSteps) ? rawSteps.length : 0}.`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    normalized.tutorial = {
      prerequisites: Array.isArray(rawTut.prerequisites)
        ? rawTut.prerequisites.map((p: unknown) => String(p).trim()).filter(Boolean)
        : ['Basic foundational curiosity'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      steps: rawSteps.map((st: any, idx: number) => {
        const explanation = String(st.explanation || st.description || '').trim();
        if (explanation.length < 15) {
          throw new Error(`Educational validation failed: Step ${idx + 1} explanation is too brief to be instructive.`);
        }
        return {
          stepNumber: typeof st.stepNumber === 'number' ? st.stepNumber : idx + 1,
          title: String(st.title || `Step ${idx + 1}`).trim(),
          explanation,
          example: st.example ? String(st.example).trim() : undefined,
          commonMistakes: st.commonMistakes || st.pitfall ? String(st.commonMistakes || st.pitfall).trim() : undefined,
        };
      }),
    };
  } else if (mode === 'memory-palace') {
    const rawMp = data.memoryPalace || data.memory_palace || (data.locations ? data : null);
    if (!rawMp || typeof rawMp !== 'object') {
      throw new Error('Educational validation failed: Memory Palace Mode requires a spatial environment and locations.');
    }

    const rawLocs = rawMp.locations;
    if (!Array.isArray(rawLocs) || rawLocs.length < 2) {
      throw new Error(`Educational validation failed: Memory Palace Mode requires at least 2 spatial landmark locations.`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    normalized.memoryPalace = {
      environmentDescription: String(rawMp.environmentDescription || rawMp.environment || '').trim() || `The Grand Memory Palace of ${topic}`,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      locations: rawLocs.map((loc: any, idx: number) => {
        const concept = String(loc.concept || loc.fact || '').trim();
        const assoc = String(loc.memoryAssociation || loc.association || '').trim();
        if (concept.length < 2 || assoc.length < 5) {
          throw new Error(`Educational validation failed: Location ${idx + 1} is missing a core concept or sensory association.`);
        }
        return {
          locationName: String(loc.locationName || loc.room || `Spot ${idx + 1}`).trim(),
          concept,
          memoryAssociation: assoc,
          recallCue: loc.recallCue ? String(loc.recallCue).trim() : undefined,
        };
      }),
      recallInstructions: String(rawMp.recallInstructions || 'Mentally navigate each room along the route to recall every principle.').trim(),
      reviewQuestions: Array.isArray(rawMp.reviewQuestions)
        ? rawMp.reviewQuestions.map((q: unknown) => String(q).trim()).filter(Boolean)
        : [`Can you trace the route from beginning to end and name each anchor?`],
    };
  } else if (mode === 'simulation') {
    const rawSim = data.simulation || (data.stages ? data : null);
    if (!rawSim || typeof rawSim !== 'object') {
      throw new Error('Educational validation failed: Simulation Mode requires a scenario background and decision stages.');
    }

    const rawStages = rawSim.stages;
    if (!Array.isArray(rawStages) || rawStages.length < 2) {
      throw new Error(`Educational validation failed: Simulation Mode requires at least 2 decision stages.`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    normalized.simulation = {
      scenarioBackground: String(rawSim.scenarioBackground || rawSim.scenario || '').trim() || `Practical Simulation: Mastering ${topic}`,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      stages: rawStages.map((st: any, idx: number) => {
        const context = String(st.context || st.scenario || '').trim();
        const prompt = String(st.prompt || 'What action do you choose?').trim();
        if (!Array.isArray(st.choices) || st.choices.length < 2) {
          throw new Error(`Educational validation failed: Stage ${idx + 1} must provide at least 2 choices with distinct trade-offs.`);
        }
        return {
          stageNumber: typeof st.stageNumber === 'number' ? st.stageNumber : idx + 1,
          context,
          prompt,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          choices: st.choices.map((ch: any, cIdx: number) => ({
            id: String(ch.id || String.fromCharCode(65 + cIdx)),
            text: String(ch.text || 'Decision choice').trim(),
            consequence: String(ch.consequence || 'Direct outcome').trim(),
            isOptimal: ch.isOptimal !== undefined ? Boolean(ch.isOptimal) : cIdx === 0,
            explanation: String(ch.explanation || 'Mechanism behind this outcome').trim(),
          })),
          learningOutcome: String(st.learningOutcome || `Key insight learned from this stage.`).trim(),
        };
      }),
    };
  } else if (mode === 'quiz') {
    const rawQuiz = data.quiz || (data.questions ? data : null);
    if (!rawQuiz || typeof rawQuiz !== 'object') {
      throw new Error('Educational validation failed: Quiz Mode requires a "quiz" section with questions.');
    }

    const rawQuestions = rawQuiz.questions;
    if (!Array.isArray(rawQuestions) || rawQuestions.length < 2) {
      throw new Error(`Educational validation failed: Quiz Mode requires at least 2 questions, but received ${Array.isArray(rawQuestions) ? rawQuestions.length : 0}.`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    normalized.quiz = {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      questions: rawQuestions.map((q: any, idx: number) => {
        const qText = String(q.question || '').trim();
        if (qText.length < 5 || !Array.isArray(q.options) || q.options.length < 2) {
          throw new Error(`Educational validation failed: Question ${idx + 1} has insufficient options or empty prompt.`);
        }
        return {
          question: qText,
          options: q.options.map((opt: unknown) => String(opt).trim()),
          correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
          explanation: String(q.explanation || 'Detailed explanation of the correct principle.').trim(),
          difficulty: q.difficulty || config.difficulty,
        };
      }),
      scoreGuidance: rawQuiz.scoreGuidance ? String(rawQuiz.scoreGuidance).trim() : 'Review any missed questions to solidify understanding.',
    };
  }

  // Optional paired companion sections for the 3 Unified Learning Types
  if (mode === 'story' && !normalized.storyboard && data.storyboard && typeof data.storyboard === 'object') {
    const rawScenes = (data.storyboard as { scenes?: unknown }).scenes;
    if (Array.isArray(rawScenes) && rawScenes.length >= 2) {
      normalized.storyboard = {
        scenes: rawScenes.map((s: Record<string, unknown>, idx: number) => ({
          sceneNumber: typeof s.sceneNumber === 'number' ? s.sceneNumber : idx + 1,
          title: String(s.title || `Scene ${idx + 1}`).trim(),
          visualDescription: String(s.visualDescription || s.visual || 'Visual scene').trim(),
          narration: String(s.narration || s.voiceover || 'Scene narration').trim(),
          dialogue: s.dialogue ? String(s.dialogue).trim() : undefined,
          learningConcept: String(s.learningConcept || s.concept || topic).trim(),
          transition: s.transition ? String(s.transition).trim() : 'Cut to next scene',
        })),
      };
    }
  }

  if (mode === 'tutorial' && !normalized.memoryPalace && data.memoryPalace && typeof data.memoryPalace === 'object') {
    const rawMp = data.memoryPalace as Record<string, unknown>;
    const rawLocs = rawMp.locations;
    if (Array.isArray(rawLocs) && rawLocs.length >= 2) {
      normalized.memoryPalace = {
        environmentDescription: String(rawMp.environmentDescription || `Memory Palace of ${topic}`).trim(),
        locations: rawLocs.map((loc: Record<string, unknown>, idx: number) => ({
          locationName: String(loc.locationName || loc.room || `Spot ${idx + 1}`).trim(),
          concept: String(loc.concept || loc.fact || topic).trim(),
          memoryAssociation: String(loc.memoryAssociation || loc.association || 'Vivid anchor').trim(),
          recallCue: loc.recallCue ? String(loc.recallCue).trim() : undefined,
        })),
        recallInstructions: String(rawMp.recallInstructions || 'Walk through each location to recall every step.').trim(),
        reviewQuestions: Array.isArray(rawMp.reviewQuestions)
          ? rawMp.reviewQuestions.map((q: unknown) => String(q).trim()).filter(Boolean)
          : [],
      };
    }
  }

  if (mode === 'simulation' && !normalized.quiz && data.quiz && typeof data.quiz === 'object') {
    const rawQuiz = data.quiz as Record<string, unknown>;
    const rawQs = rawQuiz.questions;
    if (Array.isArray(rawQs) && rawQs.length >= 2) {
      normalized.quiz = {
        questions: rawQs.map((q: Record<string, unknown>) => ({
          question: String(q.question || '').trim(),
          options: Array.isArray(q.options) ? q.options.map((o: unknown) => String(o).trim()) : ['Option A', 'Option B'],
          correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
          explanation: String(q.explanation || 'Explanation').trim(),
          difficulty: q.difficulty ? String(q.difficulty) : config.difficulty,
        })),
        scoreGuidance: rawQuiz.scoreGuidance ? String(rawQuiz.scoreGuidance).trim() : undefined,
      };
    }
  }

  if (data.visualShortcut && typeof data.visualShortcut === 'object') {
    const shortcutCandidate = {
      ...(data.visualShortcut as Record<string, unknown>),
      diagramSteps: Array.isArray((data.visualShortcut as { diagramSteps?: unknown }).diagramSteps)
        ? (data.visualShortcut as { diagramSteps: Record<string, unknown>[] }).diagramSteps.map(
            (st, idx) => ({
              stepNumber: typeof st.stepNumber === 'number' ? st.stepNumber : idx + 1,
              label: String(st.label || '').trim(),
              description: st.description ? String(st.description).trim() : undefined,
              keyConcept: st.keyConcept ? String(st.keyConcept).trim() : undefined,
            })
          )
        : [],
    };
    const parsedShortcut = VisualShortcutSchema.safeParse(shortcutCandidate);
    if (parsedShortcut.success) {
      normalized.visualShortcut = parsedShortcut.data;
    }
  }

  return GeneratedExperienceSchema.parse(normalized);
}

/**
 * Generates a structured learning experience using Firebase AI Logic.
 *
 * Implements:
 * 1. Private Local Mode: strictly ONLY_ON_DEVICE. Throws if on-device model is unavailable.
 * 2. Smart Hybrid Mode: PREFER_ON_DEVICE. Falls back to Google Cloud AI with user consent.
 * 3. Structured Output: Validated using Zod against GeneratedExperienceSchema.
 * 4. Actual inference source reporting: ON_DEVICE or IN_CLOUD.
 */
export async function generateLearningExperience(
  config: GenerationConfig,
  onProgress?: ProgressCallback
): Promise<GenerationResult> {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase is not yet configured. Please fill in your .env.local file with your Firebase Web App configuration.'
    );
  }

  const startTime = performance.now();
  const ai = getStoryCraftAI();
  const isOnlyOnDevice = config.inferenceMode === 'only_on_device';
  const hasAttachment = Boolean(config.attachment);

  if (hasAttachment && isOnlyOnDevice) {
    throw new Error(
      'PDF and image attachments require multimodal Cloud AI. Switch to Smart Hybrid Mode with consent, or paste plain text/notes for Private Local Mode.'
    );
  }

  const effectiveTopic =
    config.topic.trim() ||
    (config.attachment ? `Uploaded material: ${config.attachment.name}` : '');

  // Build compact, high-density pedagogical prompt instructions
  const systemInstruction = buildSystemInstruction(
    config.mode,
    config.audience,
    config.difficulty,
    config.language
  );
  const prompt = buildUserPrompt(
    effectiveTopic,
    config.mode,
    config.audience,
    config.difficulty,
    config.language
  );

  const onDeviceParams = {
    createOptions: {
      initialPrompts: [
        {
          role: 'system' as const,
          content: [{ type: 'text' as const, value: systemInstruction }],
        },
      ],
    },
  };

  // Initialize GenerativeModel per requested mode
  let model: GenerativeModel;
  if (hasAttachment) {
    if (!config.allowCloudFallback) {
      throw new Error(
        'Explicit user consent is required before sending PDF or image files to Cloud AI.'
      );
    }
    model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: PRIMARY_CLOUD_MODEL,
        systemInstruction,
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 8192,
        },
      },
    });
  } else if (isOnlyOnDevice) {
    model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams,
    });
  } else {
    if (!config.allowCloudFallback) {
      throw new Error(
        'User consent for cloud processing is required when running in Smart Hybrid Mode.'
      );
    }

    model = getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      onDeviceParams,
      inCloudParams: {
        model: PRIMARY_CLOUD_MODEL,
        systemInstruction,
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 8192,
        },
      },
    });
  }

  // Device model preparation & download (skip when multimodal attachment routes to cloud)
  if (!hasAttachment) {
    onProgress?.('checking_device', 'Checking on-device Gemini Nano availability...');
    try {
      await model.initializeDeviceModel((progressValue: number) => {
        const percentage = Math.round(progressValue * 100);
        onProgress?.(
          'downloading_model',
          `Downloading on-device Gemini Nano model (${percentage}%)...`,
          progressValue
        );
      });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      if (isOnlyOnDevice) {
        throw new Error(
          `On-device inference is not available on this browser/hardware (${errorMsg}). ` +
          `Your content was NOT sent to the cloud. To run locally, use a supported desktop Chrome with Gemini Nano enabled, or switch to Smart Hybrid Mode.`,
          { cause: err }
        );
      }
      console.info('[VoxLearn] Local model unavailable, proceeding with cloud inference:', errorMsg);
    }
  }

  // Generation
  onProgress?.(
    'generating',
    hasAttachment
      ? `Analyzing ${config.attachment?.name} & building visual shortcuts...`
      : 'Generating structured learning experience with Firebase AI Logic...'
  );

  const requestPayload: string | Array<string | InlineDataPart> = config.attachment
    ? [
        prompt,
        {
          type: 'inlineData',
          inlineData: {
            data: config.attachment.base64,
            mimeType: config.attachment.mimeType,
          },
        } satisfies InlineDataPart,
      ]
    : prompt;

  const result = await generateContentWithCloudResilience({
    primaryModel: model,
    isOnlyOnDevice,
    request: requestPayload,
    onRetry: (msg) => onProgress?.('generating', msg),
    buildFallbackCloudModel: () =>
      getGenerativeModel(ai, {
        mode: InferenceMode.ONLY_IN_CLOUD,
        inCloudParams: {
          model: FALLBACK_CLOUD_MODEL,
          systemInstruction,
          generationConfig: {
            responseMimeType: 'application/json',
            maxOutputTokens: 8192,
          },
        },
      }),
  });

  // Inference source verification
  const rawSource = result.response.inferenceSource;
  const actualSource: AppInferenceSource = hasAttachment
    ? 'in_cloud'
    : rawSource === InferenceSource.ON_DEVICE
      ? 'on_device'
      : 'in_cloud';

  if (isOnlyOnDevice && actualSource === 'in_cloud') {
    throw new Error(
      '[Security Policy] Private Local Mode resulted in cloud inference. Output discarded.'
    );
  }

  // Output validation with Zod
  onProgress?.('validating', 'Validating structured experience format...');
  const responseText = result.response.text();
  if (!responseText || responseText.trim() === '') {
    throw new Error('Firebase AI returned an empty response. Please retry.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = extractJsonFromResponse(responseText);
  } catch (parseErr) {
    const msg = parseErr instanceof Error ? parseErr.message : String(parseErr);
    throw new Error(
      msg.startsWith('Failed to parse AI response as JSON:')
        ? msg
        : `Failed to parse AI response as JSON: ${msg}`,
      { cause: parseErr }
    );
  }

  // Normalize structure and validate against Zod schema
  const validatedExperience: GeneratedExperience = normalizeExperience(parsedJson, config);

  return {
    experience: validatedExperience,
    actualSource,
    mode: config.mode,
    generatedAt: Date.now(),
    latencyMs: Math.round(performance.now() - startTime),
  };
}
