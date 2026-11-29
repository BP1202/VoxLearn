import { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  FlaskConical,
  HelpCircle,
  MessageSquare,
  Mic,
  MicOff,
  Puzzle,
  RotateCcw,
  Sparkles,
  Swords,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { evaluateArenaDeterministic } from '../../lib/playforgeService';
import {
  isSpeechRecognitionSupported,
  resolveSpeechLang,
  speakTextWithLanguage,
  startVoiceRecognition,
} from '../../lib/voiceService';
import type { PlayForgeGameSpec } from '../../types/playforgeSpec';
import type { RescueConceptItem } from './LearnTogetherRescue';

export interface ArenaOutcome {
  score: number;
  understandingScore: number; // /70
  reasoningScore: number; // /20
  speedBonus: number; // /10
  hintsUsed: number;
  understood: string[];
  needsRevision: string[];
  rescueItems: RescueConceptItem[];
}

export type ArenaStage = 0 | 1 | 2 | 3;

interface EngineCommonProps {
  spec: PlayForgeGameSpec;
  onStageChange: (stage: ArenaStage) => void;
  onSignal: (correct: boolean, bonusXp?: number) => void;
  onFinish: (outcome: ArenaOutcome) => void;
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

// ─── 01. RECALL RUSH (Remember: Free Recall + Follow-up) ──────────────────────
export function RecallRushEngine({
  spec,
  onStageChange,
  onSignal,
  onFinish,
}: EngineCommonProps) {
  const rr = spec.recall_rush!;
  const [phase, setPhase] = useState<'recall' | 'followup'>('recall');
  const [recallText, setRecallText] = useState('');
  const [recallEval, setRecallEval] = useState<ReturnType<
    typeof evaluateArenaDeterministic
  > | null>(null);
  const [followUpText, setFollowUpText] = useState('');
  const [followUpDone, setFollowUpDone] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  useEffect(() => () => stopVoiceRef.current?.(), []);

  function toggleVoice(target: 'recall' | 'followup') {
    if (isListening) {
      stopVoiceRef.current?.();
      setIsListening(false);
      return;
    }
    setIsListening(true);
    stopVoiceRef.current = startVoiceRecognition(
      resolveSpeechLang(rr.prompt, spec.language),
      {
        onTranscript: (text) => {
          if (target === 'recall') {
            setRecallText((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          } else {
            setFollowUpText((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          }
        },
        onError: () => setIsListening(false),
        onEnd: () => setIsListening(false),
      }
    );
  }

  function submitFreeRecall() {
    if (recallText.trim().length < 5) return;
    const result = evaluateArenaDeterministic({
      learnerText: recallText,
      concepts: rr.expectedConcepts.map((c) => ({
        concept: c.concept,
        keywords: c.keywords,
      })),
    });
    setRecallEval(result);
    onStageChange(1);
    onSignal(result.matchedConcepts.length > 0, 35);
  }

  function submitFollowUp() {
    if (!recallEval || followUpText.trim().length < 5) return;
    const followEval = evaluateArenaDeterministic({
      learnerText: followUpText,
      concepts: [{ concept: 'Follow-up Mechanism', keywords: rr.followUpKeywords }],
    });
    const followHit = followEval.matchedConcepts.length > 0;
    onSignal(followHit, 30);
    setFollowUpDone(true);
    onStageChange(3);

    const understandingScore = Math.min(
      70,
      Math.round(recallEval.understandingScore * 0.75 + (followHit ? 18 : 6))
    );
    const reasoningScore = Math.min(
      20,
      Math.round((recallEval.reasoningScore + followEval.reasoningScore) / 2)
    );
    const total = Math.min(100, understandingScore + reasoningScore + 10);

    const rescueItems: RescueConceptItem[] = rr.expectedConcepts
      .filter((c) => recallEval.missingConcepts.includes(c.concept))
      .map((c) => ({
        concept: c.concept,
        whatSlipped: 'Not mentioned during free recall.',
        coreTruth: c.explanation,
      }));

    if (!followHit) {
      rescueItems.push({
        concept: 'Deeper Mechanism',
        whatSlipped: followUpText.trim(),
        coreTruth: rr.followUpExplanation,
      });
    }

    onFinish({
      score: total,
      understandingScore,
      reasoningScore,
      speedBonus: 0,
      hintsUsed: 0,
      understood: recallEval.matchedConcepts,
      needsRevision: rescueItems.map((r) => r.concept),
      rescueItems,
    });
  }

  return (
    <div className="pf-engine-card">
      <div className="pf-hud-row">
        <span className="pf-hud-item">
          <Brain size={15} /> Free Recall · No Multiple Choice
        </span>
        <span className="pf-round-pill">
          {phase === 'recall' ? 'Step 1 of 2 · Brain Dump' : 'Step 2 of 2 · Deeper Probe'}
        </span>
      </div>

      {phase === 'recall' ? (
        <div className="pf-stage-box">
          <h3>{rr.prompt}</h3>
          <p className="pf-player-desc">
            Speak or type everything you remember without peeking. Missing ideas will be revealed after your attempt.
          </p>

          <textarea
            className="pf-arena-textarea"
            rows={4}
            value={recallText}
            onChange={(e) => setRecallText(e.target.value)}
            placeholder="Write or speak everything you remember in your own words..."
            disabled={recallEval !== null}
          />

          {!recallEval ? (
            <div className="pf-arena-actions">
              {micSupported && (
                <button
                  type="button"
                  className={`btn btn-secondary btn-sm ${isListening ? 'listening-active' : ''}`}
                  onClick={() => toggleVoice('recall')}
                >
                  {isListening ? <MicOff size={14} /> : <Mic size={14} />}
                  <span>{isListening ? 'Stop Mic' : 'Speak Recall'}</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={recallText.trim().length < 5}
                onClick={submitFreeRecall}
              >
                Check What I Remembered <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <div className="pf-recall-reveal-box">
              <div className="pf-feedback good">
                <CheckCircle2 size={15} />
                <span>{recallEval.feedback}</span>
              </div>

              <div className="pf-concept-compare-grid">
                <div className="pf-concept-col good">
                  <h4>Remembered ({recallEval.matchedConcepts.length})</h4>
                  {recallEval.matchedConcepts.length === 0 ? (
                    <p>None matched yet—review the concepts on the right!</p>
                  ) : (
                    <ul>
                      {recallEval.matchedConcepts.map((c) => (
                        <li key={c}>✓ {c}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="pf-concept-col missed">
                  <h4>Forgotten / Missed ({recallEval.missingConcepts.length})</h4>
                  {recallEval.missingConcepts.length === 0 ? (
                    <p>Zero missed—impressive recall!</p>
                  ) : (
                    <ul>
                      {rr.expectedConcepts
                        .filter((c) => recallEval.missingConcepts.includes(c.concept))
                        .map((c) => (
                          <li key={c.concept}>
                            <strong>{c.concept}:</strong> {c.explanation}
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setPhase('followup');
                  onStageChange(2);
                }}
              >
                Continue to Deeper Question <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="pf-stage-box">
          <h3>{rr.followUpQuestion}</h3>
          <textarea
            className="pf-arena-textarea"
            rows={3}
            value={followUpText}
            onChange={(e) => setFollowUpText(e.target.value)}
            placeholder="Explain why or how in 1-2 sentences..."
            disabled={followUpDone}
          />
          {!followUpDone && (
            <div className="pf-arena-actions">
              {micSupported && (
                <button
                  type="button"
                  className={`btn btn-secondary btn-sm ${isListening ? 'listening-active' : ''}`}
                  onClick={() => toggleVoice('followup')}
                >
                  {isListening ? <MicOff size={14} /> : <Mic size={14} />}
                  <span>{isListening ? 'Stop Mic' : 'Speak Answer'}</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={followUpText.trim().length < 5}
                onClick={submitFollowUp}
              >
                Finish Recall Rush <CheckCircle2 size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── 02. WORD FORGE (Build: Fill the Gap + Sentence Scramble) ────────────────
export function WordForgeEngine({
  spec,
  onStageChange,
  onSignal,
  onFinish,
}: EngineCommonProps) {
  const wf = spec.word_forge!;
  const [stage, setStage] = useState<'gap' | 'scramble'>('gap');
  const [gapIdx, setGapIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [gapChecked, setGapChecked] = useState(false);

  const [scrambleIdx, setScrambleIdx] = useState(0);
  const [placedIndices, setPlacedIndices] = useState<number[]>([]);
  const [scrambleChecked, setScrambleChecked] = useState(false);
  const [scrambleCorrect, setScrambleCorrect] = useState(false);

  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15);

  const [correctCount, setCorrectCount] = useState(0);
  const [speedPoints, setSpeedPoints] = useState(0);
  const [rescueItems, setRescueItems] = useState<RescueConceptItem[]>([]);

  const currentGap = wf.fillGaps[gapIdx];
  const currentScramble = wf.scrambles[scrambleIdx];

  const shuffledTiles = useMemo(() => {
    if (!currentScramble) return [];
    const tokens = currentScramble.targetSentence
      .replace(/[.!?]+$/, '')
      .split(/\s+/)
      .filter(Boolean);
    const shuffled = shuffleDeterministic(tokens, spec.id + currentScramble.targetSentence);
    if (shuffled.join(' ') === tokens.join(' ') && shuffled.length > 1) {
      [shuffled[0], shuffled[shuffled.length - 1]] = [
        shuffled[shuffled.length - 1],
        shuffled[0],
      ];
    }
    return shuffled;
  }, [currentScramble, spec.id]);

  // Optional 15s timer (never forced)
  useEffect(() => {
    if (!timerEnabled) return;
    const isRoundActive =
      (stage === 'gap' && !gapChecked) || (stage === 'scramble' && !scrambleChecked);
    if (!isRoundActive || secondsLeft <= 0) return;

    const id = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timerEnabled, stage, gapChecked, scrambleChecked, secondsLeft]);

  function revealNextHint() {
    if (hintLevel >= 2) return;
    setHintLevel((h) => (h === 0 ? 1 : 2));
    setHintsUsed((n) => n + 1);
  }

  function handleCheckGap() {
    if (selectedChoice === null || !currentGap) return;
    setGapChecked(true);
    const isRight = selectedChoice === currentGap.correctIndex;
    onSignal(isRight, 25);
    if (isRight) {
      setCorrectCount((c) => c + 1);
      if (timerEnabled && secondsLeft > 0) setSpeedPoints((s) => Math.min(10, s + 3));
    } else {
      setRescueItems((prev) => [
        ...prev,
        {
          concept: currentGap.choices[currentGap.correctIndex],
          whatSlipped: currentGap.sentenceWithBlank.replace(
            '____',
            currentGap.choices[selectedChoice]
          ),
          coreTruth: currentGap.explanation,
        },
      ]);
    }
  }

  function handleNextGap() {
    setSelectedChoice(null);
    setGapChecked(false);
    setHintLevel(0);
    setSecondsLeft(15);
    if (gapIdx + 1 < wf.fillGaps.length) {
      setGapIdx((i) => i + 1);
      onStageChange(1);
    } else {
      setStage('scramble');
      onStageChange(2);
    }
  }

  function handleSubmitScramble() {
    if (!currentScramble) return;
    const built = placedIndices.map((idx) => shuffledTiles[idx]).join(' ').toLowerCase();
    const targetClean = currentScramble.targetSentence
      .replace(/[.!?]+$/, '')
      .toLowerCase()
      .trim();
    const isRight = built === targetClean;
    setScrambleChecked(true);
    setScrambleCorrect(isRight);
    onSignal(isRight, 30);

    if (isRight) {
      setCorrectCount((c) => c + 1);
      if (timerEnabled && secondsLeft > 0) setSpeedPoints((s) => Math.min(10, s + 4));
    } else {
      setRescueItems((prev) => [
        ...prev,
        {
          concept: 'Sentence Construction',
          whatSlipped: built || 'Incomplete sentence',
          coreTruth: `${currentScramble.targetSentence} — ${currentScramble.explanation}`,
        },
      ]);
    }
  }

  function handleNextScramble() {
    if (scrambleIdx + 1 < wf.scrambles.length) {
      setScrambleIdx((i) => i + 1);
      setPlacedIndices([]);
      setScrambleChecked(false);
      setScrambleCorrect(false);
      setHintLevel(0);
      setSecondsLeft(15);
    } else {
      const totalRounds = wf.fillGaps.length + wf.scrambles.length;
      const understandingScore = Math.round((correctCount / Math.max(1, totalRounds)) * 70);
      const reasoningScore = scrambleCorrect ? 20 : 12;
      const speedBonus = timerEnabled ? speedPoints : 0;
      const score = Math.min(100, understandingScore + reasoningScore + speedBonus);
      onStageChange(3);
      onFinish({
        score,
        understandingScore,
        reasoningScore,
        speedBonus,
        hintsUsed,
        understood: wf.fillGaps.map((g) => g.choices[g.correctIndex]),
        needsRevision: rescueItems.map((r) => r.concept),
        rescueItems,
      });
    }
  }

  return (
    <div className="pf-engine-card">
      <div className="pf-hud-row">
        <span className="pf-hud-item">
          <Puzzle size={15} />{' '}
          {stage === 'gap'
            ? `WORD FORGE · FILL THE GAP (${gapIdx + 1}/${wf.fillGaps.length})`
            : `WORD FORGE · SENTENCE SCRAMBLE (${scrambleIdx + 1}/${wf.scrambles.length})`}
        </span>
        <div className="pf-arena-actions">
          <button
            type="button"
            className={`btn btn-sm ${timerEnabled ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setTimerEnabled((t) => !t);
              setSecondsLeft(15);
            }}
          >
            <Clock size={13} />{' '}
            {timerEnabled ? `⏱ ${secondsLeft}s (Speed Bonus On)` : 'Optional 15s Timer'}
          </button>
        </div>
      </div>

      {stage === 'gap' && currentGap && (
        <div className="pf-stage-box">
          <h3>Complete the sentence!</h3>
          <p className="pf-wf-sentence">
            {currentGap.sentenceWithBlank.replace(
              '____',
              selectedChoice !== null ? `[ ${currentGap.choices[selectedChoice]} ]` : '____'
            )}
          </p>

          <div className="pf-wf-choices-pair">
            {currentGap.choices.map((choice, idx) => (
              <button
                key={idx}
                type="button"
                disabled={gapChecked}
                className={`pf-wf-choice-card ${
                  selectedChoice === idx ? 'selected' : ''
                } ${
                  gapChecked
                    ? idx === currentGap.correctIndex
                      ? 'correct'
                      : selectedChoice === idx
                        ? 'wrong'
                        : ''
                    : ''
                }`}
                onClick={() => setSelectedChoice(idx)}
              >
                {choice}
              </button>
            ))}
          </div>

          {hintLevel > 0 && (
            <div className="pf-feedback warn">
              <span>
                <strong>Hint {hintLevel}:</strong> {currentGap.stagedHints[hintLevel - 1]}
              </span>
            </div>
          )}

          {!gapChecked ? (
            <div className="pf-arena-actions">
              {hintLevel < 2 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={revealNextHint}>
                  <HelpCircle size={13} />{' '}
                  {hintLevel === 0 ? 'Hint (Small Clue)' : 'Stronger Hint'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={selectedChoice === null}
                onClick={handleCheckGap}
              >
                CHECK ANSWER
              </button>
            </div>
          ) : (
            <div className="pf-after-round">
              <div
                className={`pf-feedback ${
                  selectedChoice === currentGap.correctIndex ? 'good' : 'warn'
                }`}
              >
                {selectedChoice === currentGap.correctIndex ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <XCircle size={15} />
                )}
                <span>{currentGap.explanation}</span>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleNextGap}>
                Continue <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {stage === 'scramble' && currentScramble && (
        <div className="pf-stage-box">
          <h3>Build the correct sentence</h3>
          <p className="pf-player-desc">{currentScramble.prompt}</p>

          <div className="pf-scramble-tray" aria-label="Your constructed sentence">
            {placedIndices.length === 0 ? (
              <span className="pf-scramble-empty">Tap words below in the correct order...</span>
            ) : (
              placedIndices.map((tileIdx, pos) => (
                <button
                  key={`${tileIdx}-${pos}`}
                  type="button"
                  disabled={scrambleChecked}
                  className="pf-word-tile placed"
                  onClick={() =>
                    setPlacedIndices((prev) => prev.filter((_, i) => i !== pos))
                  }
                >
                  {shuffledTiles[tileIdx]}
                </button>
              ))
            )}
          </div>

          <div className="pf-scramble-pool">
            {shuffledTiles.map((word, idx) => {
              const isUsed = placedIndices.includes(idx);
              return (
                <button
                  key={`${word}-${idx}`}
                  type="button"
                  disabled={isUsed || scrambleChecked}
                  className={`pf-word-tile ${isUsed ? 'used' : ''}`}
                  onClick={() => setPlacedIndices((prev) => [...prev, idx])}
                >
                  {word}
                </button>
              );
            })}
          </div>

          <div className="pf-scramble-meta">
            <span>
              {placedIndices.length} / {shuffledTiles.length} words
            </span>
            {!scrambleChecked && placedIndices.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPlacedIndices([])}
              >
                <RotateCcw size={12} /> Clear
              </button>
            )}
          </div>

          {hintLevel > 0 && (
            <div className="pf-feedback warn">
              <span>
                <strong>Hint {hintLevel}:</strong> {currentScramble.stagedHints[hintLevel - 1]}
              </span>
            </div>
          )}

          {!scrambleChecked ? (
            <div className="pf-arena-actions">
              {hintLevel < 2 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={revealNextHint}>
                  <HelpCircle size={13} />{' '}
                  {hintLevel === 0 ? 'Hint (Small Clue)' : 'Stronger Hint'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={placedIndices.length < shuffledTiles.length}
                onClick={handleSubmitScramble}
              >
                SUBMIT SENTENCE
              </button>
            </div>
          ) : (
            <div className="pf-after-round">
              <div className={`pf-feedback ${scrambleCorrect ? 'good' : 'warn'}`}>
                {scrambleCorrect ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                <span>
                  {scrambleCorrect ? 'Great construction! ' : `Target: "${currentScramble.targetSentence}" — `}
                  {currentScramble.explanation}
                </span>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleNextScramble}>
                {scrambleIdx + 1 < wf.scrambles.length ? 'Next Sentence' : 'View Mastery Score'}{' '}
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── 03. REALITY LAB (Apply: Real-World Scenario + Reasoning) ────────────────
export function RealityLabEngine({
  spec,
  onStageChange,
  onSignal,
  onFinish,
}: EngineCommonProps) {
  const lab = spec.reality_lab!;
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [optimalCount, setOptimalCount] = useState(0);
  const [phase, setPhase] = useState<'steps' | 'reasoning'>('steps');
  const [reasoningText, setReasoningText] = useState('');
  const [rescueItems, setRescueItems] = useState<RescueConceptItem[]>([]);

  const currentStep = lab.steps[stepIdx];

  function handleSelectChoice(idx: number) {
    if (selectedChoice !== null || !currentStep) return;
    setSelectedChoice(idx);
    const ch = currentStep.choices[idx];
    onSignal(ch.isOptimal, 30);
    if (ch.isOptimal) {
      setOptimalCount((c) => c + 1);
    } else {
      setRescueItems((prev) => [
        ...prev,
        {
          concept: currentStep.situation.slice(0, 70),
          whatSlipped: ch.label,
          coreTruth: currentStep.explanation,
        },
      ]);
    }
  }

  function handleNextStep() {
    setSelectedChoice(null);
    if (stepIdx + 1 < lab.steps.length) {
      setStepIdx((i) => i + 1);
      onStageChange(1);
    } else {
      setPhase('reasoning');
      onStageChange(2);
    }
  }

  function handleSubmitReasoning() {
    const evalRes = evaluateArenaDeterministic({
      learnerText: reasoningText,
      concepts: [{ concept: 'Applied Principle', keywords: lab.rubricKeywords }],
    });
    const understandingScore = Math.round(
      (optimalCount / Math.max(1, lab.steps.length)) * 70
    );
    const reasoningScore = evalRes.reasoningScore;
    const score = Math.min(100, understandingScore + reasoningScore + 10);
    onStageChange(3);
    onFinish({
      score,
      understandingScore,
      reasoningScore,
      speedBonus: 0,
      hintsUsed: 0,
      understood: [lab.scenarioTitle],
      needsRevision: rescueItems.map((r) => r.concept),
      rescueItems,
    });
  }

  return (
    <div className="pf-engine-card">
      <div className="pf-hud-row">
        <span className="pf-hud-item">
          <FlaskConical size={15} /> {lab.scenarioTitle}
        </span>
        <span className="pf-round-pill">
          {phase === 'steps'
            ? `Decision ${stepIdx + 1} / ${lab.steps.length}`
            : 'Explain Your Reasoning'}
        </span>
      </div>

      <p className="pf-narrative">{lab.context}</p>

      {phase === 'steps' && currentStep ? (
        <div className="pf-stage-box">
          <h3>{currentStep.situation}</h3>
          <div className="pf-choices-col">
            {currentStep.choices.map((ch, idx) => (
              <button
                key={idx}
                type="button"
                disabled={selectedChoice !== null}
                className={`pf-choice-btn ${
                  selectedChoice === idx ? (ch.isOptimal ? 'correct' : 'wrong') : ''
                }`}
                onClick={() => handleSelectChoice(idx)}
              >
                {ch.label}
              </button>
            ))}
          </div>
          {selectedChoice !== null && (
            <div className="pf-after-round">
              <div
                className={`pf-feedback ${
                  currentStep.choices[selectedChoice].isOptimal ? 'good' : 'warn'
                }`}
              >
                <span>
                  <strong>Consequence:</strong>{' '}
                  {currentStep.choices[selectedChoice].consequence} —{' '}
                  {currentStep.explanation}
                </span>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleNextStep}>
                {stepIdx + 1 < lab.steps.length ? 'Next Stage' : 'Explain Your Reasoning'}{' '}
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="pf-stage-box">
          <h3>{lab.reasoningPrompt}</h3>
          <textarea
            className="pf-arena-textarea"
            rows={3}
            value={reasoningText}
            onChange={(e) => setReasoningText(e.target.value)}
            placeholder="Explain why your decisions work using the underlying concept..."
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={reasoningText.trim().length < 8}
            onClick={handleSubmitReasoning}
          >
            Submit Reasoning <CheckCircle2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

// ─── 04. TEACH & DEFEAT (Master: Explain in Own Words + Why/How Probes) ─────
export function TeachDefeatEngine({
  spec,
  onStageChange,
  onSignal,
  onFinish,
}: EngineCommonProps) {
  const td = spec.teach_defeat!;
  const { speechRate } = useAccessibility();
  const [phase, setPhase] = useState<'teach' | 'probe'>('teach');
  const [teachText, setTeachText] = useState('');
  const [teachEval, setTeachEval] = useState<ReturnType<
    typeof evaluateArenaDeterministic
  > | null>(null);

  const [probeIdx, setProbeIdx] = useState(0);
  const [probeAnswer, setProbeAnswer] = useState('');
  const [probeChecked, setProbeChecked] = useState(false);
  const [probeHit, setProbeHit] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [probeHitsCount, setProbeHitsCount] = useState(0);
  const [rescueItems, setRescueItems] = useState<RescueConceptItem[]>([]);

  const [isListening, setIsListening] = useState(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const cancelSpeechRef = useRef<(() => void) | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
      cancelSpeechRef.current?.();
    };
  }, []);

  const currentProbe = td.followUpProbes[probeIdx];

  function toggleVoice(target: 'teach' | 'probe') {
    if (isListening) {
      stopVoiceRef.current?.();
      setIsListening(false);
      return;
    }
    setIsListening(true);
    stopVoiceRef.current = startVoiceRecognition(
      resolveSpeechLang(td.conceptPrompt, spec.language),
      {
        onTranscript: (text) => {
          if (target === 'teach') {
            setTeachText((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          } else {
            setProbeAnswer((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          }
        },
        onError: () => setIsListening(false),
        onEnd: () => setIsListening(false),
      }
    );
  }

  function handleEvaluateTeach() {
    const res = evaluateArenaDeterministic({
      learnerText: teachText,
      concepts: td.coreTruths.map((t, i) => ({
        concept: t,
        keywords: [td.coreKeywords[i] || t.split(/\s+/)[0]],
      })),
    });
    setTeachEval(res);
    onStageChange(1);
    onSignal(res.matchedConcepts.length > 0, 30);
  }

  function handleCheckProbe() {
    if (!currentProbe) return;
    const res = evaluateArenaDeterministic({
      learnerText: probeAnswer,
      concepts: [
        { concept: currentProbe.question, keywords: currentProbe.expectedKeywords },
      ],
    });
    const hit = res.matchedConcepts.length > 0;
    setProbeChecked(true);
    setProbeHit(hit);
    onSignal(hit, 30);
    if (hit) {
      setProbeHitsCount((c) => c + 1);
    }
  }

  function handleNextProbe() {
    if (!probeHit && currentProbe) {
      setRescueItems((prev) => [
        ...prev,
        {
          concept: currentProbe.question,
          whatSlipped: probeAnswer.trim() || 'Incomplete explanation',
          coreTruth: currentProbe.targetExplanation,
        },
      ]);
    }

    if (probeIdx + 1 < td.followUpProbes.length) {
      setProbeIdx((i) => i + 1);
      setProbeAnswer('');
      setProbeChecked(false);
      setProbeHit(false);
      setHintLevel(0);
      onStageChange(2);
    } else {
      const totalProbes = Math.max(1, td.followUpProbes.length);
      const understandingScore = Math.min(
        70,
        Math.round(
          ((teachEval?.understandingScore ?? 35) * 0.45) +
            ((probeHitsCount / totalProbes) * 70 * 0.55)
        )
      );
      const reasoningScore = Math.min(20, teachEval?.reasoningScore ?? 12);
      const score = Math.min(100, understandingScore + reasoningScore + 10);
      onStageChange(3);
      onFinish({
        score,
        understandingScore,
        reasoningScore,
        speedBonus: 0,
        hintsUsed,
        understood: teachEval?.matchedConcepts ?? [],
        needsRevision: rescueItems.map((r) => r.concept),
        rescueItems,
      });
    }
  }

  return (
    <div className="pf-engine-card">
      <div className="pf-boss-hud">
        <div className="pf-boss-meta">
          <Swords size={18} />
          <div>
            <strong>{td.challengerName}</strong>
            <span>{td.challengerTitle}</span>
          </div>
        </div>
        <span className="pf-round-pill">
          {phase === 'teach'
            ? 'Phase 1 · Teach in Your Own Words'
            : `Phase 2 · Probe ${probeIdx + 1} / ${td.followUpProbes.length}`}
        </span>
      </div>

      {phase === 'teach' ? (
        <div className="pf-stage-box">
          <h3>{td.conceptPrompt}</h3>
          <textarea
            className="pf-arena-textarea"
            rows={4}
            value={teachText}
            onChange={(e) => {
              setTeachText(e.target.value);
              setTeachEval(null);
            }}
            placeholder="Explain the concept clearly in your own words..."
          />
          <div className="pf-arena-actions">
            {micSupported && (
              <button
                type="button"
                className={`btn btn-secondary btn-sm ${isListening ? 'listening-active' : ''}`}
                onClick={() => toggleVoice('teach')}
              >
                {isListening ? <MicOff size={14} /> : <Mic size={14} />}
                <span>{isListening ? 'Stop Mic' : 'Teach Aloud'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={teachText.trim().length < 8}
              onClick={handleEvaluateTeach}
            >
              <MessageSquare size={14} /> Check My Explanation
            </button>
          </div>

          {teachEval && (
            <div className="pf-after-round">
              <div className="pf-feedback good">
                <Sparkles size={15} />
                <span>{teachEval.feedback} You can refine your explanation above or face {td.challengerName}&apos;s follow-up questions.</span>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setPhase('probe');
                  onStageChange(2);
                }}
              >
                Face Follow-Up Questions <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      ) : (
        currentProbe && (
          <div className="pf-stage-box">
            <div className="pf-clue-banner">
              <div>
                <strong>{td.challengerName} asks:</strong> {currentProbe.question}
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  cancelSpeechRef.current?.();
                  cancelSpeechRef.current = speakTextWithLanguage(
                    currentProbe.question,
                    { language: spec.language, rate: speechRate }
                  );
                }}
              >
                <Volume2 size={13} /> Listen
              </button>
            </div>

            <textarea
              className="pf-arena-textarea"
              rows={3}
              value={probeAnswer}
              onChange={(e) => {
                setProbeAnswer(e.target.value);
                if (probeChecked && !probeHit) setProbeChecked(false);
              }}
              placeholder="Defend your explanation—answer why or how..."
            />

            {hintLevel > 0 && (
              <div className="pf-feedback warn">
                <span>
                  <strong>Hint {hintLevel}:</strong> {currentProbe.hintLadder[hintLevel - 1]}
                </span>
              </div>
            )}

            {!probeChecked ? (
              <div className="pf-arena-actions">
                {micSupported && (
                  <button
                    type="button"
                    className={`btn btn-secondary btn-sm ${isListening ? 'listening-active' : ''}`}
                    onClick={() => toggleVoice('probe')}
                  >
                    {isListening ? <MicOff size={14} /> : <Mic size={14} />}
                    <span>{isListening ? 'Stop Mic' : 'Speak Defense'}</span>
                  </button>
                )}
                {hintLevel < 2 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setHintLevel((h) => (h === 0 ? 1 : 2));
                      setHintsUsed((n) => n + 1);
                    }}
                  >
                    <HelpCircle size={13} />{' '}
                    {hintLevel === 0 ? 'Hint (Small Clue)' : 'Stronger Hint'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={probeAnswer.trim().length < 6}
                  onClick={handleCheckProbe}
                >
                  Submit Defense
                </button>
              </div>
            ) : (
              <div className="pf-after-round">
                <div className={`pf-feedback ${probeHit ? 'good' : 'warn'}`}>
                  {probeHit ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  <span>
                    {probeHit
                      ? `Solid defense! ${currentProbe.targetExplanation}`
                      : `Incomplete reasoning—edit your answer above to try again, or continue. Model explanation: ${currentProbe.targetExplanation}`}
                  </span>
                </div>
                <button type="button" className="btn btn-primary" onClick={handleNextProbe}>
                  {probeIdx + 1 < td.followUpProbes.length
                    ? 'Next Follow-Up'
                    : 'Finish Teach & Defeat'}{' '}
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

