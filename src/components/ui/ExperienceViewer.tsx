import { useMemo, useState } from 'react';
import {
  Sparkles,
  Cpu,
  Cloud,
  CheckCircle2,
  BookOpen,
  Film,
  ListOrdered,
  Building2,
  GitBranch,
  Trophy,
  RotateCcw,
  Copy,
  Check,
  Bookmark,
  Gamepad2,
  MessageSquare,
  Presentation,
} from 'lucide-react';
import type { GeneratedExperience } from '../../types/schemas';
import type { AppInferenceMode, AppInferenceSource, LearningModeId } from '../../types';
import { StoryViewer } from './modes/StoryViewer';
import { StoryboardViewer } from './modes/StoryboardViewer';
import { TutorialViewer } from './modes/TutorialViewer';
import { MemoryPalaceViewer } from './modes/MemoryPalaceViewer';
import { SimulationViewer } from './modes/SimulationViewer';
import { QuizViewer } from './modes/QuizViewer';
import { VisualShortcutCard } from './VisualShortcutCard';
import { WordExplainPopover } from './WordExplainPopover';
import { LessonAudioBar } from './LessonAudioBar';
import { ContextSidePanel } from './ContextSidePanel';
import { LessonSlideDeck } from './LessonSlideDeck';
import { CheckAndReflectSection } from './CheckAndReflectSection';
import { extractLessonSegments } from '../../lib/lessonContentAdapter';
import {
  buildLessonKey,
  extractImportantWords,
  extractQuickNotes,
  extractRealWorldExamples,
} from '../../lib/lessonCompanionExtractor';
import { useLessonVoiceover } from '../../hooks/useLessonVoiceover';
import type { CuriosityRecap } from '../../lib/curiosityService';
import './ExperienceViewer.css';

interface ExperienceViewerProps {
  experience: GeneratedExperience;
  actualSource: AppInferenceSource;
  latencyMs?: number;
  onReset: () => void;
  isSaved?: boolean;
  onSave?: () => Promise<void> | void;
  onOpenStudioWithPrompt?: (prompt: string) => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  curiosityRecap?: CuriosityRecap | null;
  inferenceMode?: AppInferenceMode;
  allowCloudFallback?: boolean;
}

