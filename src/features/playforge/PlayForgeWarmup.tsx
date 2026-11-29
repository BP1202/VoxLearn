import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Gamepad2,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import {
  alignSpokenTranscript,
  tokenizeReadingText,
  type ReadingToken,
} from '../../lib/readingEvaluator';
import {
  isSpeechRecognitionSupported,
  resolveSpeechLang,
  speakWithCallbacks,
  startContinuousReadingRecognition,
  stopSpeaking,
} from '../../lib/voiceService';
import { selectWarmupPassage } from '../../lib/warmupContentService';
import './PlayForgeWarmup.css';

export type WarmupState =
  | 'GENERATING_GAME'
  | 'WARMUP_READY'
  | 'READING_SENTENCE'
  | 'WAITING_FOR_USER'
  | 'SENTENCE_COMPLETED'
  | 'GAME_READY_WAITING_FOR_PAUSE'
  | 'GAME_READY'
  | 'MISSION_OPENED';

interface PlayForgeWarmupProps {
  topic: string;
  sourceContent?: string;
  language: string;
  isGameReady: boolean;
  generationError: string | null;
  onStartMission: () => void;
  onCancel: () => void;
}

export function PlayForgeWarmup({
  topic,
  sourceContent,
  language,
  isGameReady,
  generationError,
  onStartMission,
  onCancel,
}: PlayForgeWarmupProps) {
  const { speechRate } = useAccessibility();
  const micSupported = isSpeechRecognitionSupported();

  const passage = useMemo(
    () => selectWarmupPassage(topic, sourceContent),
    [topic, sourceContent]
  );

  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [inputMode, setInputMode] = useState<'voice' | 'typing'>(
    micSupported ? 'voice' : 'typing'
  );
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSpeakingTts, setIsSpeakingTts] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [continueReadingAfterReady, setContinueReadingAfterReady] = useState(false);
  const [missionOpened, setMissionOpened] = useState(false);

  // Per-sentence tokens & completion tracking
  const [sentenceTokens, setSentenceTokens] = useState<Record<number, ReadingToken[]>>(
    () => {
      const initial: Record<number, ReadingToken[]> = {};
      passage.sentences.forEach((s, idx) => {
        initial[idx] = tokenizeReadingText(s);
      });
      return initial;
    }
  );
  const [completedSentences, setCompletedSentences] = useState<Record<number, boolean>>({});

  const stopMicRef = useRef<(() => void) | null>(null);
  const stopTtsRef = useRef<(() => void) | null>(null);
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const sentenceIndexRef = useRef(sentenceIndex);
  const tokensRef = useRef(sentenceTokens);
  useEffect(() => {
    tokensRef.current = sentenceTokens;
    sentenceIndexRef.current = sentenceIndex;
  }, [sentenceTokens, sentenceIndex]);

  // Auto-scroll smoothly to the active sentence in the teleprompter
  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [sentenceIndex]);

  useEffect(() => {
    return () => {
      stopMicRef.current?.();
      stopTtsRef.current?.();
      stopSpeaking();
    };
  }, []);

  const currentSentence = passage.sentences[sentenceIndex] ?? '';
  const isCurrentCompleted = Boolean(completedSentences[sentenceIndex]);
  const completedCount = Object.values(completedSentences).filter(Boolean).length;

  // Auto-advance to the next sentence smoothly when the current line is completed (both Voice & Typing)
  useEffect(() => {
    if (
      !isCurrentCompleted ||
      isPaused ||
      sentenceIndex >= passage.sentences.length - 1
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSentenceIndex((i) => Math.min(passage.sentences.length - 1, i + 1));
      setTypedInput('');
    }, 550);
    return () => window.clearTimeout(timer);
  }, [isCurrentCompleted, isPaused, sentenceIndex, passage.sentences.length]);

  // Honest accuracy: only confidently evaluated words (recognized vs missed), never penalizing uncertain/pending
  const { honestAccuracyPct, difficultSentenceIndices } = useMemo(() => {
    let recognized = 0;
    let missed = 0;
    const difficult: number[] = [];

    passage.sentences.forEach((_, idx) => {
      const toks = sentenceTokens[idx] ?? [];
      let sMissed = 0;
      toks.forEach((t) => {
        if (t.status === 'recognized') recognized += 1;
        else if (t.status === 'missed') {
          missed += 1;
          sMissed += 1;
        }
      });
      if (sMissed > 0) difficult.push(idx);
    });

    const evaluated = recognized + missed;
    const pct = evaluated > 0 ? Math.round((recognized / evaluated) * 100) : 100;
    return { honestAccuracyPct: pct, difficultSentenceIndices: difficult };
  }, [passage.sentences, sentenceTokens]);

  // Explicit 8-state machine derivation
  const warmupState: WarmupState = missionOpened
    ? 'MISSION_OPENED'
    : isGameReady && isListening
      ? 'GAME_READY_WAITING_FOR_PAUSE'
      : isGameReady && !continueReadingAfterReady
        ? 'GAME_READY'
        : isListening
          ? 'READING_SENTENCE'
          : isCurrentCompleted
            ? 'SENTENCE_COMPLETED'
            : completedCount > 0 || sentenceIndex > 0
              ? 'WAITING_FOR_USER'
              : !isGameReady
                ? 'GENERATING_GAME'
                : 'WARMUP_READY';

  function updateTokensForSentence(idx: number, transcript: string, confidence?: number) {
    const base = tokensRef.current[idx] ?? tokenizeReadingText(passage.sentences[idx] ?? '');
    const aligned = alignSpokenTranscript(base, transcript, confidence);
    setSentenceTokens((prev) => ({ ...prev, [idx]: aligned }));

    const allDone =
      aligned.length > 0 &&
      aligned.every((t) => t.status === 'recognized' || t.status === 'uncertain');
    const mostlyRecognized =
      aligned.length > 0 &&
      aligned.filter((t) => t.status === 'recognized').length / aligned.length >= 0.75;

    if (allDone || mostlyRecognized) {
      setCompletedSentences((prev) => ({ ...prev, [idx]: true }));
    }
  }

  function handleReplaySentence() {
    if (!currentSentence) return;
    stopMicRef.current?.();
    stopMicRef.current = null;
    setIsListening(false);
    stopTtsRef.current?.();
    setIsSpeakingTts(true);

    const langCode = resolveSpeechLang(currentSentence, language);
    stopTtsRef.current = speakWithCallbacks(currentSentence, langCode, {
      onStart: () => setIsSpeakingTts(true),
      onEnd: () => setIsSpeakingTts(false),
    });
  }

  function handleToggleMic() {
    setVoiceError(null);
    if (isListening) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setIsListening(false);
      return;
    }

    stopTtsRef.current?.();
    stopSpeaking();
    setIsSpeakingTts(false);
    setIsPaused(false);
    setIsListening(true);

    const langCode = resolveSpeechLang(currentSentence, language);
    stopMicRef.current = startContinuousReadingRecognition(langCode, {
      onProgress: ({ transcript, confidence }) => {
        updateTokensForSentence(sentenceIndexRef.current, transcript, confidence);
      },
      onError: (msg) => {
        setVoiceError(msg);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  }

  function handlePauseResume() {
    if (isPaused) {
      setIsPaused(false);
    } else {
      stopMicRef.current?.();
      stopMicRef.current = null;
      stopTtsRef.current?.();
      stopSpeaking();
      setIsListening(false);
      setIsSpeakingTts(false);
      setIsPaused(true);
    }
  }

  function handleRetrySentence() {
    setSentenceTokens((prev) => ({
      ...prev,
      [sentenceIndex]: tokenizeReadingText(currentSentence),
    }));
    setCompletedSentences((prev) => ({ ...prev, [sentenceIndex]: false }));
    setTypedInput('');
    setVoiceError(null);
  }

  function handleTypingSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = typedInput.trim();
    if (!clean) return;
    updateTokensForSentence(sentenceIndex, clean, 1.0);
  }

  function handleEnterMission() {
    stopMicRef.current?.();
    stopTtsRef.current?.();
    stopSpeaking();
    setMissionOpened(true);
    onStartMission();
  }

  const encouragingMessage =
    honestAccuracyPct >= 80
      ? 'You are getting ready to master this topic!'
      : 'Great effort! Every sentence primes your focus for the mission ahead.';

  return (
    <section className="pfw-shell" aria-label="Interactive Practice Warm-up">
      {/* Top Status Bar */}
      <div className="pfw-topbar">
        <div className="pfw-status-group">
          <span className="pfw-format-badge">{passage.formatLabel}</span>
          <span className="pfw-progress-text">
            Sentence {sentenceIndex + 1} of {passage.sentences.length}
          </span>
        </div>

        <div className="pfw-top-right">
          {generationError ? (
            <span className="pfw-gen-pill error">Generation error</span>
          ) : isGameReady ? (
            <span className="pfw-gen-pill ready">
              <CheckCircle2 size={14} />
              <span>
                {warmupState === 'GAME_READY_WAITING_FOR_PAUSE'
                  ? 'Mission ready — finish speaking when ready'
                  : 'Your mission is ready!'}
              </span>
            </span>
          ) : (
            <span className="pfw-gen-pill">
              <Loader2 size={14} className="cs-spin" />
              <span>Building your mission…</span>
            </span>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={isGameReady ? handleEnterMission : onCancel}
          >
            {isGameReady ? 'Skip to Mission →' : 'Cancel'}
          </button>
        </div>
      </div>

      {generationError && (
        <div className="pf-error" role="alert">
          {generationError}{' '}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
            Back to Arena
          </button>
        </div>
      )}

      {/* Auto-Scrolling Teleprompter Reading Stage */}
      <div className={`pfw-stage ${isCurrentCompleted ? 'completed' : ''}`}>
        <div className="pfw-teleprompter" aria-live="polite">
          {passage.sentences.map((_, sIdx) => {
            const toks = sentenceTokens[sIdx] ?? [];
            const isActive = sIdx === sentenceIndex;
            const isDone = Boolean(completedSentences[sIdx]);
            const firstPendingIdx = toks.findIndex((t) => t.status === 'pending');

            return (
              <div
                key={sIdx}
                ref={isActive ? activeLineRef : null}
                className={`pfw-line ${isActive ? 'active' : isDone ? 'done' : 'upcoming'}`}
                onClick={() => {
                  setSentenceIndex(sIdx);
                  setTypedInput('');
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSentenceIndex(sIdx);
                    setTypedInput('');
                  }
                }}
              >
                <div className="pfw-tokens">
                  {toks.map((tok) => (
                    <span
                      key={tok.index}
                      className={`pfw-token pfw-${tok.status} ${
                        isActive && tok.index === firstPendingIdx ? 'current-word' : ''
                      }`}
                    >
                      {tok.raw}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="pfw-stage-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleReplaySentence}
            disabled={isSpeakingTts}
          >
            <Volume2 size={14} />
            <span>{isSpeakingTts ? 'Reading…' : 'Replay Line'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handlePauseResume}
          >
            {isPaused ? <Play size={14} /> : <Pause size={14} />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleRetrySentence}
          >
            <RotateCcw size={14} />
            <span>Retry Line</span>
          </button>
        </div>
      </div>

      {/* Voice OR Typing Controls */}
      <div className="pfw-controls">
        {voiceError && (
          <div className="pfw-voice-error" role="alert">
            {voiceError}
          </div>
        )}

        {inputMode === 'voice' ? (
          <div className="pfw-voice-area">
            <button
              type="button"
              className={`pfw-mic-btn ${isListening ? 'listening' : ''}`}
              onClick={handleToggleMic}
              disabled={!micSupported || isPaused}
              aria-label={isListening ? 'Stop speaking' : 'Read sentence aloud'}
            >
              {isListening ? <MicOff size={24} /> : <Mic size={24} />}
            </button>
            <span className="pfw-mic-hint">
              {!micSupported
                ? 'Speech recognition unavailable in this browser.'
                : isListening
                  ? 'Listening… read the sentence above aloud (tap to stop)'
                  : 'Tap microphone and read the sentence aloud'}
            </span>
          </div>
        ) : (
          <form className="pfw-typing-form" onSubmit={handleTypingSubmit}>
            <input
              type="text"
              className="pfw-typing-input"
              placeholder="Type the highlighted line above—each word lights up live..."
              value={typedInput}
              onChange={(e) => {
                const val = e.target.value;
                setTypedInput(val);
                if (val.trim()) {
                  updateTokensForSentence(sentenceIndex, val, 1.0);
                }
              }}
              disabled={isPaused}
              aria-label="Type the displayed sentence"
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!typedInput.trim() || isPaused}
            >
              Check Sentence
            </button>
          </form>
        )}

        <div className="pfw-mode-switch-row">
          <button
            type="button"
            className="pfw-switch-link"
            onClick={() => {
              stopMicRef.current?.();
              setIsListening(false);
              setVoiceError(null);
              setInputMode((m) => (m === 'voice' ? 'typing' : 'voice'));
            }}
          >
            <Keyboard size={14} />
            <span>
              {inputMode === 'voice'
                ? 'Prefer typing? Switch to typing practice'
                : micSupported
                  ? 'Prefer speaking? Switch to voice practice'
                  : 'Typing practice active'}
            </span>
          </button>

          <span className="pfw-legend">
            <i className="dot green" /> Recognized <i className="dot amber" /> Uncertain{' '}
            <i className="dot red" /> Missed · Rate {speechRate}x
          </span>
        </div>
      </div>

      {/* Soft Game-Ready Completion Panel (Waits for natural pause) */}
      {warmupState === 'GAME_READY' && (
        <div className="pfw-ready-panel" role="status">
          <div className="pfw-ready-copy">
            <h3>Your mission is ready!</h3>
            <p>
              {completedCount > 0
                ? `Nice work! You completed ${completedCount} of ${passage.sentences.length} sentences · Reading recognition: ${honestAccuracyPct}%. `
                : ''}
              {encouragingMessage}
            </p>
          </div>

          <div className="pfw-ready-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleEnterMission}
            >
              <Gamepad2 size={16} />
              <span>Start My Mission</span>
              <ArrowRight size={15} />
            </button>

            {sentenceIndex < passage.sentences.length - 1 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setContinueReadingAfterReady(true)}
              >
                Continue Reading
              </button>
            )}

            {difficultSentenceIndices.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setContinueReadingAfterReady(true);
                  setSentenceIndex(difficultSentenceIndices[0]);
                }}
              >
                Retry Difficult Sentences
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
