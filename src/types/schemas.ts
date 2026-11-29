import { z } from 'zod';

// Mode 1: Story Mode
export const StoryChapterSchema = z.object({
  chapterNumber: z.number().int().default(1),
  title: z.string().min(2, 'Chapter title is required'),
  content: z.string().min(25, 'Chapter must have substantive educational content'),
  conceptsExplained: z.array(z.string()).default([]),
  realWorldBridge: z
    .object({
      analogy: z.string().min(5),
      whyItMatters: z.string().min(5),
      quickTip: z.string().optional(),
    })
    .optional(),
  conceptSpotlights: z
    .array(
      z.object({
        name: z.string().min(1),
        explanation: z.string().min(5),
      })
    )
    .optional(),
});

export const StoryCharacterSchema = z.object({
  name: z.string().min(1, 'Character name is required'),
  role: z.string().default('Guide'),
  description: z.string().optional(),
});

export const StoryDataSchema = z.object({
  characters: z.array(StoryCharacterSchema).min(1, 'Story must have at least 1 character'),
  setting: z.string().min(3, 'Setting description is required'),
  chapters: z.array(StoryChapterSchema).min(2, 'Story must have at least 2 chapters'),
  reflectionQuestions: z.array(z.string()).default([]),
});

// Mode 2: Movie Storyboard
export const StoryboardSceneSchema = z.object({
  sceneNumber: z.number().int().default(1),
  title: z.string().min(2, 'Scene title is required'),
  visualDescription: z.string().min(10, 'Scene visual description is required'),
  narration: z.string().min(10, 'Scene narration is required'),
  dialogue: z.string().optional(),
  learningConcept: z.string().default(''),
  transition: z.string().optional(),
});

export const StoryboardDataSchema = z.object({
  scenes: z.array(StoryboardSceneSchema).min(2, 'Storyboard must have at least 2 scenes'),
});

// Mode 3: Step-by-Step Tutorial
export const TutorialStepSchema = z.object({
  stepNumber: z.number().int().default(1),
  title: z.string().min(2, 'Step title is required'),
  explanation: z.string().min(15, 'Step explanation is required'),
  example: z.string().optional(),
  commonMistakes: z.string().optional(),
});

export const TutorialDataSchema = z.object({
  prerequisites: z.array(z.string()).default([]),
  steps: z.array(TutorialStepSchema).min(2, 'Tutorial must have at least 2 steps'),
});

// Mode 4: Memory Palace
export const PalaceLocationSchema = z.object({
  locationName: z.string().min(2, 'Location name is required'),
  concept: z.string().min(2, 'Concept is required'),
  memoryAssociation: z.string().min(5, 'Memory association is required'),
  recallCue: z.string().optional(),
});

export const MemoryPalaceDataSchema = z.object({
  environmentDescription: z.string().min(5, 'Environment description is required'),
  locations: z.array(PalaceLocationSchema).min(2, 'Memory palace must have at least 2 locations'),
  recallInstructions: z.string().default(''),
  reviewQuestions: z.array(z.string()).default([]),
});

// Mode 5: Interactive Simulation
export const SimulationChoiceSchema = z.object({
  id: z.string().default('A'),
  text: z.string().min(2, 'Choice description is required'),
  consequence: z.string().min(5, 'Consequence is required'),
  isOptimal: z.boolean().optional(),
  explanation: z.string().min(5, 'Explanation is required'),
});

export const SimulationStageSchema = z.object({
  stageNumber: z.number().int().default(1),
  context: z.string().min(5, 'Stage context is required'),
  prompt: z.string().min(5, 'Stage decision prompt is required'),
  choices: z.array(SimulationChoiceSchema).min(2, 'Each stage must have at least 2 choices'),
  learningOutcome: z.string().default(''),
});

export const SimulationDataSchema = z.object({
  scenarioBackground: z.string().min(5, 'Scenario background is required'),
  stages: z.array(SimulationStageSchema).min(2, 'Simulation must have at least 2 stages'),
});

