import { useState, useMemo, useRef, useEffect } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Heart,
  HeartHandshake,
  HelpCircle,
  KeyRound,
  Mic,
  MicOff,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { safeEvaluateFormula } from '../../lib/playforgeFormula';
import {
  resolveSpeechLang,
  speakTextWithLanguage,
  startVoiceRecognition,
} from '../../lib/voiceService';
import type { PlayForgeGameSpec } from '../../types/playforgeSpec';
import {
  LearnTogetherRescue,
  type RescueConceptItem,
} from './LearnTogetherRescue';
import { ChallengeMiniPreview } from './ChallengeMiniPreview';
import {
  RecallRushEngine,
  WordForgeEngine,
  RealityLabEngine,
  TeachDefeatEngine,
  type ArenaOutcome,
} from './ArenaEngines';
import './PlayForgePlayer.css';

interface PlayForgePlayerProps {
  spec: PlayForgeGameSpec;
  onComplete?: (score: number, hintsUsed?: number) => void;
  onBack?: () => void;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}

const MODE_DISPLAY_LABELS: Record<PlayForgeGameSpec['mode'], string> = {
  recall_rush: 'Recall Rush',
  word_forge: 'Word Forge',
  reality_lab: 'Reality Lab',
  teach_defeat: 'Teach & Defeat',
  adventure: 'Find the Mistake',
  sequencer: 'Put It Together',
  sandbox: 'Beat the Challenge',
  boss_duel: 'Face the Expert',
};

const MISSION_MAP_STAGES = ['Discover', 'Solve', 'Survive', 'Master'] as const;
type MissionStage = 0 | 1 | 2 | 3;

function stripStepPrefix(title: string): string {
  return title.replace(/^Step\s*\d+\s*[:.\-–]\s*/i, '').trim();
}

