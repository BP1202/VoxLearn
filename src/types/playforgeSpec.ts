import { z } from 'zod';
import type { AppInferenceSource } from './index';

export const PlayForgeModeSchema = z.enum([
  'recall_rush',
  'word_forge',
  'reality_lab',
  'teach_defeat',
  'adventure',
  'sequencer',
  'sandbox',
  'boss_duel',
]);

export type PlayForgeMode = z.infer<typeof PlayForgeModeSchema>;

// 1. Branching Escape Adventure
export const AdventureChoiceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(2),
  nextNodeId: z.string().min(1),
  hpDelta: z.number().int().min(-3).max(2).default(0),
  conceptExplanation: z.string().min(5),
  isGoal: z.boolean().default(false),
});

export const AdventureNodeSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2),
  narrative: z.string().min(10),
  clueUnlocked: z.string().optional(),
  choices: z.array(AdventureChoiceSchema).default([]),
});

export const AdventureGameSchema = z.object({
  setting: z.string().min(5),
  startingHp: z.number().int().min(2).max(5).default(3),
  startNodeId: z.string().min(1),
  nodes: z.array(AdventureNodeSchema).min(2),
});

// 2. Scene & Causality Sequencer
export const SequencerStepSchema = z.object({
  id: z.string().min(1),
  correctOrder: z.number().int().min(1),
  title: z.string().min(2),
  visualCue: z.string().min(5),
  conceptTag: z.string().min(1),
});

export const SequencerGameSchema = z.object({
  missionBrief: z.string().min(10),
  steps: z.array(SequencerStepSchema).min(3).max(6),
  brokenStepPrompt: z.string().min(10),
  diagnosticOptions: z.array(z.string().min(2)).min(2).max(4),
  correctDiagnosticIndex: z.number().int().min(0),
  diagnosticExplanation: z.string().min(5),
});

// 3. Interactive Cause-and-Effect Sandbox Lab
export const SandboxVariableSchema = z.object({
  key: z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/),
  label: z.string().min(2),
  min: z.number(),
  max: z.number(),
  step: z.number().positive().default(1),
  unit: z.string().default(''),
  defaultValue: z.number(),
});

export const SandboxOutputSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(2),
  unit: z.string().default(''),
  formula: z.string().min(1),
  maxExpected: z.number().positive().default(100),
});

export const SandboxMissionSchema = z.object({
  id: z.string().min(1),
  goalText: z.string().min(5),
  targetOutputKey: z.string().min(1),
  operator: z.enum(['gte', 'lte', 'between']),
  targetMin: z.number(),
  targetMax: z.number().optional(),
  hint: z.string().min(4),
});

export const SandboxGameSchema = z.object({
  labTitle: z.string().min(3),
  variables: z.array(SandboxVariableSchema).min(1).max(4),
  outputs: z.array(SandboxOutputSchema).min(1).max(3),
  missions: z.array(SandboxMissionSchema).min(1).max(4),
});

// 4. Misconception Boss Battle + Voice Blitz
export const BossRoundSchema = z.object({
  clue: z.string().min(5),
  misconceptionStatement: z.string().min(5),
  options: z.array(z.string().min(1)).min(2).max(4),
  correctIndex: z.number().int().min(0),
  explanation: z.string().min(5),
  voiceKeywords: z.array(z.string()).default([]),
});

export const BossDuelGameSchema = z.object({
  bossName: z.string().min(2),
  bossTitle: z.string().min(2),
  bossHp: z.number().int().min(2).max(10).default(3),
  playerHearts: z.number().int().min(2).max(5).default(3),
  rounds: z.array(BossRoundSchema).min(2),
});

// ─── New StoryCraft Mastery Arena Modes ──────────────────────────────────────

// 01. Recall Rush (Free Recall + Deeper Follow-up)
export const RecallConceptSchema = z.object({
  concept: z.string().min(2),
  keywords: z.array(z.string().min(2)).min(1),
  explanation: z.string().min(5),
});

export const RecallRushGameSchema = z.object({
  prompt: z.string().min(10),
  expectedConcepts: z.array(RecallConceptSchema).min(3).max(7),
  followUpQuestion: z.string().min(8),
  followUpKeywords: z.array(z.string().min(2)).min(1),
  followUpExplanation: z.string().min(5),
});