// Mode 6: Quiz and Assessment
export const QuizQuestionSchema = z.object({
  question: z.string().min(5, 'Question text is required'),
  options: z.array(z.string().min(1)).min(2, 'Question must have at least 2 options'),
  correctIndex: z.number().int().default(0),
  explanation: z.string().min(5, 'Answer explanation is required'),
  difficulty: z.string().optional(),
});

export const QuizDataSchema = z.object({
  questions: z.array(QuizQuestionSchema).min(2, 'Quiz must have at least 2 questions'),
  scoreGuidance: z.string().optional(),
});

// Standard knowledge check item
export const KnowledgeCheckItemSchema = z.object({
  question: z.string().min(5, 'Question text is required'),
  options: z.array(z.string().min(1)).min(2, 'At least 2 options required'),
  correctIndex: z.number().int().default(0),
  explanation: z.string().min(5, 'Explanation is required'),
});

export const VisualShortcutStepSchema = z.object({
  stepNumber: z.number().int().default(1),
  label: z.string().min(2),
  description: z.string().optional(),
  keyConcept: z.string().optional(),
});

export const VisualShortcutSchema = z.object({
  hook: z.string().min(5),
  diagramSteps: z.array(VisualShortcutStepSchema).min(2).max(5),
  realWorldExample: z.string().min(10),
  tipsAndTricks: z.array(z.string().min(3)).min(1).max(5),
});

// Top-level validated generated experience
export const GeneratedExperienceSchema = z.object({
  title: z.string().min(2, 'Title is required'),
  introduction: z.string().min(10, 'Substantive introduction is required'),
  learningObjectives: z
    .array(z.string().min(3))
    .min(2, 'At least 2 learning objectives are required'),
  quickNotes: z.array(z.string().min(3)).optional(),
  mode: z.enum(['story', 'storyboard', 'tutorial', 'memory-palace', 'simulation', 'quiz']),
  audience: z.enum(['student', 'educator', 'professional']).default('student'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  language: z.string().default('English'),
  keyTakeaways: z
    .array(z.string().min(3))
    .min(2, 'At least 2 key takeaways are required'),
  knowledgeCheck: z.array(KnowledgeCheckItemSchema).default([]),
  visualShortcut: VisualShortcutSchema.optional(),

  // Mode-specific sections
  story: StoryDataSchema.optional(),
  storyboard: StoryboardDataSchema.optional(),
  tutorial: TutorialDataSchema.optional(),
  memoryPalace: MemoryPalaceDataSchema.optional(),
  simulation: SimulationDataSchema.optional(),
  quiz: QuizDataSchema.optional(),
});

export type VisualShortcut = z.infer<typeof VisualShortcutSchema>;
export type VisualShortcutStep = z.infer<typeof VisualShortcutStepSchema>;
export type GeneratedExperience = z.infer<typeof GeneratedExperienceSchema>;
export type StoryData = z.infer<typeof StoryDataSchema>;
export type StoryCharacter = z.infer<typeof StoryCharacterSchema>;
export type StoryChapter = z.infer<typeof StoryChapterSchema>;
export type StoryboardData = z.infer<typeof StoryboardDataSchema>;
export type StoryboardScene = z.infer<typeof StoryboardSceneSchema>;
export type TutorialData = z.infer<typeof TutorialDataSchema>;
export type TutorialStep = z.infer<typeof TutorialStepSchema>;
export type MemoryPalaceData = z.infer<typeof MemoryPalaceDataSchema>;
export type PalaceLocation = z.infer<typeof PalaceLocationSchema>;
export type SimulationData = z.infer<typeof SimulationDataSchema>;
export type SimulationStage = z.infer<typeof SimulationStageSchema>;
export type SimulationChoice = z.infer<typeof SimulationChoiceSchema>;
export type QuizData = z.infer<typeof QuizDataSchema>;
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;
export type KnowledgeCheckItem = z.infer<typeof KnowledgeCheckItemSchema>;

export const ReflectionFeedbackSchema = z.object({
  strength: z.string().min(5),
  missingPiece: z.string().min(5),
  suggestedActionPrompt: z.string().min(5),
});

export type ReflectionFeedback = z.infer<typeof ReflectionFeedbackSchema>;