export function ExperienceViewer({
  experience,
  actualSource,
  latencyMs,
  onReset,
  isSaved = true,
  onSave,
  onOpenStudioWithPrompt,
  curiosityRecap = null,
}: ExperienceViewerProps) {
  const [copied, setCopied] = useState(false);
  const [copiedNotes, setCopiedNotes] = useState(false);
  const [showRecap, setShowRecap] = useState(true);
  const [showSlideDeck, setShowSlideDeck] = useState(false);
  const [activeSubView, setActiveSubView] = useState<'primary' | 'companion'>('primary');

  const { segments, sections } = useMemo(
    () => extractLessonSegments(experience, curiosityRecap),
    [experience, curiosityRecap]
  );

  const lessonKey = useMemo(() => buildLessonKey(experience), [experience]);
  const importantWords = useMemo(() => extractImportantWords(experience), [experience]);
  const realWorldExamples = useMemo(
    () => extractRealWorldExamples(experience),
    [experience]
  );
  const quickNotes = useMemo(() => extractQuickNotes(experience), [experience]);

  const voiceover = useLessonVoiceover({
    segments,
    sections,
    language: experience.language,
    autoStart: Boolean(curiosityRecap),
  });

  function handleCopyJson() {
    navigator.clipboard.writeText(JSON.stringify(experience, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function getModeIcon(mode: LearningModeId) {
    switch (mode) {
      case 'story':
        return <BookOpen size={18} />;
      case 'storyboard':
        return <Film size={18} />;
      case 'tutorial':
        return <ListOrdered size={18} />;
      case 'memory-palace':
        return <Building2 size={18} />;
      case 'simulation':
        return <GitBranch size={18} />;
      case 'quiz':
        return <Trophy size={18} />;
    }
  }

  return (
    <div className="viewer-workspace">
      <article className="viewer" aria-label="Generated Learning Experience">
      {/* Top Header & Metadata */}
      <header className="viewer-header">
        <div className="viewer-badges">
          {/* Actual runtime inference source */}
          {actualSource === 'on_device' ? (
            <span className="badge badge-success source-badge">
              <Cpu size={14} />
              Actual Source: ON_DEVICE (Chrome Gemini Nano)
              {latencyMs !== undefined ? ` · ${latencyMs}ms` : ''}
            </span>
          ) : (
            <span className="badge badge-accent source-badge">
              <Cloud size={14} />
              Actual Source: IN_CLOUD (Google Cloud AI)
              {latencyMs !== undefined ? ` · ${latencyMs}ms` : ''}
            </span>
          )}

          <span className="badge badge-info">
            {getModeIcon(experience.mode)}
            {experience.mode.toUpperCase()}
          </span>
          <span className="badge">{experience.audience.toUpperCase()}</span>
          <span className="badge">{experience.difficulty.toUpperCase()}</span>
          <span className="badge">{experience.language}</span>
        </div>

        <h1 className="viewer-title">{experience.title}</h1>
        <p className="viewer-intro">{experience.introduction}</p>

        {curiosityRecap && showRecap && (
          <div className="curiosity-recap-card" role="note" aria-label="Curiosity Mode Recap">
            <div className="curiosity-recap-head">
              <span className="curiosity-recap-kicker">
                <MessageSquare size={13} />
                We discussed…
              </span>
              <button
                type="button"
                className="curiosity-recap-dismiss"
                onClick={() => setShowRecap(false)}
                aria-label="Dismiss recap"
              >
                Hide
              </button>
            </div>
            <p className="curiosity-recap-summary">{curiosityRecap.summary}</p>
            <span className="curiosity-recap-bridge">{curiosityRecap.bridgeToLesson}</span>
          </div>
        )}

        <LessonAudioBar
          supported={voiceover.supported}
          status={voiceover.status}
          currentIndex={voiceover.currentIndex}
          totalSegments={voiceover.totalSegments}
          currentSegment={voiceover.currentSegment}
          sections={sections}
          rate={voiceover.rate}
          isMuted={voiceover.isMuted}
          onPlay={voiceover.play}
          onPause={voiceover.pause}
          onReplay={voiceover.replay}
          onPrev={voiceover.prev}
          onNext={voiceover.next}
          onJumpToSection={voiceover.jumpToSection}
          onChangeRate={voiceover.setRate}
          onToggleMute={voiceover.toggleMute}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-3)' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              if (voiceover.status === 'playing') voiceover.pause();
              setShowSlideDeck(true);
            }}
          >
            <Presentation size={14} />
            <span>Present Slides</span>
          </button>
        </div>

        {showSlideDeck && (
          <LessonSlideDeck
            experience={experience}
            quickNotes={quickNotes}
            onClose={() => setShowSlideDeck(false)}
          />
        )}
      </header>

      {/* Mode-Specific Content Section with Contextual Word Explain */}
      <WordExplainPopover language={experience.language} lessonKey={lessonKey}>
        <section className="viewer-mode-content">
          {((experience.mode === 'story' && experience.story && experience.storyboard) ||
            (experience.mode === 'tutorial' && experience.tutorial && experience.memoryPalace) ||
            (experience.mode === 'simulation' && experience.simulation && experience.quiz)) && (
            <div className="cs-view-tabs" role="tablist" aria-label="Combined experience sections" style={{ marginBottom: 'var(--space-4)' }}>
              <button
                type="button"
                role="tab"
                aria-selected={activeSubView === 'primary'}
                className={`cs-view-tab ${activeSubView === 'primary' ? 'active' : ''}`}
                onClick={() => setActiveSubView('primary')}
              >
                {experience.mode === 'story'
                  ? 'Story Chapters'
                  : experience.mode === 'tutorial'
                    ? 'Step-by-Step Guide'
                    : 'Decision Simulation'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSubView === 'companion'}
                className={`cs-view-tab ${activeSubView === 'companion' ? 'active' : ''}`}
                onClick={() => setActiveSubView('companion')}
              >
                {experience.mode === 'story'
                  ? 'Movie Storyboard'
                  : experience.mode === 'tutorial'
                    ? 'Memory Palace'
                    : 'Mastery Quiz'}
              </button>
            </div>
          )}

          {/* 1. Story Mode / Paired Storyboard */}
          {experience.mode === 'story' && experience.story && activeSubView === 'primary' && (
            <StoryViewer
              story={experience.story}
              topic={experience.title}
              language={experience.language}
              onOpenStudioWithPrompt={onOpenStudioWithPrompt}
            />
          )}
          {experience.mode === 'story' && experience.storyboard && activeSubView === 'companion' && (
            <StoryboardViewer storyboard={experience.storyboard} topic={experience.title} />
          )}

          {/* 2. Legacy Standalone Movie Storyboard */}
          {experience.mode === 'storyboard' && experience.storyboard && (
            <StoryboardViewer storyboard={experience.storyboard} topic={experience.title} />
          )}

          {/* 3. Step-by-Step Tutorial / Paired Memory Palace */}
          {experience.mode === 'tutorial' && experience.tutorial && activeSubView === 'primary' && (
            <TutorialViewer tutorial={experience.tutorial} />
          )}
          {experience.mode === 'tutorial' && experience.memoryPalace && activeSubView === 'companion' && (
            <MemoryPalaceViewer palace={experience.memoryPalace} />
          )}

          {/* 4. Legacy Standalone Memory Palace */}
          {experience.mode === 'memory-palace' && experience.memoryPalace && (
            <MemoryPalaceViewer palace={experience.memoryPalace} />
          )}

          {/* 5. Interactive Simulation / Paired Mastery Quiz */}
          {experience.mode === 'simulation' && experience.simulation && activeSubView === 'primary' && (
            <SimulationViewer simulation={experience.simulation} />
          )}
          {experience.mode === 'simulation' && experience.quiz && activeSubView === 'companion' && (
            <QuizViewer quiz={experience.quiz} topic={experience.title} />
          )}

          {/* 6. Legacy Standalone Quiz */}
          {experience.mode === 'quiz' && experience.quiz && (
            <QuizViewer quiz={experience.quiz} topic={experience.title} />
          )}
        </section>
      </WordExplainPopover>

      {/* Post-Chapter Summary: Quick Notes + 10-Second Visual Shortcut */}
      <div className="viewer-objectives" style={{ marginTop: 'var(--space-5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 'var(--space-2)' }}>
          <h2 className="viewer-section-title" style={{ margin: 0 }}>
            <Sparkles size={16} /> Quick Notes
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              navigator.clipboard.writeText(
                quickNotes.map((n, i) => `${i + 1}. ${n}`).join('\n')
              );
              setCopiedNotes(true);
              window.setTimeout(() => setCopiedNotes(false), 1800);
            }}
          >
            {copiedNotes ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedNotes ? 'Copied' : 'Copy Notes'}</span>
          </button>
        </div>
        <ul className="viewer-objectives-list">
          {quickNotes.map((note, i) => (
            <li key={i} className="viewer-objective-item">
              <CheckCircle2 size={16} className="objective-icon" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </div>

      {experience.visualShortcut && (
        <div style={{ marginTop: 'var(--space-4)' }}>
          <VisualShortcutCard shortcut={experience.visualShortcut} />
        </div>
      )}

      {/* Unified Quick Check & Reflection */}
      <CheckAndReflectSection
        topic={experience.title}
        language={experience.language}
        knowledgeCheck={experience.knowledgeCheck}
        reflectionQuestions={
          experience.mode === 'story' ? experience.story?.reflectionQuestions : undefined
        }
      />

      {/* Bottom Footer Actions */}
      <footer className="viewer-actions">
        {onOpenStudioWithPrompt && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenStudioWithPrompt(experience.title)}
          >
            <Gamepad2 size={16} />
            <span>Practice This Lesson →</span>
          </button>
        )}
        {onSave && (
          <button
            className={`btn ${isSaved ? 'btn-secondary' : 'btn-primary'}`}
            onClick={onSave}
          >
            {isSaved ? <Check size={16} /> : <Bookmark size={16} />}
            <span>{isSaved ? 'Saved to Library' : 'Save to Library'}</span>
          </button>
        )}

        <button className="btn btn-secondary" onClick={handleCopyJson}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? 'Copied JSON' : 'Export JSON'}
        </button>

        <button className="btn btn-primary" onClick={onReset}>
          <RotateCcw size={16} />
          Create Another Experience
        </button>
      </footer>
      </article>

      <ContextSidePanel
        lessonKey={lessonKey}
        language={experience.language}
        activeSectionId={voiceover.currentSegment?.sectionId}
        activeSectionTitle={voiceover.currentSegment?.sectionTitle}
        words={importantWords}
        realWorldExamples={realWorldExamples}
        keyTakeaways={experience.keyTakeaways}
        onBeforeAudioPlay={() => {
          if (voiceover.status === 'playing') voiceover.pause();
        }}
      />
    </div>
  );
}

