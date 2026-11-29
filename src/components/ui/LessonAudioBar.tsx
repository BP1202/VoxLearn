import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LessonSection, SpeakableSegment } from '../../lib/lessonContentAdapter';
import type { VoiceoverStatus } from '../../hooks/useLessonVoiceover';
import './LessonAudioBar.css';

interface LessonAudioBarProps {
  supported: boolean;
  status: VoiceoverStatus;
  currentIndex: number;
  totalSegments: number;
  currentSegment: SpeakableSegment | null;
  sections: LessonSection[];
  rate: number;
  isMuted: boolean;
  onPlay: () => void;
  onPause: () => void;
  onReplay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onJumpToSection: (sectionId: string) => void;
  onChangeRate: (rate: number) => void;
  onToggleMute: () => void;
}

const SPEED_OPTIONS = [0.85, 1.0, 1.15, 1.3];

export function LessonAudioBar({
  supported,
  status,
  currentIndex,
  totalSegments,
  currentSegment,
  sections,
  rate,
  isMuted,
  onPlay,
  onPause,
  onReplay,
  onPrev,
  onNext,
  onJumpToSection,
  onChangeRate,
  onToggleMute,
}: LessonAudioBarProps) {
  if (!supported || totalSegments === 0) return null;

  const isPlaying = status === 'playing';
  const showStartCta = status === 'idle' || status === 'blocked';

  function cycleSpeed() {
    const idx = SPEED_OPTIONS.indexOf(rate);
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onChangeRate(nextRate);
  }

  return (
    <div className="lesson-audio-bar" role="region" aria-label="Lesson Voiceover Controls">
      <div className="lesson-audio-controls">
        {isPlaying ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onPause}
            aria-label="Pause voiceover"
          >
            <Pause size={14} />
            <span>Pause</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onPlay}
            aria-label={showStartCta ? 'Start listening to lesson' : 'Resume voiceover'}
          >
            <Play size={14} />
            <span>
              {status === 'blocked'
                ? 'Start Listening'
                : status === 'ended'
                  ? 'Listen Again'
                  : status === 'paused'
                    ? 'Resume'
                    : 'Start Listening'}
            </span>
          </button>
        )}

        <div className="lesson-audio-step-btns">
          <button
            type="button"
            className="lesson-audio-icon-btn"
            onClick={onPrev}
            disabled={currentIndex <= 0}
            aria-label="Previous sentence"
            title="Previous sentence"
          >
            <SkipBack size={14} />
          </button>
          <button
            type="button"
            className="lesson-audio-icon-btn"
            onClick={onNext}
            disabled={currentIndex >= totalSegments - 1}
            aria-label="Next sentence"
            title="Next sentence"
          >
            <SkipForward size={14} />
          </button>
          <button
            type="button"
            className="lesson-audio-icon-btn"
            onClick={onReplay}
            aria-label="Replay lesson from beginning"
            title="Replay from start"
          >
            <RotateCcw size={14} />
          </button>
        </div>

        {sections.length > 1 && (
          <select
            className="lesson-audio-select"
            value={currentSegment?.sectionId || sections[0].sectionId}
            onChange={(e) => onJumpToSection(e.target.value)}
            aria-label="Jump to chapter or section"
          >
            {sections.map((sec) => (
              <option key={sec.sectionId} value={sec.sectionId}>
                {sec.sectionTitle}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          className="lesson-audio-speed-btn"
          onClick={cycleSpeed}
          aria-label={`Playback speed ${rate}x`}
          title="Change playback speed"
        >
          {rate}x
        </button>

        <button
          type="button"
          className={`lesson-audio-icon-btn ${isMuted ? 'muted' : ''}`}
          onClick={onToggleMute}
          aria-label={isMuted ? 'Unmute voiceover' : 'Mute voiceover'}
          title={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>

        <span className="lesson-audio-counter">
          {currentIndex + 1} / {totalSegments}
        </span>
      </div>

      {currentSegment && (
        <div
          className={`lesson-audio-caption ${isPlaying ? 'active' : ''}`}
          aria-live="polite"
        >
          <span className="lesson-audio-section-tag">
            {currentSegment.sectionTitle}
          </span>
          <span className="lesson-audio-sentence">
            {currentSegment.displayText}
          </span>
        </div>
      )}
    </div>
  );
}