// 02. Word Forge (Fill the Gap + Sentence Scramble)
export const WordForgeGapSchema = z.object({
  sentenceWithBlank: z.string().min(8),
  choices: z.tuple([z.string().min(1), z.string().min(1)]),
  correctIndex: z.number().int().min(0).max(1),
  stagedHints: z.tuple([z.string().min(3), z.string().min(3)]),
  explanation: z.string().min(5),
});

export const WordForgeScrambleSchema = z.object({
  prompt: z.string().min(5),
  targetSentence: z.string().min(8),
  stagedHints: z.tuple([z.string().min(3), z.string().min(3)]),
  explanation: z.string().min(5),
});

export const WordForgeGameSchema = z.object({
  fillGaps: z.array(WordForgeGapSchema).min(2).max(5),
  scrambles: z.array(WordForgeScrambleSchema).min(1).max(3),
});

// 03. Reality Lab (Real-World Scenario + Decision + Reasoning)
export const RealityLabChoiceSchema = z.object({
  label: z.string().min(3),
  consequence: z.string().min(5),
  isOptimal: z.boolean().default(false),
});

export const RealityLabStepSchema = z.object({
  situation: z.string().min(10),
  choices: z.array(RealityLabChoiceSchema).min(2).max(4),
  explanation: z.string().min(5),
});

export const RealityLabGameSchema = z.object({
  scenarioTitle: z.string().min(3),
  context: z.string().min(10),
  variables: z.array(SandboxVariableSchema).max(3).optional(),
  steps: z.array(RealityLabStepSchema).min(2).max(4),
  reasoningPrompt: z.string().min(8),
  rubricKeywords: z.array(z.string().min(2)).min(2),
  finalConceptSummary: z.string().min(8),
});

// 04. Teach & Defeat (Explain in Own Words + AI Why/How Probes)
export const TeachProbeSchema = z.object({
  question: z.string().min(8),
  hintLadder: z.tuple([z.string().min(3), z.string().min(3)]),
  expectedKeywords: z.array(z.string().min(2)).min(1),
  targetExplanation: z.string().min(5),
});

export const TeachDefeatGameSchema = z.object({
  challengerName: z.string().min(2),
  challengerTitle: z.string().min(2),
  conceptPrompt: z.string().min(8),
  coreTruths: z.array(z.string().min(4)).min(2).max(5),
  coreKeywords: z.array(z.string().min(2)).min(2),
  followUpProbes: z.array(TeachProbeSchema).min(2).max(4),
});

export const PlayForgeGameSpecSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  topic: z.string().min(2),
  mode: PlayForgeModeSchema,
  language: z.string().default('English'),
  description: z.string().min(5),
  whyItMatters: z.string().min(5).optional(),
  recall_rush: RecallRushGameSchema.optional(),
  word_forge: WordForgeGameSchema.optional(),
  reality_lab: RealityLabGameSchema.optional(),
  teach_defeat: TeachDefeatGameSchema.optional(),
  adventure: AdventureGameSchema.optional(),
  sequencer: SequencerGameSchema.optional(),
  sandbox: SandboxGameSchema.optional(),
  boss_duel: BossDuelGameSchema.optional(),
  createdAt: z.number().default(() => Date.now()),
});

export type AdventureChoice = z.infer<typeof AdventureChoiceSchema>;
export type AdventureNode = z.infer<typeof AdventureNodeSchema>;
export type SandboxVariable = z.infer<typeof SandboxVariableSchema>;
export type SandboxOutput = z.infer<typeof SandboxOutputSchema>;
export type SandboxMission = z.infer<typeof SandboxMissionSchema>;
export type BossRound = z.infer<typeof BossRoundSchema>;
export type RecallRushGame = z.infer<typeof RecallRushGameSchema>;
export type WordForgeGame = z.infer<typeof WordForgeGameSchema>;
export type RealityLabGame = z.infer<typeof RealityLabGameSchema>;
export type TeachDefeatGame = z.infer<typeof TeachDefeatGameSchema>;
export type PlayForgeGameSpec = z.infer<typeof PlayForgeGameSpecSchema>;

export interface SavedPlayForgeGame {
  id: string;
  spec: PlayForgeGameSpec;
  actualSource: AppInferenceSource;
  bestScore: number;
  completed: boolean;
  updatedAt: number;
}