function shuffleDeterministic<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function PlayForgePlayer({
  spec,
  onComplete,
  onBack,
  onGoToLearn,
}: PlayForgePlayerProps) {
  const [missionStage, setMissionStage] = useState<MissionStage>(0);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [arenaOutcome, setArenaOutcome] = useState<ArenaOutcome | null>(null);
  const [arenaRunKey, setArenaRunKey] = useState(0);
  const [showModePreview, setShowModePreview] = useState(false);

  function handleAnswerSignal(correct: boolean, bonusXp = 25) {
    if (correct) {
      setStreak((s) => {
        const nextStreak = s + 1;
        setXp((prev) => prev + bonusXp + (nextStreak > 1 ? (nextStreak - 1) * 10 : 0));
        return nextStreak;
      });
    } else {
      setStreak(0);
    }
  }

  function handleEngineComplete(score: number, hintsUsed = 0) {
    setMissionStage(3);
    setXp((prev) => prev + Math.max(20, Math.round(score * 0.5)));
    onComplete?.(score, hintsUsed);
  }

  function handleArenaFinish(outcome: ArenaOutcome) {
    setArenaOutcome(outcome);
    handleEngineComplete(outcome.score, outcome.hintsUsed);
  }

  function handleResetTelemetry() {
    setMissionStage(0);
    setStreak(0);
    setArenaOutcome(null);
    setArenaRunKey((k) => k + 1);
  }

  return (
    <div className="pf-player-shell">
      <div className="pf-player-header">
        <div className="pf-player-header-main">
          <div className="pf-header-badges">
            <span className="pf-mode-pill">{MODE_DISPLAY_LABELS[spec.mode]}</span>
            <span className="pf-xp-pill" title="Earned from accurate reasoning and streaks">
              <Zap size={12} /> {xp} XP
            </span>
            {streak >= 2 && (
              <span className="pf-streak-pill">
                <Flame size={12} /> {streak}x Streak
              </span>
            )}
          </div>
          <h2 className="pf-player-title">{spec.title}</h2>
          <p className="pf-player-desc">{spec.description}</p>
          {spec.whyItMatters && (
            <div className="pf-why-banner">
              <Target size={14} />
              <span>
                <strong>Why this matters:</strong> {spec.whyItMatters}
              </span>
            </div>
          )}
        </div>
        {onBack && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            Back to Arena
          </button>
        )}
      </div>

      {/* Collapsible Sample Preview Dropdown inside the Game */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowModePreview((v) => !v)}
            aria-expanded={showModePreview}
          >
            <HelpCircle size={13} />
            <span>Preview: How {MODE_DISPLAY_LABELS[spec.mode]} Works</span>
            {showModePreview ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
        {showModePreview && <ChallengeMiniPreview mode={spec.mode} />}
      </div>

      {/* Mission Map: Discover -> Solve -> Survive -> Master */}
      <div className="pf-mission-map" aria-label="Mission Progression">
        {MISSION_MAP_STAGES.map((stageLabel, idx) => {
          const isDone = idx < missionStage;
          const isCurrent = idx === missionStage;
          return (
            <div
              key={stageLabel}
              className={`pf-map-step ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}`}
            >
              <span className="pf-map-dot">{isDone ? '✓' : idx + 1}</span>
              <span className="pf-map-label">{stageLabel}</span>
            </div>
          );
        })}
      </div>

      {arenaOutcome ? (
        <div className="pf-engine-card">
          <div className="pf-score-breakdown">
            <span className="pf-score-chip">
              Understanding: <strong>{arenaOutcome.understandingScore} / 70</strong>
            </span>
            <span className="pf-score-chip">
              Reasoning: <strong>{arenaOutcome.reasoningScore} / 20</strong>
            </span>
            {arenaOutcome.speedBonus > 0 && (
              <span className="pf-score-chip">
                Speed Bonus: <strong>+{arenaOutcome.speedBonus} / 10</strong>
              </span>
            )}
            <span className="pf-score-chip muted">
              Hints Used: <strong>{arenaOutcome.hintsUsed}</strong>
            </span>
          </div>
          <MasteryReportCard
            title={`${MODE_DISPLAY_LABELS[spec.mode]} Complete!`}
            topic={spec.topic}
            language={spec.language}
            accuracyPct={arenaOutcome.score}
            understood={arenaOutcome.understood}
            needsRevision={arenaOutcome.needsRevision}
            rescueItems={arenaOutcome.rescueItems}
            onRetry={handleResetTelemetry}
            onGoToLearn={onGoToLearn}
          />
        </div>
      ) : (
        <>
          {spec.mode === 'recall_rush' && spec.recall_rush && (
            <RecallRushEngine
              key={`rr-${arenaRunKey}`}
              spec={spec}
              onStageChange={setMissionStage}
              onSignal={handleAnswerSignal}
              onFinish={handleArenaFinish}
            />
          )}
          {spec.mode === 'word_forge' && spec.word_forge && (
            <WordForgeEngine
              key={`wf-${arenaRunKey}`}
              spec={spec}
              onStageChange={setMissionStage}
              onSignal={handleAnswerSignal}
              onFinish={handleArenaFinish}
            />
          )}
          {spec.mode === 'reality_lab' && spec.reality_lab && (
            <RealityLabEngine
              key={`rl-${arenaRunKey}`}
              spec={spec}
              onStageChange={setMissionStage}
              onSignal={handleAnswerSignal}
              onFinish={handleArenaFinish}
            />
          )}
          {spec.mode === 'teach_defeat' && spec.teach_defeat && (
            <TeachDefeatEngine
              key={`td-${arenaRunKey}`}
              spec={spec}
              onStageChange={setMissionStage}
              onSignal={handleAnswerSignal}
              onFinish={handleArenaFinish}
            />
          )}
        </>
      )}

      {spec.mode === 'adventure' && spec.adventure && (
        <AdventureEngine
          spec={spec}
          onStageChange={setMissionStage}
          onSignal={handleAnswerSignal}
          onReset={handleResetTelemetry}
          onComplete={handleEngineComplete}
          onGoToLearn={onGoToLearn}
        />
      )}
      {spec.mode === 'sequencer' && spec.sequencer && (
        <SequencerEngine
          spec={spec}
          onStageChange={setMissionStage}
          onSignal={handleAnswerSignal}
          onReset={handleResetTelemetry}
          onComplete={handleEngineComplete}
          onGoToLearn={onGoToLearn}
        />
      )}
      {spec.mode === 'sandbox' && spec.sandbox && (
        <SandboxEngine
          spec={spec}
          onStageChange={setMissionStage}
          onSignal={handleAnswerSignal}
          onReset={handleResetTelemetry}
          onComplete={handleEngineComplete}
          onGoToLearn={onGoToLearn}
        />
      )}
      {spec.mode === 'boss_duel' && spec.boss_duel && (
        <BossDuelEngine
          spec={spec}
          onStageChange={setMissionStage}
          onSignal={handleAnswerSignal}
          onReset={handleResetTelemetry}
          onComplete={handleEngineComplete}
          onGoToLearn={onGoToLearn}
        />
      )}
    </div>
  );
}

