// Core shared types for StoryCraft AI
import type { GeneratedExperience } from './schemas';

export * from './schemas';

export type NavSection =
  | 'home'
  | 'knowledge'
  | 'learn'
  | 'studio'
  | 'library'
  | 'settings';

export type LearningModeId =
  | 'story'
  | 'storyboard'
  | 'tutorial'
  | 'memory-palace'
  | 'simulation'
  | 'quiz';

export type Audience = 'student' | 'educator' | 'professional';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type AppInferenceMode = 'only_on_device' | 'prefer_on_device';

export type AppInferenceSource = 'on_device' | 'in_cloud';

export interface LearningMode {
  id: LearningModeId;
  name: string;
  tagline: string;
  description: string;
  icon: string;
}

export interface MaterialAttachment {
  name: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  base64: string;
}

export interface GenerationConfig {
  topic: string;
  mode: LearningModeId;
  audience: Audience;
  difficulty: Difficulty;
  language: string;
  inferenceMode: AppInferenceMode;
  allowCloudFallback?: boolean;
  attachment?: MaterialAttachment;
}

export interface GenerationResult {
  experience: GeneratedExperience;
  actualSource: AppInferenceSource;
  mode: LearningModeId;
  generatedAt: number;
  latencyMs?: number;
}

// Learning pack — persisted in IndexedDB in Milestone 4
export interface LearningPack {
  id: string;
  title: string;
  topic: string;
  mode: LearningModeId;
  audience: Audience;
  difficulty: Difficulty;
  language: string;
  createdAt: number;
  updatedAt: number;
  actualSource: AppInferenceSource;
  content: GeneratedExperience;
}
