import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  MicOff,
  Minimize2,
  Send,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  advanceBuiltinCuriosity,
  buildCuriosityRecap,
  revealTimedPuzzle,
  startBuiltinCuriositySession,
  type CuriosityRecap,
  type CuriositySessionState,
} from '../../lib/curiosityService';
import {
  isSpeechRecognitionSupported,
  resolveSpeechLang,
  speakWithCallbacks,
  startVoiceRecognition,
  stopSpeaking,
} from '../../lib/voiceService';
import './CuriosityStage.css';

export type CuriosityHandoffState =
  | 'generating'
  | 'ready_waiting_user_speech'
  | 'ready_waiting_assistant_speech'
  | 'ready_to_explore'
  | 'lesson_opened';

interface CuriosityStageProps {
  topic: string;
  language: string;
  progressDetail: string;
  downloadProgress?: number;
  isLessonReady: boolean;
  onExploreLesson: (recap: CuriosityRecap | null) => void;
  onMinimize: () => void;
}

const MYSTERY_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function CuriosityStage({
  topic,
  language,
  progressDetail,
  downloadProgress,
  isLessonReady,
  onExploreLesson,
  onMinimize,
}: CuriosityStageProps) {
  const [sessionState, setSessionState] = useState<CuriositySessionState>(() =>
    startBuiltinCuriositySession(topic)
  );
  const [lessonOpened, setLessonOpened] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [autoOpenCancelled, setAutoOpenCancelled] = useState(false);
  const [puzzleCountdown, setPuzzleCountdown] = useState<number | null>(null);

  const stopMicRef = useRef<(() => void) | null>(null);
  const stopTtsRef = useRef<(() => void) | null>(null);
  const sessionStateRef = useRef(sessionState);
  sessionStateRef.current = sessionState;
  const handoffAnnouncedRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const handoffState: CuriosityHandoffState = lessonOpened
    ? 'lesson_opened'
    : !isLessonReady
      ? 'generating'
      : isListening
        ? 'ready_waiting_user_speech'
        : isAssistantSpeaking
          ? 'ready_waiting_assistant_speech'
          : 'ready_to_explore';

  const micSupported = isSpeechRecognitionSupported();

  function speakAssistantLine(text: string) {
    if (!voiceEnabled) return;
    stopTtsRef.current?.();
    setIsAssistantSpeaking(true);
    const langCode = resolveSpeechLang(text, language);
    stopTtsRef.current = speakWithCallbacks(text, langCode, {
      onStart: () => setIsAssistantSpeaking(true),
      onEnd: () => setIsAssistantSpeaking(false),
    });
  }

  // Speak the instant built-in opener on mount and clean up audio/mic on unmount
  useEffect(() => {
    const firstTurn = sessionStateRef.current.turns[0];
    if (firstTurn) {
      speakAssistantLine(firstTurn.text);
    }
    return () => {
      stopMicRef.current?.();
      stopTtsRef.current?.();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll conversation stream
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [sessionState.turns]);

  // 5-second countdown timer for riddles/puzzles when learner is not speaking or typing
  const activeRiddleTurnId = sessionState.pendingRiddleAnswer
    ? sessionState.turns[sessionState.turns.length - 1]?.id ?? null
    : null;

  useEffect(() => {
    if (
      !activeRiddleTurnId ||
      isLessonReady ||
      isListening ||
      isAssistantSpeaking ||
      textInput.trim().length > 0
    ) {
      return;
    }

    let remaining = 5;
    const interval = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setPuzzleCountdown(remaining);
      } else {
        window.clearInterval(interval);
        setPuzzleCountdown(null);
        const { assistantText, nextState } = revealTimedPuzzle({
          state: sessionStateRef.current,
          isLessonReady,
        });
        if (assistantText) {
          setSessionState(nextState);
          speakAssistantLine(assistantText);
        }
      }
    }, 1000);

    const initTimer = window.setTimeout(() => setPuzzleCountdown(5), 0);

    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
      setPuzzleCountdown(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRiddleTurnId, isLessonReady, isListening, isAssistantSpeaking, textInput]);

  // Announce readiness at the first natural pause once lesson generation completes
  useEffect(() => {
    if (
      !isLessonReady ||
      lessonOpened ||
      isListening ||
      isAssistantSpeaking ||
      handoffAnnouncedRef.current
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (handoffAnnouncedRef.current) return;
      handoffAnnouncedRef.current = true;
      const namePart = sessionStateRef.current.learnerName
        ? `${sessionStateRef.current.learnerName}, `
        : '';
      const readyLine =
        sessionStateRef.current.turns.length > 1
          ? `That was fun! ${namePart}your learning experience is ready. Let’s explore it together!`
          : `Your learning experience is ready! Let’s explore it together.`;
      setSessionState((prev) => ({
        ...prev,
        turns: [
          ...prev.turns,
          {
            id: `a_ready_${Date.now()}`,
            role: 'assistant',
            text: readyLine,
          },
        ],
      }));
      speakAssistantLine(readyLine);
    }, 0);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLessonReady, lessonOpened, isListening, isAssistantSpeaking]);

  // Directly jump into the lesson once readiness announcement finishes (unless actively typing/listening)
  useEffect(() => {
    if (
      handoffState !== 'ready_to_explore' ||
      !handoffAnnouncedRef.current ||
      autoOpenCancelled ||
      textInput.trim()
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      handleExploreNow();
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handoffState, autoOpenCancelled, textInput]);

  function handleExploreNow() {
    stopMicRef.current?.();
    stopTtsRef.current?.();
    stopSpeaking();
    setLessonOpened(true);
    onExploreLesson(buildCuriosityRecap(sessionStateRef.current));
  }

  function submitLearnerReply(rawReply: string) {
    const trimmed = rawReply.trim();
    if (!trimmed) return;

    setAutoOpenCancelled(false);
    setVoiceError(null);
    setTextInput('');
    stopTtsRef.current?.();
    stopSpeaking();

    const { assistantText, nextState } = advanceBuiltinCuriosity({
      state: sessionStateRef.current,
      learnerReply: trimmed,
      isLessonReady,
    });

    setSessionState(nextState);
    if (isLessonReady) {
      handoffAnnouncedRef.current = true;
    }
    speakAssistantLine(assistantText);
  }

  function handleToggleMic() {
    if (isLessonReady) {
      setAutoOpenCancelled(true);
    }
    setVoiceError(null);

    if (isListening) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setIsListening(false);
      return;
    }

    stopTtsRef.current?.();
    stopSpeaking();
    setIsAssistantSpeaking(false);
    setIsListening(true);

    const speechLang = resolveSpeechLang(topic, language);
    stopMicRef.current = startVoiceRecognition(speechLang, {
      onTranscript: (transcript) => {
        setIsListening(false);
        submitLearnerReply(transcript);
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

  function handleToggleVoice() {
    setAutoOpenCancelled(true);
    if (voiceEnabled) {
      stopTtsRef.current?.();
      stopSpeaking();
      setIsAssistantSpeaking(false);
      setVoiceEnabled(false);
    } else {
      setVoiceEnabled(true);
    }
  }

  return (
    <div className="curiosity-overlay" role="dialog" aria-modal="true" aria-label="Curiosity Break">
      <section className="curiosity-stage">
        {/* Top Bar */}
        <div className="curiosity-topbar">
          <div className="curiosity-status-group">
            <span className="curiosity-badge">
              <Sparkles size={13} />
              A little break while we prepare…
            </span>

            {isLessonReady ? (
              <span className="curiosity-progress-pill ready">
                <CheckCircle2 size={14} />
                <span>
                  {handoffState === 'ready_waiting_user_speech'
                    ? 'Ready when you finish speaking'
                    : 'Your experience is ready!'}
                </span>
              </span>
            ) : (
              <span className="curiosity-progress-pill">
                <Loader2 size={14} className="curiosity-spin" />
                <span>{progressDetail || 'Preparing your lesson...'}</span>
              </span>
            )}
          </div>

          <div className="curiosity-top-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleToggleVoice}
              aria-label={voiceEnabled ? 'Mute voice' : 'Enable voice'}
            >
              {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>{voiceEnabled ? 'Voice On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                stopMicRef.current?.();
                stopTtsRef.current?.();
                stopSpeaking();
                onMinimize();
              }}
              aria-label="Minimize break window"
              title="Minimize (generation continues in background)"
            >
              <Minimize2 size={14} />
              <span>Minimize</span>
            </button>

            {isLessonReady && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleExploreNow}
              >
                <span>Explore Lesson</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

        {downloadProgress !== undefined && !isLessonReady && (
          <div className="curiosity-download-track" aria-label="Model download progress">
            <div
              className="curiosity-download-fill"
              style={{ width: `${Math.round(downloadProgress * 100)}%` }}
            />
          </div>
        )}

        {/* Conversation Stream */}
        <div className="curiosity-stream" role="log" aria-live="polite">
          {sessionState.turns.map((turn) => (
            <div
              key={turn.id}
              className={`curiosity-bubble-row ${turn.role === 'user' ? 'user' : 'assistant'}`}
            >
              <div className={`curiosity-bubble ${turn.role}`}>
                <span className="curiosity-speaker">
                  {turn.role === 'assistant'
                    ? 'VoxLearn'
                    : sessionState.learnerName || 'You'}
                </span>
                <p>{turn.text}</p>
              </div>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>

        {/* Interactive Mystery Number Picker (1-10) when active */}
        {!isLessonReady && sessionState.activeActivity === 'mystery_number' && (
          <div className="curiosity-mystery-grid" aria-label="Pick a mystery number">
            {MYSTERY_NUMBERS.map((num) => (
              <button
                key={num}
                type="button"
                className="curiosity-mystery-num"
                onClick={() => submitLearnerReply(String(num))}
              >
                {num}
              </button>
            ))}
          </div>
        )}

        {/* Controls */}
        <div className="curiosity-controls">
          {puzzleCountdown !== null && !isLessonReady && (
            <div className="curiosity-timer-pill" role="timer" aria-live="off">
              <Clock size={13} />
              <span>Answer reveal in {puzzleCountdown}s…</span>
            </div>
          )}

          {voiceError && (
            <div className="curiosity-voice-error" role="alert">
              {voiceError}
            </div>
          )}

          <div className="curiosity-mic-center">
            <button
              type="button"
              className={`curiosity-mic-btn ${isListening ? 'listening' : ''}`}
              onClick={handleToggleMic}
              disabled={!micSupported}
              aria-label={isListening ? 'Stop speaking' : 'Tap to speak'}
            >
              {isListening ? <MicOff size={26} /> : <Mic size={26} />}
            </button>
            <span className="curiosity-mic-hint">
              {!micSupported
                ? 'Voice input unavailable — type or tap below'
                : isListening
                  ? 'Listening... Tap to finish'
                  : 'Tap to speak your answer'}
            </span>
          </div>

          <form
            className="curiosity-text-row"
            onSubmit={(e) => {
              e.preventDefault();
              submitLearnerReply(textInput);
            }}
          >
            <input
              type="text"
              className="curiosity-text-input"
              placeholder={
                sessionState.activeActivity === 'name_optional'
                  ? 'Type your first name (or tap Skip)...'
                  : sessionState.activeActivity === 'mystery_letter'
                    ? 'Type or say any letter A–Z...'
                    : sessionState.activeActivity === 'funny_math'
                      ? 'Type or say your quick math answer...'
                      : sessionState.activeActivity === 'riddle_joke'
                        ? 'Type or say your guess...'
                        : 'Type a quick reply...'
              }
              value={textInput}
              onChange={(e) => {
                if (isLessonReady) {
                  setAutoOpenCancelled(true);
                }
                setTextInput(e.target.value);
              }}
              maxLength={200}
              aria-label="Type your response"
            />
            {!isLessonReady && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => submitLearnerReply('skip')}
                title="Skip to another question"
              >
                <SkipForward size={14} />
                <span>Skip</span>
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!textInput.trim()}
            >
              <Send size={14} />
              <span>Send</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
