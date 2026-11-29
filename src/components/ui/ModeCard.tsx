import {
  BookOpen,
  Film,
  ListOrdered,
  Building2,
  GitBranch,
  Trophy,
  Check,
} from 'lucide-react';
import type { LearningModeId } from '../../types/index.ts';
import './ModeCard.css';

export interface ModeCardData {
  id: LearningModeId;
  name: string;
  tagline: string;
  description: string;
  colorFrom: string;
  colorTo: string;
  iconColor: string;
}

// eslint-disable-next-line react-refresh/only-export-components
export const UNIFIED_LEARNING_MODES: ModeCardData[] = [
  {
    id: 'story',
    name: 'Visual Story & Cinema',
    tagline: 'Story Mode + Movie Storyboard',
    description:
      'Learn through an engaging narrative with real-world connections, then explore it scene-by-scene as a movie storyboard.',
    colorFrom: '#f59e0b',
    colorTo: '#8b5cf6',
    iconColor: '#f59e0b',
  },
  {
    id: 'tutorial',
    name: 'Guided Lab & Memory',
    tagline: 'Step-by-Step Tutorial + Memory Palace',
    description:
      'Master how it works with ordered steps and examples, then lock key facts into a vivid spatial Memory Palace.',
    colorFrom: '#10b981',
    colorTo: '#3b82f6',
    iconColor: '#10b981',
  },
  {
    id: 'simulation',
    name: 'Simulation & Challenge',
    tagline: 'Interactive Simulation + Mastery Quiz',
    description:
      'Make decisions in a realistic scenario, observe consequences, and prove mastery with an interactive quiz.',
    colorFrom: '#ef4444',
    colorTo: '#06b6d4',
    iconColor: '#ef4444',
  },
];

// eslint-disable-next-line react-refresh/only-export-components
export const LEARNING_MODES: ModeCardData[] = [
  {
    id: 'story',
    name: 'Story Mode',
    tagline: 'Learn through narrative',
    description:
      'Transform any topic into an engaging educational story with characters, settings, and meaningful takeaways.',
    colorFrom: '#f59e0b',
    colorTo: '#f97316',
    iconColor: '#f59e0b',
  },
  {
    id: 'storyboard',
    name: 'Movie Storyboard',
    tagline: 'Scene-by-scene visuals',
    description:
      'Break down complex concepts into a cinematic sequence of scenes with narration, dialogue, and learning moments.',
    colorFrom: '#8b5cf6',
    colorTo: '#a78bfa',
    iconColor: '#8b5cf6',
  },
  {
    id: 'tutorial',
    name: 'Step-by-Step Tutorial',
    tagline: 'Guided skill building',
    description:
      'Get a structured walkthrough with clear steps, examples, common mistakes, and a knowledge check at the end.',
    colorFrom: '#10b981',
    colorTo: '#34d399',
    iconColor: '#10b981',
  },
  {
    id: 'memory-palace',
    name: 'Memory Palace',
    tagline: 'Spatial memorization',
    description:
      'Anchor facts to vivid locations in an imagined environment — a proven technique for deep, lasting recall.',
    colorFrom: '#3b82f6',
    colorTo: '#60a5fa',
    iconColor: '#3b82f6',
  },
  {
    id: 'simulation',
    name: 'Interactive Simulation',
    tagline: 'Learn by deciding',
    description:
      'Enter a scenario, make decisions, and see the consequences unfold — building intuition through experience.',
    colorFrom: '#ef4444',
    colorTo: '#f87171',
    iconColor: '#ef4444',
  },
  {
    id: 'quiz',
    name: 'Challenge & Quiz',
    tagline: 'Active recall practice',
    description:
      'Test your understanding with curated questions, immediate feedback, and a final score to track your mastery.',
    colorFrom: '#06b6d4',
    colorTo: '#22d3ee',
    iconColor: '#06b6d4',
  },
];

function getModeIcon(id: LearningModeId, size: number, color: string) {
  switch (id) {
    case 'story':          return <BookOpen size={size} color={color} strokeWidth={1.75} />;
    case 'storyboard':     return <Film size={size} color={color} strokeWidth={1.75} />;
    case 'tutorial':       return <ListOrdered size={size} color={color} strokeWidth={1.75} />;
    case 'memory-palace':  return <Building2 size={size} color={color} strokeWidth={1.75} />;
    case 'simulation':     return <GitBranch size={size} color={color} strokeWidth={1.75} />;
    case 'quiz':           return <Trophy size={size} color={color} strokeWidth={1.75} />;
  }
}

interface ModeCardProps {
  mode: ModeCardData;
  selected: boolean;
  onSelect: (id: LearningModeId) => void;
  compact?: boolean;
}

export function ModeCard({ mode, selected, onSelect, compact = false }: ModeCardProps) {
  const iconSize = compact ? 18 : 22;

  return (
    <article
      className={`mode-card${selected ? ' selected' : ''}${compact ? ' compact' : ''}`}
      onClick={() => onSelect(mode.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(mode.id); } }}
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={`${mode.name}: ${mode.tagline}`}
    >
      {/* Selected checkmark */}
      {selected && (
        <div className="mode-card-selected-badge" aria-hidden="true">
          <Check size={12} color="#fff" strokeWidth={3} />
        </div>
      )}

      {/* Icon */}
      <div
        className="mode-card-icon-wrap"
        aria-hidden="true"
        style={{
          background: `linear-gradient(135deg, ${mode.colorFrom}18, ${mode.colorTo}28)`,
        }}
      >
        {getModeIcon(mode.id, iconSize, mode.iconColor)}
      </div>

      {/* Text */}
      <div className="mode-card-body">
        <div className="mode-card-name">{mode.name}</div>
        <div className="mode-card-tagline">{mode.tagline}</div>
        {!compact && (
          <div className="mode-card-description">{mode.description}</div>
        )}
      </div>
    </article>
  );
}
