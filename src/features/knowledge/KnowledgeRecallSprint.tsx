import { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  MicOff,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {
  matchesBlankTarget,
  type RecallTargetWord,
} from '../../lib/knowledgeRecallService';
import {
  isSpeechRecognitionSupported,
  resolveSpeechLang,
  startVoiceRecognition,
} from '../../lib/voiceService';

interface KnowledgeRecallSprintProps {
  bank: RecallTargetWord[];
  language: string;
  isAnswerReady: boolean;
  onEngage: () => void;
  onViewAnswer: () => void;
}

const ROUND_SECONDS = 15;
const CORRECT_HOLD_MS = 1600;
const REVEAL_HOLD_MS = 2800;

export function KnowledgeRecallSprint({
  bank,
  language,
  isAnswerReady,
  onEngage,
  onViewAnswer,
}: KnowledgeRecallSprintProps) {
  const [wordIdx, setWordIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [inputValue, setInputValue] = useState('');
  const [roundState, setRoundState] = useState<'active' | 'correct' | 'revealed'>(
    'active'
  );
  const [recalledWords, setRecalledWords] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);

  const stopVoiceRef = useRef<(() => void) | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  const activeWord = bank.length > 0 ? bank[wordIdx % bank.length] : null;

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  // 12-second countdown timer per blank word
  useEffect(() => {
    if (!activeWord || roundState !== 'active') return;

    const tick = window.setTimeout(() => {
      if (secondsLeft <= 1) {
        setSecondsLeft(0);
        setRoundState('revealed');
        advanceTimerRef.current = window.setTimeout(() => {
          setWordIdx((i) => i + 1);
          setSecondsLeft(ROUND_SECONDS);
          setInputValue('');
          setRoundState('active');
          setVoiceStatus(null);
        }, REVEAL_HOLD_MS);
      } else {
        setSecondsLeft((s) => s - 1);
      }
    }, 1000);
    return () => window.clearTimeout(tick);
  }, [activeWord, roundState, secondsLeft]);

  function triggerCorrect(word: RecallTargetWord) {
    if (roundState !== 'active') return;
    setRoundState('correct');
    setRecalledWords((prev) =>
      prev.includes(word.word) ? prev : [...prev, word.word]
    );
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = window.setTimeout(() => {
      setWordIdx((i) => i + 1);
      setSecondsLeft(ROUND_SECONDS);
      setInputValue('');
      setRoundState('active');
      setVoiceStatus(null);
    }, CORRECT_HOLD_MS);
  }

  function handleSkipWord() {
    onEngage();
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    setWordIdx((i) => i + 1);
    setSecondsLeft(ROUND_SECONDS);
    setInputValue('');
    setRoundState('active');
    setVoiceStatus(null);
  }

  function handleTextChange(val: string) {
    if (val.trim().length > 0) onEngage();
    setInputValue(val);
    if (activeWord && roundState === 'active' && matchesBlankTarget(val, activeWord)) {
      triggerCorrect(activeWord);
    }
  }

  function handleToggleMic() {
    onEngage();
    if (isListening) {
      stopVoiceRef.current?.();
      setIsListening(false);
      return;
    }

    setVoiceStatus('Listening... say the missing word');
    setIsListening(true);
    stopVoiceRef.current = startVoiceRecognition(
      resolveSpeechLang(activeWord?.word || language, language),
      {
        onTranscript: (text) => {
          setInputValue(text);
          setVoiceStatus(`Heard: "${text}"`);
          if (
            activeWord &&
            roundState === 'active' &&
            matchesBlankTarget(text, activeWord)
          ) {
            triggerCorrect(activeWord);
          }
        },
        onError: (msg) => setVoiceStatus(msg),
        onEnd: () => setIsListening(false),
      }
    );
  }

  function formatBlankLetters(word: string): string[] {
    return word.split('').map((ch, idx) => {
      if (idx === 0 || idx === word.length - 1 || !/[a-zA-Z0-9]/.test(ch)) {
        return ch;
      }
      return '_';
    });
  }

  const timerPct = Math.max(0, Math.round((secondsLeft / ROUND_SECONDS) * 100));

  return (
    <section className="kd-recall-card" aria-label="Memory Word Recall Sprint">
      <div className="kd-recall-top">
        <div className="kd-recall-heading">
          <span className="kd-recall-kicker">
            <Brain size={13} /> Memory Sprint · Fill the Blank
          </span>
          <h3>How many words do you remember from your previous lessons?</h3>
        </div>

        <div className="kd-recall-status">
          {isAnswerReady ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onViewAnswer}
            >
              <CheckCircle2 size={14} /> Answer Ready · View Answer{' '}
              <ArrowRight size={13} />
            </button>
          ) : (
            <span className="kd-searching-pill">
              <Loader2 size={13} className="cs-spin" /> Searching your sources...
            </span>
          )}
        </div>
      </div>

      {activeWord ? (
        <div
          key={`${activeWord.normalized}-${wordIdx}`}
          className={`kd-blank-stage ${roundState}`}
        >
          {/* Animated 12s Timer Bar + Score */}
          <div className="kd-blank-meta-row">
            <span className="kd-blank-source">{activeWord.sourceLabel}</span>
            <div className="kd-blank-right-meta">
              <span className="kd-recalled-count">
                <Sparkles size={12} /> {recalledWords.length} recalled
              </span>
              <span
                className={`kd-timer-pill ${secondsLeft <= 4 ? 'urgent' : ''}`}
              >
                <Clock size={12} /> {secondsLeft}s
              </span>
            </div>
          </div>

          <div className="kd-timer-track" aria-hidden="true">
            <div
              className={`kd-timer-fill ${secondsLeft <= 4 ? 'urgent' : ''}`}
              style={{ width: `${timerPct}%` }}
            />
          </div>

          {/* Context Clue */}
          {activeWord.contextClue && (
            <p className="kd-blank-clue">{activeWord.contextClue}</p>
          )}

          {/* Letter Boxes Blank */}
          <div
            className={`kd-letter-boxes ${roundState}`}
            aria-label="Word blank"
          >
            {(roundState === 'active'
              ? formatBlankLetters(activeWord.word)
              : activeWord.word.split('')
            ).map((ch, idx) => (
              <span
                key={idx}
                className={`kd-letter-cell ${ch === '_' ? 'empty' : 'filled'}`}
              >
                {ch === '_' ? '' : ch}
              </span>
            ))}
          </div>

          {/* Animated Real-Word Popover on Timeout or Green Flash on Match */}
          {roundState === 'correct' && (
            <div className="kd-blank-popover good" role="status">
              <CheckCircle2 size={16} />
              <span>
                Correct! <strong>{activeWord.word}</strong> — moving to next...
              </span>
            </div>
          )}

          {roundState === 'revealed' && (
            <div className="kd-blank-popover reveal" role="status">
              <span>
                Time&apos;s up! The word was <strong>{activeWord.word}</strong> —
                sliding to next...
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="kd-recall-chips-area">
          <div className="kd-recall-placeholder">
            <Sparkles size={14} />
            <span>
              Complete a lesson or save a word to My Dictionary to unlock Memory
              Sprint blanks!
            </span>
          </div>
        </div>
      )}

      {/* Dual Input: Speak or Type + Skip */}
      {activeWord && (
        <div className="kd-recall-input-row">
          <input
            type="text"
            className="kd-recall-input"
            value={inputValue}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Speak or type the missing word..."
            aria-label="Type the missing word"
            disabled={roundState !== 'active'}
          />
          {micSupported && (
            <button
              type="button"
              className={`btn btn-secondary btn-sm ${
                isListening ? 'listening-active' : ''
              }`}
              onClick={handleToggleMic}
            >
              {isListening ? <MicOff size={14} /> : <Mic size={14} />}
              <span>{isListening ? 'Stop' : 'Speak'}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSkipWord}
            title="Skip to next word"
          >
            <SkipForward size={14} />
          </button>
        </div>
      )}

      {voiceStatus && <div className="kd-recall-voice-note">{voiceStatus}</div>}
    </section>
  );
}
