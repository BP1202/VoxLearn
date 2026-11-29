import { useState, useRef, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import {
  alignSpokenTranscript,
  computeReadingReport,
  tokenizeReadingText,
  type ReadingToken,
} from '../../lib/readingEvaluator';
import {
  isSpeechRecognitionSupported,
  resolveSpeechLang,
  speakTextWithLanguage,
  startContinuousReadingRecognition,
} from '../../lib/voiceService';
import { evaluateReflectionAnswer } from '../../lib/reflectionService';
import { recordMasteryOutcome } from '../../lib/masteryStorage';
import type { ReflectionFeedback } from '../../types/schemas';
import './SpeakAndMasterPanel.css';

interface SpeakAndMasterPanelProps {
  text: string;
  language?: string;
  topic?: string;
  onClose?: () => void;
}

export function SpeakAndMasterPanel({
  text,
  language = 'English',
  topic = 'Reading Practice',
  onClose,
}: SpeakAndMasterPanelProps) {
  const { speechRate } = useAccessibility();

  const [modeTab, setModeTab] = useState<'read' | 'teachback'>('read');
  const [drillWords, setDrillWords] = useState<string[] | null>(null);
  const activeText = useMemo(
    () => (drillWords ? drillWords.join(' ') : text),
    [drillWords, text]
  );

  // Voice Teach-Back (Prove It) state
  const [teachBackText, setTeachBackText] = useState('');
  const [teachListening, setTeachListening] = useState(false);
  const [teachEvaluating, setTeachEvaluating] = useState(false);
  const [teachFeedback, setTeachFeedback] = useState<ReflectionFeedback | null>(null);
  const [teachError, setTeachError] = useState<string | null>(null);
  const stopTeachRecRef = useRef<(() => void) | null>(null);

  const [tokens, setTokens] = useState<ReadingToken[]>(() =>
    tokenizeReadingText(activeText)
  );
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasFinishedSession, setHasFinishedSession] = useState(false);
  const [heardPreview, setHeardPreview] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Optional post-reading comprehension check
  const [showCheck, setShowCheck] = useState(false);
  const [checkAnswer, setCheckAnswer] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkFeedback, setCheckFeedback] = useState<ReflectionFeedback | null>(
    null
  );
  const [checkError, setCheckError] = useState<string | null>(null);

  const stopRecRef = useRef<(() => void) | null>(null);
  const cancelTtsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopRecRef.current?.();
      stopTeachRecRef.current?.();
      cancelTtsRef.current?.();
    };
  }, []);

  const report = useMemo(() => computeReadingReport(tokens), [tokens]);
  const speechSupported = isSpeechRecognitionSupported();

  function handleToggleReading() {
    if (isListening) {
      stopRecRef.current?.();
      stopRecRef.current = null;
      setIsListening(false);
      setHasFinishedSession(true);
      recordMasteryOutcome({
        topic,
        scorePct: report.completionPct,
        kind: 'reading',
        missedWords: report.retryWords,
      });
      return;
    }

    setError(null);
    setHasFinishedSession(false);
    setHeardPreview('');
    const baseTokens = tokenizeReadingText(activeText);
    setTokens(baseTokens);

    const langCode = resolveSpeechLang(activeText, language);
    setIsListening(true);

    stopRecRef.current = startContinuousReadingRecognition(langCode, {
      onProgress: ({ transcript, confidence }) => {
        setHeardPreview(transcript);
        setTokens(alignSpokenTranscript(baseTokens, transcript, confidence));
      },
      onError: (msg) => {
        setError(msg);
      },
      onEnd: () => {
        setIsListening(false);
        setHasFinishedSession(true);
      },
    });
  }

  function handleListenPronunciation(targetText = activeText) {
    if (isSpeaking) {
      cancelTtsRef.current?.();
      cancelTtsRef.current = null;
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    cancelTtsRef.current = speakTextWithLanguage(targetText, {
      language,
      rate: speechRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }

  function handleRetryMissed() {
    if (report.retryWords.length === 0) return;
    stopRecRef.current?.();
    setIsListening(false);
    setDrillWords(report.retryWords);
    setTokens(tokenizeReadingText(report.retryWords.join(' ')));
    setHasFinishedSession(false);
    setHeardPreview('');
    setError(null);
  }

  function handleResetFull() {
    stopRecRef.current?.();
    setIsListening(false);
    setDrillWords(null);
    setTokens(tokenizeReadingText(text));
    setHasFinishedSession(false);
    setHeardPreview('');
    setError(null);
  }

  async function handleRunComprehensionCheck() {
    if (checkAnswer.trim().length < 3) {
      setCheckError('Write a short 1-sentence summary before checking.');
      return;
    }
    setChecking(true);
    setCheckError(null);
    try {
      const res = await evaluateReflectionAnswer({
        topic,
        question: `In your own words, what is the main idea of: "${text.slice(0, 240)}"?`,
        userAnswer: checkAnswer,
        language,
      });
      setCheckFeedback(res.feedback);
    } catch (err: unknown) {
      setCheckError(
        err instanceof Error ? err.message : 'Could not evaluate answer.'
      );
    } finally {
      setChecking(false);
    }
  }

  async function handleRunTeachBackEval() {
    if (teachBackText.trim().length < 5) {
      setTeachError('Speak or type at least a short explanation first.');
      return;
    }
    setTeachEvaluating(true);
    setTeachError(null);
    try {
      const res = await evaluateReflectionAnswer({
        topic,
        question: `Teach back "${topic}" in your own words based on: ${text.slice(0, 260)}`,
        userAnswer: teachBackText,
        language,
      });
      setTeachFeedback(res.feedback);
      const isStrong = res.feedback.strength.length >= 20;
      recordMasteryOutcome({
        topic,
        scorePct: isStrong ? 85 : 65,
        kind: 'teachback',
      });
    } catch (err: unknown) {
      setTeachError(
        err instanceof Error ? err.message : 'Could not evaluate teach-back.'
      );
    } finally {
      setTeachEvaluating(false);
    }
  }

  function handleToggleTeachBackMic() {
    if (teachListening) {
      stopTeachRecRef.current?.();
      stopTeachRecRef.current = null;
      setTeachListening(false);
      return;
    }
    setTeachError(null);
    setTeachListening(true);
    stopTeachRecRef.current = startContinuousReadingRecognition(
      resolveSpeechLang(text, language),
      {
        onProgress: ({ transcript }) => setTeachBackText(transcript),
        onError: (msg) => setTeachError(msg),
        onEnd: () => setTeachListening(false),
      }
    );
  }

  return (
    <section className="sam-panel" aria-label="Speak and Master Reading Practice">
      <div className="sam-header">
        <div>
          <span className="sam-eyebrow">Speak &amp; Master · Prove It</span>
          <h3 className="sam-title">
            {modeTab === 'teachback'
              ? 'Voice Teach-Back — Explain in Your Own Words'
              : drillWords
                ? `Retry Missed & Uncertain Words (${drillWords.length})`
                : 'Read Aloud Practice'}
          </h3>
        </div>
        {onClose && (
          <button
            type="button"
            className="sam-close-btn"
            onClick={onClose}
            aria-label="Close Speak and Master"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="cs-view-tabs" role="tablist" aria-label="Speak and Master modes">
        <button
          type="button"
          role="tab"
          aria-selected={modeTab === 'read'}
          className={`cs-view-tab ${modeTab === 'read' ? 'active' : ''}`}
          onClick={() => setModeTab('read')}
        >
          Read Aloud
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modeTab === 'teachback'}
          className={`cs-view-tab ${modeTab === 'teachback' ? 'active' : ''}`}
          onClick={() => setModeTab('teachback')}
        >
          Voice Teach-Back (Prove It)
        </button>
      </div>

      {modeTab === 'teachback' ? (
        <div className="sam-comp-form">
          <p className="sam-comp-label" style={{ margin: 0 }}>
            Close your eyes or look away from the notes and explain{' '}
            <strong>{topic}</strong> out loud as if teaching a friend:
          </p>
          <div className="sam-controls">
            <button
              type="button"
              className={`btn btn-sm ${teachListening ? 'btn-danger' : 'btn-primary'}`}
              disabled={!speechSupported}
              onClick={handleToggleTeachBackMic}
            >
              {teachListening ? <MicOff size={14} /> : <Mic size={14} />}
              <span>{teachListening ? 'Stop Speaking' : 'Speak Explanation'}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={teachEvaluating}
              onClick={handleRunTeachBackEval}
            >
              {teachEvaluating ? (
                <>
                  <Loader2 size={13} className="cs-spin" /> Evaluating...
                </>
              ) : (
                <>
                  <CheckCircle2 size={13} /> Evaluate My Explanation
                </>
              )}
            </button>
          </div>
          <textarea
            rows={3}
            className="sam-comp-input"
            value={teachBackText}
            onChange={(e) => setTeachBackText(e.target.value)}
            placeholder="Your spoken explanation appears here (or type it)..."
          />
          {teachError && <div className="sam-error">{teachError}</div>}
          {teachFeedback && (
            <div className="sam-comp-feedback">
              <p>
                <strong>Covered well:</strong> {teachFeedback.strength}
              </p>
              <p>
                <strong>Missing / Next step:</strong> {teachFeedback.missingPiece}
              </p>
            </div>
          )}
        </div>
      ) : (
        <>

      {/* Controls */}
      <div className="sam-controls">
        <button
          type="button"
          className={`btn btn-sm ${isListening ? 'btn-danger' : 'btn-primary'}`}
          disabled={!speechSupported}
          onClick={handleToggleReading}
        >
          {isListening ? <MicOff size={14} /> : <Mic size={14} />}
          <span>{isListening ? 'Stop Reading' : 'Start Reading'}</span>
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => handleListenPronunciation(activeText)}
        >
          <Volume2 size={14} />
          <span>
            {isSpeaking ? 'Stop Audio' : 'Listen to Correct Pronunciation'}
          </span>
        </button>

        {drillWords && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleResetFull}
          >
            <RotateCcw size={14} />
            <span>Back to Full Text</span>
          </button>
        )}
      </div>

      {!speechSupported && (
        <div className="sam-notice">
          Browser Speech Recognition is unavailable here. Use Chrome or Edge on
          desktop for live reading feedback, or use{' '}
          <strong>Listen to Correct Pronunciation</strong>.
        </div>
      )}

      {isListening && (
        <div className="sam-listening-bar" role="status">
          <span className="sam-pulse-dot" aria-hidden="true" />
          <span>Listening for your next sentence...</span>
        </div>
      )}

      {error && <div className="sam-error">{error}</div>}

      {/* Live Progress */}
      <div className="sam-progress-wrap">
        <div className="sam-progress-meta">
          <span>
            Recognized: <strong>{report.recognizedCount}</strong> /{' '}
            {report.totalWords} words ({report.completionPct}%)
          </span>
          <span className="sam-legend">
            <i className="dot green" /> Recognized
            <i className="dot amber" /> Uncertain
            <i className="dot red" /> Missed
            <i className="dot grey" /> Pending
          </span>
        </div>
        <div className="sam-progress-track">
          <div
            className="sam-progress-fill"
            style={{ width: `${report.completionPct}%` }}
          />
        </div>
      </div>

      {/* Word-by-Word Passage */}
      <div className="sam-passage" aria-live="polite">
        {tokens.map((tok) => (
          <span
            key={tok.index}
            className={`sam-word sam-${tok.status}`}
            onClick={() => {
              if (tok.status === 'missed' || tok.status === 'uncertain') {
                handleListenPronunciation(tok.raw);
              }
            }}
            title={
              tok.status === 'missed' || tok.status === 'uncertain'
                ? 'Click to hear word pronunciation'
                : undefined
            }
          >
            {tok.raw}
          </span>
        ))}
      </div>

      {heardPreview && isListening && (
        <div className="sam-heard-line">
          <strong>Heard:</strong> {heardPreview}
        </div>
      )}

      <p className="sam-disclaimer">
        Note: Speech recognition checks word matching, not studio-grade accent or
        pronunciation accuracy.
      </p>

      {/* Final Report + Retry + Optional Comprehension Check */}
      {(hasFinishedSession || report.completionPct === 100) && (
        <div className="sam-report-card">
          <div className="sam-report-top">
            <h4>Reading Report — {report.completionPct}% Matched</h4>
            <div className="sam-report-actions">
              {report.retryWords.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleRetryMissed}
                >
                  <RotateCcw size={13} />
                  <span>
                    Retry Missed / Uncertain ({report.retryWords.length})
                  </span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleResetFull}
              >
                Reset
              </button>
            </div>
          </div>

          <div className="sam-report-stats">
            <span>Recognized: {report.recognizedCount}</span>
            <span>Uncertain: {report.uncertainCount}</span>
            <span>Missed: {report.missedCount}</span>
          </div>

          {report.retryWords.length > 0 && (
            <div className="sam-retry-chips">
              {report.retryWords.map((w, i) => (
                <button
                  key={i}
                  type="button"
                  className="sam-word-chip"
                  onClick={() => handleListenPronunciation(w)}
                >
                  <Volume2 size={11} /> {w}
                </button>
              ))}
            </div>
          )}

          {/* Optional Comprehension Check */}
          <div className="sam-comp-box">
            {!showCheck ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowCheck(true)}
              >
                <HelpCircle size={13} />
                <span>Optional: Quick Comprehension Check</span>
              </button>
            ) : (
              <div className="sam-comp-form">
                <label className="sam-comp-label">
                  In 1 sentence, what is the key takeaway from what you just read?
                </label>
                <textarea
                  rows={2}
                  className="sam-comp-input"
                  value={checkAnswer}
                  onChange={(e) => setCheckAnswer(e.target.value)}
                  placeholder="Summarize the main idea in your own words..."
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={checking}
                  onClick={handleRunComprehensionCheck}
                >
                  {checking ? (
                    <>
                      <Loader2 size={13} className="cs-spin" /> Checking...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={13} /> Check Understanding
                    </>
                  )}
                </button>
                {checkError && <div className="sam-error">{checkError}</div>}
                {checkFeedback && (
                  <div className="sam-comp-feedback">
                    <p>
                      <strong>Strength:</strong> {checkFeedback.strength}
                    </p>
                    <p>
                      <strong>Tip:</strong> {checkFeedback.missingPiece}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}