function MasteryReportCard({
  title,
  topic,
  language,
  accuracyPct,
  understood,
  needsRevision,
  rescueItems,
  onRetry,
  onGoToLearn,
}: {
  title: string;
  topic: string;
  language: string;
  accuracyPct: number;
  understood: string[];
  needsRevision: string[];
  rescueItems: RescueConceptItem[];
  onRetry: () => void;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}) {
  const [showRescue, setShowRescue] = useState(false);
  const isWeak = accuracyPct < 80 || needsRevision.length > 0 || rescueItems.length > 0;

  if (showRescue) {
    return (
      <LearnTogetherRescue
        topic={topic}
        language={language}
        items={rescueItems}
        onReenterChallenge={onRetry}
        onGoToLearn={onGoToLearn}
      />
    );
  }

  return (
    <div className={`pf-outcome ${isWeak ? 'pf-outcome-review' : 'pf-outcome-win'}`}>
      <Trophy size={30} className="pf-outcome-icon" />
      <h3>{title}</h3>
      <div className="pf-accuracy-badge">
        Accuracy: <strong>{accuracyPct}%</strong>{' '}
        <span>{isWeak ? '· Needs Quick Review' : '· Mastery Proven'}</span>
      </div>

      <div className="pf-report-grid">
        <div className="pf-report-item">
          <span className="pf-report-label">Concepts Understood</span>
          <p>{understood.length > 0 ? understood.join(' · ') : 'Core scenario completed'}</p>
        </div>
        <div className="pf-report-item">
          <span className="pf-report-label">
            {isWeak ? 'Weak Spots to Strengthen' : 'Revision Status'}
          </span>
          <p>
            {needsRevision.length > 0
              ? needsRevision.join(' · ')
              : 'None — solid mastery across all steps!'}
          </p>
        </div>
      </div>

      <div className="pf-outcome-actions">
        {isWeak && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowRescue(true)}
          >
            <HeartHandshake size={15} /> Learn Weak Spots Together
          </button>
        )}
        {onGoToLearn && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              onGoToLearn(
                topic,
                needsRevision.length > 0 ? needsRevision : [topic]
              )
            }
          >
            <BookOpen size={14} /> Study in Learn
          </button>
        )}
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          <RotateCcw size={14} /> Play Again
        </button>
      </div>
    </div>
  );
}

