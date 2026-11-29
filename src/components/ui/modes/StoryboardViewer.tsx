import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Film,
  Camera,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  LayoutGrid,
  Maximize2,
  ArrowRight,
  RotateCcw,
  Volume2,
  VolumeX,
  CheckCircle2,
  Subtitles,
  Clapperboard,
  ChevronDown,
} from 'lucide-react';
import type { StoryboardData, StoryboardScene } from '../../../types/schemas';
import { SpeechNarrator } from '../SpeechNarrator';
import { SceneCanvas } from './SceneCanvas';
import './StoryboardViewer.css';

interface StoryboardViewerProps {
  storyboard: StoryboardData;
  topic?: string;
}

export function StoryboardViewer({ storyboard, topic = '' }: StoryboardViewerProps) {
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [viewMode, setViewMode] = useState<'viewfinder' | 'grid'>('viewfinder');
  const [voiceoverEnabled, setVoiceoverEnabled] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showScreenplayNotes, setShowScreenplayNotes] = useState(false);
  const [, setIsSpeaking] = useState(false);
  const [reelCompleted, setReelCompleted] = useState(false);

  const scenes = storyboard.scenes;
  const currentScene = scenes[activeSceneIndex] || scenes[0];
  const nextScene = scenes[activeSceneIndex + 1];
  const totalScenes = scenes.length;

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper to cleanly stop pending speech synthesis and advance timers
  const cancelSpeechAndTimers = useCallback(() => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  // When reel completes or user navigates
  const handleNarrationFinished = useCallback(() => {
    if (!isPlayingRef.current) return;
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);

    // 1.2s cinematic pause before advancing or concluding reel
    advanceTimerRef.current = setTimeout(() => {
      if (!isPlayingRef.current) return;
      setActiveSceneIndex((prev) => {
        if (prev >= totalScenes - 1) {
          setIsPlaying(false);
          setReelCompleted(true);
          return prev; // Keep final scene active, do not reset to 0
        }
        return prev + 1;
      });
    }, 1200);
  }, [totalScenes]);

  // Visual-only autoplay timer (when voiceover is disabled, speech unsupported, or narration empty)
  useEffect(() => {
    if (!isPlaying) return;

    const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const isSpeechDriven = hasSpeech && voiceoverEnabled && Boolean(currentScene?.narration?.trim());

    if (isSpeechDriven) return;

    // Visual-only autoplay interval: 5.5 seconds
    const timer = setTimeout(() => {
      setActiveSceneIndex((prev) => {
        if (prev >= totalScenes - 1) {
          setIsPlaying(false);
          setReelCompleted(true);
          return prev; // Keep final scene active
        }
        return prev + 1;
      });
    }, 5500);

    return () => clearTimeout(timer);
  }, [isPlaying, activeSceneIndex, totalScenes, voiceoverEnabled, currentScene]);

  // Safety fallback timer for speech-driven scenes to prevent hanging
  useEffect(() => {
    if (!isPlaying) return;
    const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const isSpeechDriven = hasSpeech && voiceoverEnabled && Boolean(currentScene?.narration?.trim());
    if (!isSpeechDriven) return;

    const wordCount = currentScene?.narration?.split(/\s+/).length || 20;
    const maxWaitMs = Math.max(16000, wordCount * 650 + 10000);

    const safetyTimer = setTimeout(() => {
      if (isPlayingRef.current) {
        handleNarrationFinished();
      }
    }, maxWaitMs);

    return () => clearTimeout(safetyTimer);
  }, [isPlaying, activeSceneIndex, currentScene, voiceoverEnabled, handleNarrationFinished]);

  // Keyboard scene navigation: ArrowLeft (previous) / ArrowRight (next)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        if (activeSceneIndex < totalScenes - 1) {
          e.preventDefault();
          cancelSpeechAndTimers();
          setActiveSceneIndex((prev) => prev + 1);
          setReelCompleted(false);
        }
      } else if (e.key === 'ArrowLeft') {
        if (activeSceneIndex > 0) {
          e.preventDefault();
          cancelSpeechAndTimers();
          setActiveSceneIndex((prev) => prev - 1);
          setReelCompleted(false);
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSceneIndex, totalScenes, cancelSpeechAndTimers]);

  // Clean up timers and speech on unmount
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function handlePrev() {
    if (activeSceneIndex > 0) {
      cancelSpeechAndTimers();
      setActiveSceneIndex((prev) => prev - 1);
      setReelCompleted(false);
    }
  }

  function handleNext() {
    if (activeSceneIndex < totalScenes - 1) {
      cancelSpeechAndTimers();
      setActiveSceneIndex((prev) => prev + 1);
      setReelCompleted(false);
    }
  }

  function handleSelectScene(idx: number) {
    cancelSpeechAndTimers();
    setActiveSceneIndex(idx);
    setReelCompleted(false);
  }

  function handleTogglePlay() {
    if (isPlaying) {
      setIsPlaying(false);
      cancelSpeechAndTimers();
    } else {
      // If reel previously reached the end, restart from Scene 1
      if (reelCompleted || activeSceneIndex >= totalScenes - 1) {
        setActiveSceneIndex(0);
        setReelCompleted(false);
      }
      setIsPlaying(true);
    }
  }

  function handleReplayReel() {
    cancelSpeechAndTimers();
    setActiveSceneIndex(0);
    setReelCompleted(false);
    setIsPlaying(true);
  }

  function handleScrollToAssessment() {
    const target =
      document.querySelector('.viewer-knowledge-check') ||
      document.querySelector('.viewer-takeaways');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }

  // Determine shot type tag from visual description
  function getShotType(desc: string): string {
    const lower = desc.toLowerCase();
    if (lower.includes('close-up') || lower.includes('closeup')) return 'Close-Up Shot';
    if (lower.includes('wide') || lower.includes('panoramic') || lower.includes('landscape')) return 'Wide Angle Shot';
    if (lower.includes('aerial') || lower.includes('drone') || lower.includes('bird')) return 'Aerial Overview';
    if (lower.includes('macro') || lower.includes('micro')) return 'Macro Focus';
    return 'Medium Shot';
  }

  return (
    <div className="storyboard-experience" aria-label="Cinematic Storyboard Experience">
      {/* Top Reel Navigation Bar */}
      <div className="storyboard-reel-header">
        <div className="reel-title-box">
          <Film size={18} className="reel-icon" />
          <span className="reel-label">Cinema Player</span>
        </div>

        {/* View Mode Toggle: Viewfinder vs All Scenes Grid */}
        <div className="storyboard-view-toggles">
          <button
            className={`view-toggle-btn ${viewMode === 'viewfinder' ? 'active' : ''}`}
            onClick={() => {
              cancelSpeechAndTimers();
              setViewMode('viewfinder');
            }}
            title="Cinema stage viewport"
            aria-label="Switch to cinema stage view"
          >
            <Maximize2 size={14} />
            <span>Cinema Stage</span>
          </button>
          <button
            className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => {
              cancelSpeechAndTimers();
              setIsPlaying(false);
              setViewMode('grid');
            }}
            title="Overview of all scenes"
            aria-label="Switch to all scenes grid overview"
          >
            <LayoutGrid size={14} />
            <span>All Scenes ({totalScenes})</span>
          </button>
        </div>

        {/* Scene Navigation Ribbon (when in viewfinder mode) */}
        {viewMode === 'viewfinder' && (
          <div className="scene-ribbon" role="tablist" aria-label="Storyboard scenes ribbon">
            {scenes.map((s: StoryboardScene, idx: number) => {
              const isActive = idx === activeSceneIndex;
              return (
                <button
                  key={idx}
                  role="tab"
                  aria-selected={isActive}
                  className={`scene-pill-btn ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelectScene(idx)}
                  aria-label={`Jump to Scene ${s.sceneNumber}: ${s.title}`}
                >
                  <span className="scene-pill-num">#{s.sceneNumber}</span>
                  <span className="scene-pill-title">{s.title}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="reel-actions">
          {/* Closed Captions Subtitle Toggle */}
          <button
            className={`voice-toggle-btn ${showSubtitles ? 'active' : ''}`}
            onClick={() => setShowSubtitles(!showSubtitles)}
            title={showSubtitles ? 'Subtitles visible. Click to hide.' : 'Subtitles hidden. Click to show.'}
            aria-label="Toggle closed captions"
          >
            <Subtitles size={15} />
            <span className="voice-toggle-text">CC</span>
          </button>

          {/* Voiceover Sync Toggle */}
          <button
            className={`voice-toggle-btn ${voiceoverEnabled ? 'active' : ''}`}
            onClick={() => setVoiceoverEnabled(!voiceoverEnabled)}
            title={voiceoverEnabled ? 'Voiceover narration enabled' : 'Voiceover narration muted'}
            aria-label={voiceoverEnabled ? 'Voiceover narration enabled. Click to mute.' : 'Voiceover narration muted. Click to enable.'}
          >
            {voiceoverEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="voice-toggle-text">Voiceover {voiceoverEnabled ? 'On' : 'Off'}</span>
          </button>

          {/* Reel Play / Pause Button */}
          <button
            className={`btn btn-secondary play-btn ${isPlaying ? 'active' : ''}`}
            onClick={handleTogglePlay}
            title={isPlaying ? 'Pause film playback' : 'Play cinematic film'}
            aria-label={isPlaying ? 'Pause storyboard film playback' : 'Play cinematic storyboard film'}
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{isPlaying ? 'Pause' : 'Play Film'}</span>
          </button>
        </div>
      </div>

      {/* MODE 1: All Scenes Grid View (Contact Sheet) */}
      {viewMode === 'grid' && (
        <div className="storyboard-grid-view" role="list" aria-label="All storyboard scenes">
          {scenes.map((s: StoryboardScene, idx: number) => (
            <div
              key={s.sceneNumber}
              className="grid-scene-card"
              role="listitem"
              tabIndex={0}
              onClick={() => {
                handleSelectScene(idx);
                setViewMode('viewfinder');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectScene(idx);
                  setViewMode('viewfinder');
                }
              }}
              aria-label={`Open Scene ${s.sceneNumber}: ${s.title} in cinema stage`}
            >
              <div className="grid-scene-header">
                <span className="grid-scene-badge">Scene {s.sceneNumber}</span>
                <span className="grid-shot-tag">
                  <Camera size={12} /> {getShotType(s.visualDescription)}
                </span>
              </div>

              <h4 className="grid-scene-title">{s.title}</h4>

              <div className="grid-visual-box">
                <span className="grid-box-label">Visual Shot:</span>
                <p className="grid-box-text">{s.visualDescription}</p>
              </div>

              <div className="grid-narration-box">
                <span className="grid-box-label">Narration:</span>
                <p className="grid-box-text">{s.narration}</p>
              </div>

              {s.dialogue && (
                <blockquote className="grid-dialogue-quote">
                  "{s.dialogue}"
                </blockquote>
              )}

              <div className="grid-card-footer">
                <span className="grid-concept-tag">
                  <Sparkles size={12} /> {s.learningConcept}
                </span>
                <span className="open-viewfinder-pill">
                  Open Stage <ArrowRight size={13} />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODE 2: 16:9 Cinema Stage Viewport */}
      {viewMode === 'viewfinder' && currentScene && (
        <div className="viewfinder-card" key={currentScene.sceneNumber}>
          {/* Header Row above Stage */}
          <div className="cinema-stage-header">
            <div className="stage-scene-info">
              <span className="stage-index-badge">
                Scene {currentScene.sceneNumber} of {totalScenes}
              </span>
              <h3 className="stage-scene-title">{currentScene.title}</h3>
              {currentScene.learningConcept && (
                <span className="stage-concept-pill">
                  <Sparkles size={12} />
                  {currentScene.learningConcept}
                </span>
              )}
            </div>

            <div className="stage-quick-actions">
              <SpeechNarrator
                text={currentScene.narration}
                label="Play Audio"
                autoPlay={isPlaying && voiceoverEnabled}
                onStart={() => {
                  setIsSpeaking(true);
                  if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
                }}
                onEnd={() => {
                  setIsSpeaking(false);
                  handleNarrationFinished();
                }}
                onError={() => {
                  setIsSpeaking(false);
                  handleNarrationFinished();
                }}
              />
            </div>
          </div>

          {/* Living 16:9 Visual Scene Canvas */}
          <div className="cinema-stage-viewport">
            <SceneCanvas
              scene={currentScene}
              topic={topic}
              isPlaying={isPlaying}
              showSubtitles={showSubtitles}
            />
          </div>

          {/* Reel Completed Banner (Shown when final scene playback concludes) */}
          {reelCompleted && (
            <div className="reel-completed-card" role="region" aria-label="Storyboard Reel Completed">
              <div className="reel-completed-icon-box">
                <CheckCircle2 size={24} className="completed-check-icon" />
              </div>
              <div className="reel-completed-info">
                <div className="reel-completed-badge">Reel Completed</div>
                <h4 className="reel-completed-title">Educational Film Concluded</h4>
                <p className="reel-completed-desc">
                  All {totalScenes} scenes in this learning film have finished playing. Replay the film anytime or test your mastery below.
                </p>
              </div>
              <div className="reel-completed-actions">
                <button
                  className="btn btn-secondary replay-btn"
                  onClick={handleReplayReel}
                  aria-label="Replay film from Scene 1"
                >
                  <RotateCcw size={15} />
                  <span>Replay Film</span>
                </button>
                <button
                  className="btn btn-primary goto-quiz-btn"
                  onClick={handleScrollToAssessment}
                  aria-label="Proceed to knowledge check or takeaways"
                >
                  <span>Proceed to Quiz</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}

          {/* Up Next Banner (If more scenes follow and reel hasn't concluded) */}
          {!reelCompleted && nextScene && (
            <div
              className="up-next-scene-banner"
              onClick={handleNext}
              tabIndex={0}
              role="button"
              aria-label={`Advance to next scene: Scene ${nextScene.sceneNumber}: ${nextScene.title}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleNext();
                }
              }}
            >
              <div className="up-next-info">
                <span className="up-next-kicker">Up Next in Film:</span>
                <span className="up-next-title">
                  Scene {nextScene.sceneNumber}: {nextScene.title}
                </span>
              </div>
              <button className="btn btn-primary btn-sm up-next-btn" tabIndex={-1} aria-hidden="true">
                <span>Next Scene</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}

          {/* Film Nav Controls Footer */}
          <div className="viewfinder-nav-footer">
            <button
              className="btn btn-secondary nav-btn"
              onClick={handlePrev}
              disabled={activeSceneIndex === 0}
              aria-label="Navigate to previous scene"
            >
              <ChevronLeft size={16} />
              <span>Previous Scene</span>
            </button>

            <div className="scene-indicator">
              Scene {activeSceneIndex + 1} of {totalScenes}
            </div>

            <button
              className="btn btn-primary nav-btn"
              onClick={handleNext}
              disabled={activeSceneIndex === totalScenes - 1}
              aria-label="Navigate to next scene"
            >
              <span>Next Scene</span>
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Screenplay & Director's Notes Collapsible Drawer */}
          <div className="screenplay-drawer-card">
            <button
              className="screenplay-drawer-header"
              onClick={() => setShowScreenplayNotes(!showScreenplayNotes)}
              aria-expanded={showScreenplayNotes}
              aria-label="Toggle Director's screenplay and camera notes"
            >
              <div className="drawer-title-left">
                <Clapperboard size={16} className="drawer-icon" />
                <span className="drawer-title">Director's Screenplay & Scene Notes</span>
                <span className="drawer-shot-tag">
                  <Camera size={12} /> {getShotType(currentScene.visualDescription)}
                </span>
              </div>
              <div className="drawer-toggle-indicator">
                <span>{showScreenplayNotes ? 'Hide Notes' : 'View Script & Dialogue'}</span>
                <ChevronDown
                  size={15}
                  className={`chevron-indicator ${showScreenplayNotes ? 'open' : ''}`}
                />
              </div>
            </button>

            {showScreenplayNotes && (
              <div className="screenplay-drawer-body">
                {/* Visual Shot Description */}
                <div className="screenplay-field">
                  <span className="field-label">Visual Shot & Camera Framing:</span>
                  <p className="field-text">{currentScene.visualDescription}</p>
                </div>

                {currentScene.dialogue && (
                  <div className="screenplay-field">
                    <span className="field-label">Dialogue:</span>
                    <blockquote className="dialogue-quote">"{currentScene.dialogue}"</blockquote>
                  </div>
                )}

                {currentScene.transition && (
                  <div className="screenplay-field transition-field">
                    <span className="field-label">Transition:</span>
                    <span className="transition-badge">{currentScene.transition}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
