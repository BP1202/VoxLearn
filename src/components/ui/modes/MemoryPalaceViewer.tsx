import { useState } from 'react';
import {
  Compass,
  HelpCircle,
  Eye,
  EyeOff,
  Navigation,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { MemoryPalaceData, PalaceLocation } from '../../../types/schemas';
import './MemoryPalaceViewer.css';

interface MemoryPalaceViewerProps {
  palace: MemoryPalaceData;
}

export function MemoryPalaceViewer({ palace }: MemoryPalaceViewerProps) {
  const [activeLocationIndex, setActiveLocationIndex] = useState(0);
  const [revealedAnchors, setRevealedAnchors] = useState<Record<number, boolean>>({});
  const [walkthroughMode, setWalkthroughMode] = useState(false);
  const [justEncoded, setJustEncoded] = useState(false);

  const locations = palace.locations;
  const currentLocation = locations[activeLocationIndex] || locations[0];
  const totalLocations = locations.length;

  function toggleReveal(idx: number) {
    const wasHidden = !revealedAnchors[idx];
    setRevealedAnchors((prev) => ({ ...prev, [idx]: !prev[idx] }));
    if (wasHidden) {
      setJustEncoded(true);
      setTimeout(() => setJustEncoded(false), 2000);
    }
  }

  function revealAll() {
    const all: Record<number, boolean> = {};
    locations.forEach((_, i) => (all[i] = true));
    setRevealedAnchors(all);
  }

  function hideAll() {
    setRevealedAnchors({});
  }

  function goNext() {
    if (activeLocationIndex < totalLocations - 1) {
      setActiveLocationIndex(activeLocationIndex + 1);
      setJustEncoded(false);
    }
  }

  function goPrev() {
    if (activeLocationIndex > 0) {
      setActiveLocationIndex(activeLocationIndex - 1);
      setJustEncoded(false);
    }
  }

  const revealedCount = Object.values(revealedAnchors).filter(Boolean).length;
  const isCurrentRevealed = !!revealedAnchors[activeLocationIndex];

  return (
    <div className="palace-experience" aria-label="Interactive Memory Palace Experience">

      {/* 1. Immersive Architectural Banner */}
      <div className={`palace-arch-banner ${walkthroughMode ? 'torchlit' : ''}`}>
        {/* CSS-drawn building silhouette */}
        <div className="palace-silhouette" aria-hidden="true">
          <div className="sil-tower sil-tower-left" />
          <div className="sil-tower sil-tower-right" />
          <div className="sil-main-body" />
          <div className="sil-arch-door" />
          <div className="sil-window sil-window-left" />
          <div className="sil-window sil-window-right" />
          <div className="sil-battlement sil-batt-1" />
          <div className="sil-battlement sil-batt-2" />
          <div className="sil-battlement sil-batt-3" />
        </div>

        <div className="banner-content">
          <span className="banner-kicker">Memory Palace — Spatial Architecture</span>
          <h2 className="banner-palace-name">{palace.environmentDescription}</h2>
          <div className="banner-meta">
            <Compass size={16} className="banner-compass" />
            <span>{totalLocations} Room{totalLocations !== 1 ? 's' : ''} to Explore</span>
          </div>
          <button
            className={`btn banner-journey-btn ${walkthroughMode ? 'active' : ''}`}
            onClick={() => {
              setWalkthroughMode(!walkthroughMode);
              if (!walkthroughMode) hideAll();
              else revealAll();
            }}
          >
            <Navigation size={15} />
            <span>{walkthroughMode ? 'Exit Mental Journey' : 'Begin Mental Journey'}</span>
          </button>
        </div>
      </div>

      {/* 2. Perspective Corridor Route */}
      <div className="corridor-section">
        <div className="corridor-header-row">
          <span className="corridor-label">Palace Corridor</span>
          {walkthroughMode && (
            <span className="corridor-progress-badge">
              🔥 Room {activeLocationIndex + 1} of {totalLocations} explored
            </span>
          )}
        </div>

        <div className="corridor-perspective-wrap">
          <div className="corridor-floor">
            {/* "You are here" indicator in walkthrough mode */}
            {walkthroughMode && (
              <div
                className="you-are-here-marker"
                style={{
                  left: `calc(${((activeLocationIndex + 0.5) / totalLocations) * 100}% - 12px)`,
                }}
                aria-label="Current position"
              >
                <span>▼</span>
              </div>
            )}

            {locations.map((loc: PalaceLocation, idx: number) => {
              const isSelected = idx === activeLocationIndex;
              const isCompleted = walkthroughMode && !!revealedAnchors[idx];
              return (
                <button
                  key={idx}
                  className={`corridor-door ${isSelected ? 'door-active' : ''} ${isCompleted ? 'door-completed' : ''}`}
                  onClick={() => {
                    setActiveLocationIndex(idx);
                    setJustEncoded(false);
                  }}
                  aria-label={`Go to ${loc.locationName}`}
                  title={loc.locationName}
                >
                  <div className="door-arch" />
                  <div className="door-panel">
                    {isCompleted && <span className="door-check-seal">✓</span>}
                    {isSelected && !isCompleted && <span className="door-open-glow" />}
                  </div>
                  <span className="door-label">{loc.locationName}</span>
                  <span className="door-number">#{idx + 1}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Immersive Room View */}
      {currentLocation && (
        <div className="room-viewport" key={activeLocationIndex}>
          {/* Hanging room sign */}
          <div className="room-sign-wrap">
            <div className="room-sign">
              <span className="room-sign-text">{currentLocation.locationName}</span>
            </div>
            <div className="room-sign-chain" aria-hidden="true" />
          </div>

          {/* Number plate */}
          <div className="room-number-plate">
            <span>Stop #{activeLocationIndex + 1}</span>
          </div>

          {/* Object spotlight area */}
          <div className="room-spotlight-area">
            <div className="room-spotlight-circle">
              {walkthroughMode && !revealedAnchors[activeLocationIndex] ? (
                <div className="spotlight-hidden-prompt">
                  <span className="spotlight-question">What's here?</span>
                  <button
                    className="btn spotlight-reveal-btn"
                    onClick={() => toggleReveal(activeLocationIndex)}
                  >
                    <Eye size={14} /> Reveal Concept
                  </button>
                </div>
              ) : (
                <div className="spotlight-concept-reveal">
                  <span className="spotlight-concept-label">Concept:</span>
                  <h3 className="spotlight-concept-name">{currentLocation.concept}</h3>
                </div>
              )}
            </div>
          </div>

          {/* Walkthrough controls */}
          {walkthroughMode && (
            <div className="room-walkthrough-controls">
              <button
                className="btn torch-nav-btn"
                onClick={goPrev}
                disabled={activeLocationIndex === 0}
                aria-label="Previous room"
              >
                <ChevronLeft size={18} />
                <span>Prev Room</span>
              </button>

              <button
                className="btn btn-secondary reveal-btn"
                onClick={() => toggleReveal(activeLocationIndex)}
              >
                {isCurrentRevealed ? (
                  <><EyeOff size={14} /><span>Hide Answer</span></>
                ) : (
                  <><Eye size={14} /><span>Test Recall / Reveal</span></>
                )}
              </button>

              <button
                className="btn torch-nav-btn"
                onClick={goNext}
                disabled={activeLocationIndex === totalLocations - 1}
                aria-label="Next room"
              >
                <span>Next Room</span>
                <ChevronRight size={18} />
              </button>
            </div>
          )}

          {/* Memory Encoded flash */}
          {justEncoded && (
            <div className="memory-encoded-flash" role="status" aria-live="polite">
              Memory Encoded! ✓
            </div>
          )}

          {/* Flame progress bar in walkthrough */}
          {walkthroughMode && (
            <div className="walkthrough-flame-progress">
              <div className="flame-label">
                🔥 {revealedCount} / {totalLocations} memories encoded
              </div>
              <div className="flame-track">
                <div
                  className="flame-fill"
                  style={{ width: `${(revealedCount / totalLocations) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Vivid Sensory Association Card */}
      {currentLocation && (
        <div className="vivid-sensory-card" key={`sensory-${activeLocationIndex}`}>
          <span className="vivid-sparkle-1" aria-hidden="true">✦</span>
          <span className="vivid-sparkle-2" aria-hidden="true">✦</span>
          <span className="vivid-sparkle-3" aria-hidden="true">✦</span>

          <div className="vivid-inner">
            <span className="vivid-kicker">Bizarre Sensory Mnemonic</span>
            <p className="vivid-text">{currentLocation.memoryAssociation}</p>

            {currentLocation.recallCue && (
              <div className="vivid-recall-badge">
                <span className="vivid-trigger-label">Trigger Word:</span>
                <span className="vivid-trigger-word">{currentLocation.recallCue}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Mental Walkthrough Guide */}
      {palace.recallInstructions && (
        <div className="palace-walkthrough-card">
          <div className="walkthrough-header">
            <Navigation size={18} className="walkthrough-icon" />
            <h4 className="walkthrough-title">Mental Walkthrough Path</h4>
          </div>
          <p className="walkthrough-instructions">{palace.recallInstructions}</p>
        </div>
      )}

      {/* 6. Review Questions */}
      {palace.reviewQuestions && palace.reviewQuestions.length > 0 && (
        <div className="palace-review-card">
          <div className="review-header">
            <HelpCircle size={18} className="review-icon" />
            <h4 className="review-title">Spatial Memory Knowledge Checks</h4>
          </div>
          <ul className="review-list">
            {palace.reviewQuestions.map((q: string, i: number) => (
              <li key={i} className="review-item">
                <span className="review-badge">Spot Check {i + 1}</span>
                <span className="review-text">{q}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
