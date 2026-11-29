import { useState } from 'react';
import {
  GitBranch,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  RotateCcw,
  Trophy,
  Brain,
  Zap,
} from 'lucide-react';
import type { SimulationData, SimulationStage, SimulationChoice } from '../../../types/schemas';
import './SimulationViewer.css';

interface SimulationViewerProps {
  simulation: SimulationData;
}

const CHOICE_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function SimulationViewer({ simulation }: SimulationViewerProps) {
  // Map stageNumber -> selected choice id
  const [selectedChoices, setSelectedChoices] = useState<Record<number, string>>({});
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [showDebriefMode, setShowDebriefMode] = useState(false);

  const stages = simulation.stages;
  const currentStage = stages[activeStageIndex] || stages[0];
  const totalStages = stages.length;

  const chosenId = currentStage ? selectedChoices[currentStage.stageNumber] : undefined;
  const chosenChoice = currentStage?.choices.find((c: SimulationChoice) => c.id === chosenId);

  const allAnswered = stages.every((st: SimulationStage) => selectedChoices[st.stageNumber] !== undefined);
  const optimalCount = stages.filter((st: SimulationStage) => {
    const choiceId = selectedChoices[st.stageNumber];
    if (!choiceId) return false;
    const choice = st.choices.find((c: SimulationChoice) => c.id === choiceId);
    return choice?.isOptimal;
  }).length;

  function handleSelect(choiceId: string) {
    if (currentStage && !chosenId) {
      setSelectedChoices((prev) => ({
        ...prev,
        [currentStage.stageNumber]: choiceId,
      }));
    }
  }

  function handleResetSimulation() {
    setSelectedChoices({});
    setActiveStageIndex(0);
    setShowDebriefMode(false);
  }

  const scorePercent = totalStages > 0 ? Math.round((optimalCount / totalStages) * 100) : 0;

  // Mission Complete Screen
  if (allAnswered && !showDebriefMode && activeStageIndex === totalStages - 1 && chosenId) {
    return (
      <div className="simulation-experience" aria-label="Interactive Simulation Lab">
        <div className="mission-complete-screen">
          <div className="mission-complete-confetti" aria-hidden="true">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className={`confetti-piece confetti-${i % 6}`} />
            ))}
          </div>

          <div className="mission-medal" aria-hidden="true">
            <div className="medal-outer">
              <div className="medal-mid">
                <div className="medal-inner">
                  <Trophy size={28} />
                </div>
              </div>
            </div>
            <div className="medal-ribbon-left" />
            <div className="medal-ribbon-right" />
          </div>

          <div className="mission-complete-label">MISSION ACCOMPLISHED</div>
          <h2 className="mission-complete-title">Simulation Complete</h2>
          <p className="mission-complete-subtitle">
            You navigated all {totalStages} decision point{totalStages !== 1 ? 's' : ''}
          </p>

          <div className="mission-score-panel">
            <div className="score-ring-wrap">
              <svg className="score-ring" viewBox="0 0 80 80" width="80" height="80">
                <circle cx="40" cy="40" r="34" className="score-ring-track" />
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  className="score-ring-fill"
                  strokeDasharray={`${2 * Math.PI * 34}`}
                  strokeDashoffset={`${2 * Math.PI * 34 * (1 - scorePercent / 100)}`}
                />
              </svg>
              <span className="score-ring-pct">{scorePercent}%</span>
            </div>
            <div className="score-breakdown">
              <div className="score-row optimal-row">
                <CheckCircle2 size={16} />
                <span>{optimalCount} Optimal Decision{optimalCount !== 1 ? 's' : ''}</span>
              </div>
              <div className="score-row alt-row">
                <AlertTriangle size={16} />
                <span>{totalStages - optimalCount} Alternative Choice{(totalStages - optimalCount) !== 1 ? 's' : ''}</span>
              </div>
            </div>
          </div>

          <div className="mission-complete-actions">
            <button
              className="btn-mission-debrief"
              onClick={() => { setShowDebriefMode(true); setActiveStageIndex(0); }}
            >
              <Brain size={16} />
              <span>Debrief — Review Choices</span>
            </button>
            <button className="btn-mission-restart" onClick={handleResetSimulation}>
              <RotateCcw size={16} />
              <span>Restart Mission</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="simulation-experience" aria-label="Interactive Simulation Lab">

      {/* 1. Mission Briefing Panel */}
      <div className="mission-briefing-panel">
        <div className="briefing-stripe-bg" aria-hidden="true" />

        <div className="briefing-emblem" aria-hidden="true">
          <div className="emblem-outer-ring">
            <div className="emblem-mid-ring">
              <div className="emblem-core">
                <GitBranch size={26} />
              </div>
            </div>
          </div>
        </div>

        <div className="briefing-center">
          <span className="briefing-kicker">SCENARIO BRIEFING</span>
          <p className="briefing-scenario-text">{simulation.scenarioBackground}</p>
        </div>

        <div className="briefing-right-col">
          <div className="mission-timer-box">
            <span className="timer-label">DECISION</span>
            <span className="timer-value">
              {String(activeStageIndex + 1).padStart(2, '0')}&nbsp;/&nbsp;{String(totalStages).padStart(2, '0')}
            </span>
          </div>
          <button className="btn-reset-mission" onClick={handleResetSimulation}>
            <RotateCcw size={13} />
            <span>Restart</span>
          </button>
        </div>

        <div className="mission-status-strip">
          <Zap size={13} className="status-zap" />
          <span className="status-strip-text">
            MISSION STATUS — {showDebriefMode ? 'DEBRIEF MODE — Reviewing all decision points' : allAnswered ? 'ALL DECISIONS MADE' : `Active scenario in progress · Decision Point ${activeStageIndex + 1} of ${totalStages}`}
          </span>
        </div>
      </div>

      {/* 2. Mission Timeline */}
      <div className="mission-timeline-wrap">
        <div className="timeline-track" aria-hidden="true" />
        <div className="mission-timeline">
          {stages.map((st: SimulationStage, idx: number) => {
            const isActive = idx === activeStageIndex;
            const isAnswered = selectedChoices[st.stageNumber] !== undefined;
            const answeredChoice = isAnswered
              ? st.choices.find((c: SimulationChoice) => c.id === selectedChoices[st.stageNumber])
              : null;
            const isOptimalAnswered = answeredChoice?.isOptimal === true;

            let nodeClass = 'timeline-node';
            if (isActive) nodeClass += ' node-active';
            else if (isAnswered && isOptimalAnswered) nodeClass += ' node-optimal';
            else if (isAnswered) nodeClass += ' node-alt';

            return (
              <button
                key={st.stageNumber}
                className="timeline-waypoint"
                onClick={() => setActiveStageIndex(idx)}
                aria-label={`Decision Point ${st.stageNumber}`}
                aria-pressed={isActive}
              >
                <div className={nodeClass}>
                  {isAnswered && isOptimalAnswered ? (
                    <CheckCircle2 size={14} />
                  ) : isAnswered ? (
                    <span className="node-approx">≈</span>
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                  {isActive && <div className="node-pulse-ring" aria-hidden="true" />}
                </div>
                <span className="waypoint-label">D-{st.stageNumber}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Active Decision Stage */}
      {currentStage && (
        <div className="sim-command-center" key={currentStage.stageNumber}>

          {/* Situation Briefing Panel */}
          <div className="situation-briefing-panel">
            <div className="scan-line-overlay" aria-hidden="true" />
            <div className="situation-header">
              <span className="situation-kicker">SITUATION BRIEFING</span>
              <span className="situation-stage-id">DP-{String(currentStage.stageNumber).padStart(2, '0')}</span>
            </div>
            <p className="situation-context-text">{currentStage.context}</p>
          </div>

          {/* Decision Prompt */}
          <div className="decision-prompt-area">
            <h4 className="decision-prompt-heading">{currentStage.prompt}</h4>
            <div className="tension-bar-wrap" aria-hidden="true">
              <div className="tension-bar-fill" />
            </div>
          </div>

          {/* Choice Command Tiles */}
          <div className="command-tiles-grid">
            {currentStage.choices.map((ch: SimulationChoice, idx: number) => {
              const letter = CHOICE_LETTERS[idx] || ch.id;
              const isChosen = chosenId === ch.id;
              const isOther = !!chosenId && chosenId !== ch.id;
              const revealOptimal = !!chosenId && ch.isOptimal;
              const revealChosen = !!chosenId && isChosen;

              let tileClass = 'command-tile';
              if (isChosen && ch.isOptimal) tileClass += ' tile-chosen-optimal';
              else if (isChosen) tileClass += ' tile-chosen-alt';
              else if (isOther) tileClass += ' tile-unchosen';
              if (revealOptimal && !isChosen) tileClass += ' tile-reveal-optimal';

              return (
                <button
                  key={ch.id}
                  className={tileClass}
                  onClick={() => handleSelect(ch.id)}
                  disabled={!!chosenId}
                  aria-pressed={isChosen}
                >
                  <div className="tile-hex-badge">
                    <span>{letter}</span>
                  </div>
                  <div className="tile-body">
                    <span className="tile-choice-text">{ch.text}</span>
                    {revealChosen && ch.isOptimal && (
                      <span className="tile-reveal-badge badge-optimal">
                        <CheckCircle2 size={11} /> OPTIMAL
                      </span>
                    )}
                    {revealChosen && !ch.isOptimal && (
                      <span className="tile-reveal-badge badge-consequence">
                        <AlertTriangle size={11} /> CONSEQUENCE
                      </span>
                    )}
                  </div>
                  <span className="tile-key-hint" aria-hidden="true">{letter}</span>
                </button>
              );
            })}
          </div>

          {/* Consequence Reveal Panel */}
          {chosenChoice && (
            <div className={`consequence-reveal-panel ${chosenChoice.isOptimal ? 'reveal-optimal' : 'reveal-alt'}`}>
              <div className="consequence-activated-banner">
                {chosenChoice.isOptimal ? (
                  <>
                    <CheckCircle2 size={16} />
                    <span>OPTIMAL STRATEGY ACTIVATED</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={16} />
                    <span>CONSEQUENCE ACTIVATED</span>
                  </>
                )}
              </div>

              <div className="consequence-reveal-body">
                <div className="consequence-block">
                  <span className="consequence-block-label">OBSERVED CONSEQUENCE</span>
                  <p className="consequence-block-text">{chosenChoice.consequence}</p>
                </div>

                <div className="consequence-block">
                  <span className="consequence-block-label">UNDERLYING MECHANISM</span>
                  <div className="mechanism-callout">
                    <Brain size={15} className="mechanism-icon" />
                    <p className="consequence-block-text">{chosenChoice.explanation}</p>
                  </div>
                </div>

                {currentStage.learningOutcome && (
                  <div className="intel-acquired-box">
                    <div className="intel-acquired-label">
                      <Lightbulb size={15} />
                      <span>INTEL ACQUIRED</span>
                    </div>
                    <p className="intel-acquired-text">{currentStage.learningOutcome}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Stage Nav Footer */}
          <div className="sim-nav-footer">
            <button
              className="btn btn-secondary nav-btn"
              onClick={() => setActiveStageIndex((p) => Math.max(0, p - 1))}
              disabled={activeStageIndex === 0}
            >
              Previous Decision
            </button>

            {activeStageIndex < totalStages - 1 ? (
              <button
                className="btn-proceed-mission"
                onClick={() => setActiveStageIndex((p) => p + 1)}
                disabled={!chosenId}
              >
                <span>Proceed to Next Mission</span>
                <ArrowRight size={15} />
              </button>
            ) : allAnswered ? (
              <div className="simulation-complete-badge">
                <CheckCircle2 size={15} /> All Decisions Made
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
