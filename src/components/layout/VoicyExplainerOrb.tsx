/**
 * VoxLearn — VoicyExplainerOrb
 *
 * Animated bouncing Voicy mascot in the bottom-right corner.
 * Launches and controls the guided voice-narrated product tour.
 */

import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useVoicyTour } from '../../context/VoicyTourContext';
import { speakWithCallbacks, stopSpeaking } from '../../lib/voiceService';
import './VoicyExplainerOrb.css';

export function VoicyExplainerOrb() {
  const {
    status,
    steps,
    currentStepIndex,
    currentStep,
    isMuted,
    isSpeaking,
    startTabTour,
    startFullTour,
    pauseTour,
    resumeTour,
    nextStep,
    prevStep,
    stopTour,
    toggleMute,
  } = useVoicyTour();

  const [menuOpen, setMenuOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const isActive = status !== 'idle';

  function handleOrbClick() {
    if (isActive) {
      if (status === 'playing') pauseTour();
      else resumeTour();
    } else {
      const nextOpen = !menuOpen;
      setMenuOpen(nextOpen);
      if (nextOpen) {
        speakWithCallbacks(
          "Hello! I'm Voicy, your VoxLearn guide. Choose Tour This Tab or Full App Tour!",
          'en-US'
        );
      } else {
        stopSpeaking();
      }
    }
  }

  const orbState = isActive
    ? isSpeaking
      ? 'speaking'
      : status === 'paused'
        ? 'paused'
        : 'playing'
    : 'idle';

  return (
    <div
      className="voicy-exp-wrapper"
      data-state={orbState}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Hover hint when idle & menu closed */}
      {!isActive && !menuOpen && isHovered && (
        <div className="voicy-exp-hover-tip" role="tooltip">
          <strong>Hi! I&apos;m Voicy</strong> — click for a guided voice tour of VoxLearn.
        </div>
      )}

      {/* Quick launcher menu when idle */}
      {!isActive && menuOpen && (
        <div className="voicy-exp-menu" role="dialog" aria-label="Choose Voicy tour mode">
          <div className="voicy-exp-menu-head">
            <span>Hi! I&apos;m Voicy</span>
            <button
              type="button"
              className="voicy-exp-icon-btn"
              onClick={() => {
                setMenuOpen(false);
                stopSpeaking();
              }}
              aria-label="Close Voicy menu"
            >
              <X size={14} />
            </button>
          </div>
          <p className="voicy-exp-menu-sub">
            I&apos;ll highlight each area and explain how it works.
          </p>
          <div className="voicy-exp-menu-actions">
            <button
              type="button"
              className="voicy-exp-choice primary"
              onClick={() => {
                setMenuOpen(false);
                startTabTour();
              }}
            >
              <Compass size={14} />
              <span>Tour This Tab</span>
            </button>
            <button
              type="button"
              className="voicy-exp-choice"
              onClick={() => {
                setMenuOpen(false);
                startFullTour();
              }}
            >
              <Sparkles size={14} />
              <span>Full App Tour</span>
            </button>
          </div>
        </div>
      )}

      {/* Active tour narration card */}
      {isActive && currentStep && (
        <div className="voicy-exp-card" role="status" aria-live="polite">
          <div className="voicy-exp-card-head">
            <span className="voicy-exp-step-badge">
              {currentStepIndex + 1} / {steps.length}
            </span>
            <span className="voicy-exp-step-title">{currentStep.title}</span>
            <button
              type="button"
              className="voicy-exp-icon-btn"
              onClick={stopTour}
              aria-label="End tour"
              title="End tour"
            >
              <X size={14} />
            </button>
          </div>

          <p className="voicy-exp-narration">{currentStep.narration}</p>

          <div className="voicy-exp-controls">
            <button
              type="button"
              className="voicy-exp-ctrl-btn"
              onClick={prevStep}
              disabled={currentStepIndex === 0}
              aria-label="Previous step"
              title="Previous"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="voicy-exp-ctrl-btn main"
              onClick={status === 'playing' ? pauseTour : resumeTour}
              aria-label={status === 'playing' ? 'Pause tour' : 'Resume tour'}
              title={status === 'playing' ? 'Pause' : 'Resume'}
            >
              {status === 'playing' ? <Pause size={14} /> : <Play size={14} />}
              <span>{status === 'playing' ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              className="voicy-exp-ctrl-btn"
              onClick={nextStep}
              aria-label="Next step"
              title="Next"
            >
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              className="voicy-exp-ctrl-btn"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute Voicy voice' : 'Mute Voicy voice'}
              title={isMuted ? 'Unmute voice' : 'Mute voice'}
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
        </div>
      )}

      {/* Bouncing Voicy Orb */}
      <button
        type="button"
        className="voicy-exp-orb"
        onClick={handleOrbClick}
        aria-label={isActive ? 'Pause or resume Voicy tour' : 'Open Voicy guided tour'}
        title={isActive ? 'Pause / Resume tour' : 'Click for Voicy guided tour'}
      >
        <span className="voicy-exp-face" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 6.5 12 18.5 19 6.5" />
            <circle cx="12" cy="5.5" r="1.4" fill="currentColor" stroke="none" />
          </svg>
        </span>
        {isSpeaking && (
          <span className="voicy-exp-waves" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        )}
      </button>

      <div className="voicy-exp-label" aria-hidden="true">
        {isActive ? 'Voicy Tour' : 'Voicy'}
      </div>
    </div>
  );
}