// ─── 1. Find the Mistake (Branching Escape Adventure) ────────────────────────
function AdventureEngine({
  spec,
  onStageChange,
  onSignal,
  onReset,
  onComplete,
  onGoToLearn,
}: {
  spec: PlayForgeGameSpec;
  onStageChange: (stage: MissionStage) => void;
  onSignal: (correct: boolean, bonusXp?: number) => void;
  onReset: () => void;
  onComplete?: (score: number) => void;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}) {
  const adv = spec.adventure!;
  const [currentId, setCurrentId] = useState(adv.startNodeId);
  const [hp, setHp] = useState(adv.startingHp);
  const [clues, setClues] = useState<string[]>(() => {
    const first = adv.nodes.find((n) => n.id === adv.startNodeId);
    return first?.clueUnlocked ? [first.clueUnlocked] : [];
  });
  const [lastFeedback, setLastFeedback] = useState<{
    text: string;
    good: boolean;
  } | null>(null);
  const [missedItems, setMissedItems] = useState<RescueConceptItem[]>([]);
  const [showHint, setShowHint] = useState(false);

  const node = adv.nodes.find((n) => n.id === currentId) || adv.nodes[0];
  const isVictory = node.choices.length === 0 && hp > 0;
  const isDefeat = hp <= 0;

  function handleChoice(choiceIdx: number) {
    const ch = node.choices[choiceIdx];
    if (!ch) return;

    const isGood = ch.hpDelta >= 0;
    onSignal(isGood, 30);

    if (!isGood) {
      setMissedItems((prev) => [
        ...prev,
        {
          concept: node.title,
          whatSlipped: ch.label,
          coreTruth: ch.conceptExplanation,
        },
      ]);
    }

    const nextHp = Math.max(0, Math.min(adv.startingHp, hp + ch.hpDelta));
    setHp(nextHp);
    setLastFeedback({
      text: ch.conceptExplanation,
      good: isGood,
    });

    if (nextHp <= 0) return;

    const target = adv.nodes.find((n) => n.id === ch.nextNodeId);
    if (target) {
      setCurrentId(target.id);
      if (target.clueUnlocked && !clues.includes(target.clueUnlocked)) {
        setClues((prev) => [...prev, target.clueUnlocked!]);
      }
      if (target.choices.length === 0) {
        onComplete?.(Math.round((nextHp / adv.startingHp) * 100));
      } else {
        onStageChange(nextHp < adv.startingHp ? 2 : 1);
      }
    }
  }

  function handleRestart() {
    setCurrentId(adv.startNodeId);
    setHp(adv.startingHp);
    const first = adv.nodes.find((n) => n.id === adv.startNodeId);
    setClues(first?.clueUnlocked ? [first.clueUnlocked] : []);
    setLastFeedback(null);
    setMissedItems([]);
    setShowHint(false);
    onReset();
  }

  return (
    <div className="pf-engine-card">
      <div className="pf-hud-row">
        <span className="pf-hud-item">
          <Compass size={14} /> {adv.setting}
        </span>
        <span className="pf-hearts" aria-label={`Health: ${hp} of ${adv.startingHp}`}>
          {Array.from({ length: adv.startingHp }).map((_, i) => (
            <Heart
              key={i}
              size={16}
              className={i < hp ? 'pf-heart-on' : 'pf-heart-off'}
            />
          ))}
        </span>
      </div>

      {clues.length > 0 && (
        <div className="pf-clues-bar" aria-label="Collected Evidence Clues">
          {clues.map((c, i) => (
            <span key={i} className="pf-clue-chip">
              <KeyRound size={12} /> {c}
            </span>
          ))}
        </div>
      )}

      {isDefeat ? (
        <LearnTogetherRescue
          topic={spec.topic}
          language={spec.language}
          items={
            missedItems.length > 0
              ? missedItems
              : [
                  {
                    concept: node.title,
                    whatSlipped: 'Ran out of hearts on this stage.',
                    coreTruth: lastFeedback?.text || `Review ${spec.topic} clues carefully.`,
                  },
                ]
          }
          onReenterChallenge={handleRestart}
          onGoToLearn={onGoToLearn}
        />
      ) : (
        <div className="pf-stage-box">
          <h3>{node.title}</h3>
          <p className="pf-narrative">{node.narrative}</p>

          {lastFeedback && (
            <div className={`pf-feedback ${lastFeedback.good ? 'good' : 'warn'}`}>
              {lastFeedback.good ? <CheckCircle2 size={15} /> : <ShieldAlert size={15} />}
              <span>{lastFeedback.text}</span>
            </div>
          )}

          {isVictory ? (
            <MasteryReportCard
              title="Case Solved!"
              topic={spec.topic}
              language={spec.language}
              accuracyPct={Math.round((hp / adv.startingHp) * 100)}
              understood={clues}
              needsRevision={missedItems.map((m) => m.concept)}
              rescueItems={missedItems}
              onRetry={handleRestart}
              onGoToLearn={onGoToLearn}
            />
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowHint((h) => !h)}
                >
                  <HelpCircle size={13} />
                  <span>{showHint ? 'Hide Clue Hint' : 'Need a Hint?'}</span>
                </button>
              </div>
              {showHint && (
                <div className="pf-feedback warn">
                  <span>
                    Hint: {node.clueUnlocked || `Look for the claim that contradicts ${spec.topic}.`}
                  </span>
                </div>
              )}
              <div className="pf-choices-col">
                {node.choices.map((ch, idx) => (
                  <button
                    key={ch.id}
                    type="button"
                    className="pf-choice-btn"
                    onClick={() => {
                      setShowHint(false);
                      handleChoice(idx);
                    }}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── 2. Put It Together (Scene & Causality Sequencer) ────────────────────────
function SequencerEngine({
  spec,
  onStageChange,
  onSignal,
  onReset,
  onComplete,
  onGoToLearn,
}: {
  spec: PlayForgeGameSpec;
  onStageChange: (stage: MissionStage) => void;
  onSignal: (correct: boolean, bonusXp?: number) => void;
  onReset: () => void;
  onComplete?: (score: number) => void;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}) {
  const seq = spec.sequencer!;

  function buildInitialOrder() {
    const shuffled = shuffleDeterministic(seq.steps, spec.id + spec.title);
    const alreadySolved = shuffled.every((item, idx) => item.correctOrder === idx + 1);
    if (alreadySolved && shuffled.length > 1) {
      [shuffled[0], shuffled[shuffled.length - 1]] = [
        shuffled[shuffled.length - 1],
        shuffled[0],
      ];
    }
    return shuffled;
  }

  const [items, setItems] = useState(buildInitialOrder);
  const [checkedOnce, setCheckedOnce] = useState(false);
  const [orderAttempts, setOrderAttempts] = useState(0);
  const [sequenceSolved, setSequenceSolved] = useState(false);
  const [sequenceFeedback, setSequenceFeedback] = useState<string | null>(null);
  const [diagChoice, setDiagChoice] = useState<number | null>(null);
  const [diagAttempts, setDiagAttempts] = useState(0);

  const shuffledDiagnostics = useMemo(() => {
    const indexed = seq.diagnosticOptions.map((text, origIdx) => ({
      text,
      isCorrect: origIdx === seq.correctDiagnosticIndex,
    }));
    return shuffleDeterministic(indexed, spec.id + seq.brokenStepPrompt);
  }, [seq.diagnosticOptions, seq.correctDiagnosticIndex, seq.brokenStepPrompt, spec.id]);

  const correctShuffledIdx = shuffledDiagnostics.findIndex((o) => o.isCorrect);

  function moveItem(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const copy = [...items];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    setItems(copy);
    setSequenceFeedback(null);
  }

  function checkSequence() {
    setCheckedOnce(true);
    setOrderAttempts((a) => a + 1);
    const isExact = items.every((item, idx) => item.correctOrder === idx + 1);
    if (isExact) {
      setSequenceSolved(true);
      onStageChange(2);
      onSignal(true, 35);
      setSequenceFeedback('Causal chain locked! Now diagnose the system breakdown below.');
    } else {
      onStageChange(1);
      onSignal(false);
      const correctCount = items.filter(
        (item, idx) => item.correctOrder === idx + 1
      ).length;
      setSequenceFeedback(
        `${correctCount} of ${items.length} steps are locked in the right slot. Adjust the highlighted steps and check again!`
      );
    }
  }

  function handleDiagSelect(idx: number) {
    setDiagChoice(idx);
    setDiagAttempts((a) => a + 1);
    if (idx === correctShuffledIdx) {
      onSignal(true, 40);
      const penalty = Math.max(0, (orderAttempts - 1) * 10 + diagAttempts * 15);
      onComplete?.(Math.max(55, 100 - penalty));
    } else {
      onSignal(false);
    }
  }

  function handleRestart() {
    setItems(buildInitialOrder());
    setCheckedOnce(false);
    setOrderAttempts(0);
    setSequenceSolved(false);
    setSequenceFeedback(null);
    setDiagChoice(null);
    setDiagAttempts(0);
    onReset();
  }

  const isCompleted = sequenceSolved && diagChoice === correctShuffledIdx;
  const finalAccuracy = Math.max(
    55,
    100 - Math.max(0, (orderAttempts - 1) * 10 + Math.max(0, diagAttempts - 1) * 15)
  );

  return (
    <div className="pf-engine-card">
      <p className="pf-narrative">{seq.missionBrief}</p>

      <div className="pf-seq-list">
        {items.map((st, idx) => {
          const isSlotRight = checkedOnce && st.correctOrder === idx + 1;
          const isSlotWrong = checkedOnce && st.correctOrder !== idx + 1;
          return (
            <div
              key={st.id}
              className={`pf-seq-row ${sequenceSolved ? 'solved' : ''} ${
                isSlotRight && !sequenceSolved ? 'in-place' : ''
              } ${isSlotWrong && !sequenceSolved ? 'misplaced' : ''}`}
            >
              <span className="pf-seq-num">{idx + 1}</span>
              <div className="pf-seq-info">
                <strong>{stripStepPrefix(st.title)}</strong>
                <span>{st.visualCue}</span>
                <span className="pf-tag">{st.conceptTag}</span>
              </div>
              {!sequenceSolved && (
                <div className="pf-seq-arrows">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`Move ${stripStepPrefix(st.title)} up`}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`Move ${stripStepPrefix(st.title)} down`}
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!sequenceSolved && (
        <button type="button" className="btn btn-primary" onClick={checkSequence}>
          <CheckCircle2 size={14} /> Check Causal Order
        </button>
      )}

      {sequenceFeedback && (
        <div className={`pf-feedback ${sequenceSolved ? 'good' : 'warn'}`}>
          {sequenceFeedback}
        </div>
      )}

      {sequenceSolved && !isCompleted && (
        <div className="pf-diag-box">
          <h4>System Breakdown Challenge</h4>
          <p>{seq.brokenStepPrompt}</p>
          <div className="pf-choices-col">
            {shuffledDiagnostics.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                className={`pf-choice-btn ${
                  diagChoice === idx
                    ? idx === correctShuffledIdx
                      ? 'correct'
                      : 'wrong'
                    : ''
                }`}
                onClick={() => handleDiagSelect(idx)}
              >
                {opt.text}
              </button>
            ))}
          </div>
          {diagChoice !== null && diagChoice !== correctShuffledIdx && (
            <div className="pf-feedback warn">
              <span>{seq.diagnosticExplanation}</span>
            </div>
          )}
        </div>
      )}

      {isCompleted && (
        <MasteryReportCard
          title="System Rebuilt!"
          topic={spec.topic}
          language={spec.language}
          accuracyPct={finalAccuracy}
          understood={seq.steps.map((s) => s.conceptTag)}
          needsRevision={finalAccuracy < 80 ? [`${spec.topic} causal order & root cause`] : []}
          rescueItems={
            finalAccuracy < 80
              ? [
                  {
                    concept: `${spec.topic} Breakdown`,
                    whatSlipped: 'Needed multiple tries to diagnose the broken link.',
                    coreTruth: seq.diagnosticExplanation,
                  },
                ]
              : []
          }
          onRetry={handleRestart}
          onGoToLearn={onGoToLearn}
        />
      )}
    </div>
  );
}

// ─── 3. Beat the Challenge (Interactive Cause-and-Effect Sandbox Lab) ─────────
function SandboxEngine({
  spec,
  onStageChange,
  onSignal,
  onReset,
  onComplete,
  onGoToLearn,
}: {
  spec: PlayForgeGameSpec;
  onStageChange: (stage: MissionStage) => void;
  onSignal: (correct: boolean, bonusXp?: number) => void;
  onReset: () => void;
  onComplete?: (score: number) => void;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}) {
  const lab = spec.sandbox!;
  const [vars, setVars] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const v of lab.variables) init[v.key] = v.defaultValue;
    return init;
  });
  const reportedRef = useRef(false);
  const prevDoneCountRef = useRef(0);

  const computedOutputs = useMemo(() => {
    const out: Record<string, number> = {};
    for (const o of lab.outputs) {
      try {
        out[o.key] = Math.round(safeEvaluateFormula(o.formula, vars) * 100) / 100;
      } catch {
        out[o.key] = 0;
      }
    }
    return out;
  }, [lab.outputs, vars]);

  const missionResults = lab.missions.map((m) => {
    const val = computedOutputs[m.targetOutputKey] ?? 0;
    if (m.operator === 'gte') return val >= m.targetMin;
    if (m.operator === 'lte') return val <= m.targetMin;
    return val >= m.targetMin && val <= (m.targetMax ?? m.targetMin);
  });

  const doneCount = missionResults.filter(Boolean).length;
  const allCompleted = missionResults.every(Boolean);

  useEffect(() => {
    if (doneCount > prevDoneCountRef.current) {
      onSignal(true, 35);
      if (doneCount < lab.missions.length) {
        onStageChange(doneCount >= Math.ceil(lab.missions.length / 2) ? 2 : 1);
      }
    }
    prevDoneCountRef.current = doneCount;

    if (allCompleted && !reportedRef.current) {
      reportedRef.current = true;
      onComplete?.(100);
    }
  }, [allCompleted, doneCount, lab.missions.length, onComplete, onSignal, onStageChange]);

  function handleRestart() {
    const init: Record<string, number> = {};
    for (const v of lab.variables) init[v.key] = v.defaultValue;
    setVars(init);
    reportedRef.current = false;
    prevDoneCountRef.current = 0;
    onReset();
  }

  return (
    <div className="pf-engine-card">
      <div className="pf-hud-row">
        <span className="pf-hud-item">
          <Sliders size={14} /> {lab.labTitle}
        </span>
        <span className="pf-hud-item">
          {doneCount} / {lab.missions.length} Missions Solved
        </span>
      </div>

      <div className="pf-sandbox-grid">
        <div className="pf-sliders-col">
          <h4>Experiment Controls</h4>
          {lab.variables.map((v) => (
            <label key={v.key} className="pf-slider-row">
              <div className="pf-slider-label">
                <span>{v.label}</span>
                <strong>
                  {vars[v.key]} {v.unit}
                </strong>
              </div>
              <input
                type="range"
                min={v.min}
                max={v.max}
                step={v.step}
                value={vars[v.key]}
                onChange={(e) =>
                  setVars((prev) => ({
                    ...prev,
                    [v.key]: Number(e.target.value),
                  }))
                }
              />
            </label>
          ))}
        </div>

        <div className="pf-outputs-col">
          <h4>Live Telemetry</h4>
          {lab.outputs.map((o) => {
            const val = computedOutputs[o.key] ?? 0;
            const pct = Math.min(100, Math.max(3, (val / o.maxExpected) * 100));
            const activeMission = lab.missions.find(
              (m, idx) => m.targetOutputKey === o.key && !missionResults[idx]
            ) ?? lab.missions.find((m) => m.targetOutputKey === o.key);
            const targetPct = activeMission
              ? Math.min(98, Math.max(2, (activeMission.targetMin / o.maxExpected) * 100))
              : null;

            return (
              <div key={o.key} className="pf-gauge-card">
                <div className="pf-gauge-top">
                  <span>{o.label}</span>
                  <strong>
                    {val} {o.unit}
                  </strong>
                </div>
                <div className="pf-gauge-track">
                  <div className="pf-gauge-fill" style={{ width: `${pct}%` }} />
                  {targetPct !== null && (
                    <span
                      className="pf-gauge-target"
                      style={{ left: `${targetPct}%` }}
                      title={`Target: ${activeMission?.targetMin} ${o.unit}`}
                    />
                  )}
                </div>
                {activeMission && (
                  <span className="pf-gauge-goal">
                    Target:{' '}
                    {activeMission.operator === 'between'
                      ? `${activeMission.targetMin}–${activeMission.targetMax}`
                      : activeMission.operator === 'lte'
                        ? `≤ ${activeMission.targetMin}`
                        : `≥ ${activeMission.targetMin}`}{' '}
                    {o.unit}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="pf-missions-col">
        <h4>Lab Missions</h4>
        {lab.missions.map((m, idx) => {
          const done = missionResults[idx];
          return (
            <div key={m.id} className={`pf-mission-row ${done ? 'done' : ''}`}>
              {done ? <CheckCircle2 size={16} /> : <Sparkles size={16} />}
              <div>
                <strong>{m.goalText}</strong>
                <span className="pf-hint">
                  {done ? `Proven: ${m.hint}` : `Hint: ${m.hint}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {allCompleted && (
        <MasteryReportCard
          title="All Lab Missions Proved!"
          topic={spec.topic}
          language={spec.language}
          accuracyPct={100}
          understood={lab.missions.map((m) => m.goalText)}
          needsRevision={[]}
          rescueItems={[]}
          onRetry={handleRestart}
          onGoToLearn={onGoToLearn}
        />
      )}
    </div>
  );
}

// ─── 4. Face the Expert (Misconception Boss Battle + Voice Blitz) ────────────
function BossDuelEngine({
  spec,
  onStageChange,
  onSignal,
  onReset,
  onComplete,
  onGoToLearn,
}: {
  spec: PlayForgeGameSpec;
  onStageChange: (stage: MissionStage) => void;
  onSignal: (correct: boolean, bonusXp?: number) => void;
  onReset: () => void;
  onComplete?: (score: number) => void;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}) {
  const duel = spec.boss_duel!;
  const { speechRate } = useAccessibility();
  const [roundIdx, setRoundIdx] = useState(0);
  const [bossHp, setBossHp] = useState(duel.bossHp);
  const [hearts, setHearts] = useState(duel.playerHearts);
  const [selected, setSelected] = useState<number | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [missedItems, setMissedItems] = useState<RescueConceptItem[]>([]);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const cancelSpeechRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
      cancelSpeechRef.current?.();
    };
  }, []);

  const round = duel.rounds[roundIdx] || duel.rounds[0];
  const isVictory = bossHp <= 0;
  const isDefeat = hearts <= 0;
  const bossHpPct = Math.max(0, Math.round((bossHp / duel.bossHp) * 100));

  function submitAnswer(idx: number) {
    if (selected !== null) return;
    setSelected(idx);
    const isRight = idx === round.correctIndex;
    onSignal(isRight, 35);

    if (isRight) {
      const nextBossHp = Math.max(0, bossHp - 1);
      setBossHp(nextBossHp);
      if (nextBossHp <= 0) {
        onComplete?.(Math.round((hearts / duel.playerHearts) * 100));
      } else {
        onStageChange(nextBossHp === 1 ? 2 : 1);
      }
    } else {
      setMissedItems((prev) => [
        ...prev,
        {
          concept: round.clue.slice(0, 80),
          whatSlipped: round.options[idx] || round.misconceptionStatement,
          coreTruth: round.explanation,
        },
      ]);
      setHearts((h) => Math.max(0, h - 1));
      onStageChange(2);
    }
  }

  function nextRound() {
    setSelected(null);
    setVoiceNote(null);
    setRoundIdx((i) => (i + 1) % duel.rounds.length);
  }

  function handleSpeakClue() {
    cancelSpeechRef.current?.();
    cancelSpeechRef.current = speakTextWithLanguage(
      `${round.clue}. Claim: ${round.misconceptionStatement}`,
      { language: spec.language, rate: speechRate }
    );
  }

  function handleVoiceAnswer() {
    if (isListening) {
      stopVoiceRef.current?.();
      setIsListening(false);
      return;
    }
    setIsListening(true);
    setVoiceNote('Listening...');
    stopVoiceRef.current = startVoiceRecognition(
      resolveSpeechLang(round.clue, spec.language),
      {
        onTranscript: (text: string) => {
          setVoiceNote(`Heard: "${text}"`);
          const lower = text.toLowerCase();
          const matchedKeyword = round.voiceKeywords.some((kw) =>
            lower.includes(kw.toLowerCase())
          );
          if (matchedKeyword) {
            submitAnswer(round.correctIndex);
          } else {
            const matchedIdx = round.options.findIndex((o) =>
              o.toLowerCase().includes(lower)
            );
            if (matchedIdx !== -1) submitAnswer(matchedIdx);
          }
        },
        onError: (msg: string) => setVoiceNote(msg),
        onEnd: () => setIsListening(false),
      }
    );
  }

  function handleRestart() {
    setRoundIdx(0);
    setBossHp(duel.bossHp);
    setHearts(duel.playerHearts);
    setSelected(null);
    setVoiceNote(null);
    setMissedItems([]);
    onReset();
  }

  return (
    <div className="pf-engine-card">
      <div className="pf-boss-hud">
        <div className="pf-boss-meta">
          <Swords size={18} />
          <div>
            <strong>{duel.bossName}</strong>
            <span>{duel.bossTitle}</span>
          </div>
        </div>
        <div className="pf-boss-health-wrap">
          <div className="pf-boss-health-label">
            <span>Boss Shield</span>
            <span>
              {bossHp} / {duel.bossHp}
            </span>
          </div>
          <div className="pf-boss-health-track">
            <div className="pf-boss-health-fill" style={{ width: `${bossHpPct}%` }} />
          </div>
        </div>
        <div className="pf-boss-bars">
          <span className="pf-round-pill">
            Round {roundIdx + 1} / {duel.rounds.length}
          </span>
          <span className="pf-hearts" aria-label={`Your Hearts: ${hearts} of ${duel.playerHearts}`}>
            {Array.from({ length: duel.playerHearts }).map((_, i) => (
              <Heart
                key={i}
                size={15}
                className={i < hearts ? 'pf-heart-on' : 'pf-heart-off'}
              />
            ))}
          </span>
        </div>
      </div>

      {isVictory ? (
        <MasteryReportCard
          title={`${duel.bossName} Defeated!`}
          topic={spec.topic}
          language={spec.language}
          accuracyPct={Math.round((hearts / duel.playerHearts) * 100)}
          understood={duel.rounds.map((r) => r.clue.slice(0, 60))}
          needsRevision={missedItems.map((m) => m.concept)}
          rescueItems={missedItems}
          onRetry={handleRestart}
          onGoToLearn={onGoToLearn}
        />
      ) : isDefeat ? (
        <LearnTogetherRescue
          topic={spec.topic}
          language={spec.language}
          items={
            missedItems.length > 0
              ? missedItems
              : [
                  {
                    concept: round.clue,
                    whatSlipped: round.misconceptionStatement,
                    coreTruth: round.explanation,
                  },
                ]
          }
          onReenterChallenge={handleRestart}
          onGoToLearn={onGoToLearn}
        />
      ) : (
        <div className="pf-stage-box">
          <div className="pf-clue-banner">
            <div>
              <strong>Clue:</strong> {round.clue}
            </div>
            <div className="pf-voice-btns">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSpeakClue}
              >
                <Volume2 size={13} /> Read Aloud
              </button>
              <button
                type="button"
                className={`btn btn-secondary btn-sm ${
                  isListening ? 'listening-active' : ''
                }`}
                onClick={handleVoiceAnswer}
              >
                {isListening ? <MicOff size={13} /> : <Mic size={13} />}
                <span>{isListening ? 'Stop' : 'Speak'}</span>
              </button>
            </div>
          </div>

          <p className="pf-boss-claim">
            {duel.bossName} Claims: &ldquo;{round.misconceptionStatement}&rdquo;
          </p>

          {voiceNote && <div className="pf-voice-note">{voiceNote}</div>}

          <div className="pf-choices-col">
            {round.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                disabled={selected !== null}
                className={`pf-choice-btn ${
                  selected === idx
                    ? idx === round.correctIndex
                      ? 'correct'
                      : 'wrong'
                    : ''
                }`}
                onClick={() => submitAnswer(idx)}
              >
                {opt}
              </button>
            ))}
          </div>

          {selected !== null && (
            <div className="pf-after-round">
              <div
                className={`pf-feedback ${
                  selected === round.correctIndex ? 'good' : 'warn'
                }`}
              >
                {selected === round.correctIndex ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <XCircle size={15} />
                )}
                <span>{round.explanation}</span>
              </div>
              <button type="button" className="btn btn-primary" onClick={nextRound}>
                Next Round
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
