import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Cpu,
  Loader2,
  Mic,
  MicOff,
  PenLine,
} from 'lucide-react';
import { evaluateReflectionAnswer } from '../../lib/reflectionService';
import { resolveSpeechLang, startVoiceRecognition } from '../../lib/voiceService';
import type { ReflectionFeedback } from '../../types/schemas';
import type { AppInferenceSource, KnowledgeCheckItem } from '../../types';

interface CheckAndReflectSectionProps {
  topic: string;
  language: string;
  knowledgeCheck: KnowledgeCheckItem[];
  reflectionQuestions?: string[];
}

export function CheckAndReflectSection({
  topic,
  language,
  knowledgeCheck,
  reflectionQuestions = [],
}: CheckAndReflectSectionProps) {
  const [revealedChecks, setRevealedChecks] = useState<Record<number, boolean>>({});
  const [answers, setAnswers] = useState<Record<number, string>>(() => {
    try {
      const saved = localStorage.getItem(`sc_reflections_${topic}`);
      return saved ? (JSON.parse(saved) as Record<number, string>) : {};
    } catch {
      return {};
    }
  });
  const [checkingIdx, setCheckingIdx] = useState<number | null>(null);
  const [listeningIdx, setListeningIdx] = useState<number | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<
    Record<number, { feedback: ReflectionFeedback; actualSource: AppInferenceSource }>
  >({});
  const [reflectionErrors, setReflectionErrors] = useState<Record<number, string>>({});
  const stopVoiceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
    };
  }, []);

  const checks = knowledgeCheck.slice(0, 3);
  if (checks.length === 0 && reflectionQuestions.length === 0) {
    return null;
  }

  function updateAnswer(idx: number, val: string) {
    setAnswers((prev) => {
      const next = { ...prev, [idx]: val };
      try {
        localStorage.setItem(`sc_reflections_${topic}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  function handleVoiceAnswer(idx: number) {
    if (listeningIdx === idx) {
      stopVoiceRef.current?.();
      stopVoiceRef.current = null;
      setListeningIdx(null);
      return;
    }
    stopVoiceRef.current?.();
    setReflectionErrors((p) => ({ ...p, [idx]: '' }));
    setListeningIdx(idx);
    stopVoiceRef.current = startVoiceRecognition(
      resolveSpeechLang(topic, language),
      {
        onTranscript: (transcript: string) => {
          const existing = answers[idx] ? `${answers[idx].trim()} ` : '';
          updateAnswer(idx, `${existing}${transcript}`);
        },
        onError: (msg: string) => setReflectionErrors((p) => ({ ...p, [idx]: msg })),
        onEnd: () => setListeningIdx(null),
      }
    );
  }

  async function handleCheckReflection(idx: number, question: string) {
    const userAnswer = (answers[idx] || '').trim();
    if (userAnswer.length < 3) {
      setReflectionErrors((p) => ({
        ...p,
        [idx]: 'Write or speak a short answer first so the mentor can review it.',
      }));
      return;
    }
    setCheckingIdx(idx);
    setReflectionErrors((p) => ({ ...p, [idx]: '' }));
    try {
      const res = await evaluateReflectionAnswer({
        topic,
        question,
        userAnswer,
        language,
      });
      setFeedbackMap((p) => ({ ...p, [idx]: res }));
    } catch (err: unknown) {
      setReflectionErrors((p) => ({
        ...p,
        [idx]:
          err instanceof Error
            ? err.message
            : 'Could not check reflection right now.',
      }));
    } finally {
      setCheckingIdx(null);
    }
  }

  return (
    <section
      className="viewer-objectives"
      style={{ marginTop: 'var(--space-4)' }}
      aria-label="Quick Check and Reflection"
    >
      <h2 className="viewer-section-title">
        <CheckCircle2 size={16} /> Quick Check &amp; Reflection
      </h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {/* 1. Quick Check questions */}
        {checks.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {checks.map((item, idx) => {
              const isShown = Boolean(revealedChecks[idx]);
              return (
                <div
                  key={idx}
                  style={{
                    padding: 'var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-muted)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <strong style={{ color: 'var(--text-heading)', fontSize: '0.92rem' }}>
                    {idx + 1}. {item.question}
                  </strong>
                  {isShown ? (
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--success-text)' }}>
                      <strong>{item.options[item.correctIndex]}</strong> —{' '}
                      {item.explanation}
                    </p>
                  ) : (
                    <div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setRevealedChecks((prev) => ({ ...prev, [idx]: true }))
                        }
                      >
                        Reveal Answer
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 2. Interactive Reflection & AI Mentor Check */}
        {reflectionQuestions.length > 0 && (
          <div
            style={{
              borderTop: checks.length > 0 ? '1px solid var(--border)' : undefined,
              paddingTop: checks.length > 0 ? 'var(--space-3)' : undefined,
            }}
          >
            <p className="reflection-intro" style={{ marginTop: 0 }}>
              Write or speak your reflection, then check your thinking with the AI mentor:
            </p>
            <div className="journal-cards">
              {reflectionQuestions.map((q: string, i: number) => {
                const fb = feedbackMap[i];
                const errMsg = reflectionErrors[i];
                const isChecking = checkingIdx === i;
                const isListening = listeningIdx === i;

                return (
                  <div key={i} className="journal-card interactive-journal-card">
                    <div className="wax-seal">{i + 1}</div>
                    <div className="journal-interactive-body">
                      <div className="journal-question-body">
                        <PenLine size={14} className="pencil-icon" />
                        <span className="journal-question-text">{q}</span>
                      </div>

                      <textarea
                        className="reflection-textarea"
                        rows={2}
                        placeholder="Write your takeaway or how you'd apply this in real life..."
                        value={answers[i] || ''}
                        onChange={(e) => updateAnswer(i, e.target.value)}
                      />

                      <div className="reflection-actions-row">
                        <button
                          type="button"
                          className={`btn btn-secondary btn-sm ${isListening ? 'listening-active' : ''}`}
                          onClick={() => handleVoiceAnswer(i)}
                        >
                          {isListening ? <MicOff size={13} /> : <Mic size={13} />}
                          <span>{isListening ? 'Stop Mic' : 'Speak Answer'}</span>
                        </button>

                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleCheckReflection(i, q)}
                          disabled={isChecking}
                        >
                          {isChecking ? (
                            <>
                              <Loader2 size={13} className="cs-spin" />
                              <span>Checking...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={13} />
                              <span>Check My Thinking</span>
                            </>
                          )}
                        </button>
                      </div>

                      {errMsg && <div className="reflection-error">{errMsg}</div>}

                      {fb && (
                        <div className="reflection-feedback-box">
                          <div className="rfb-header">
                            <strong>Mentor Feedback</strong>
                            <span className="rfb-source">
                              {fb.actualSource === 'on_device' ? (
                                <>
                                  <Cpu size={11} /> Nano
                                </>
                              ) : (
                                <>
                                  <Cloud size={11} /> Flash
                                </>
                              )}
                            </span>
                          </div>
                          <p className="rfb-strength">
                            <strong>What you nailed:</strong> {fb.feedback.strength}
                          </p>
                          <p className="rfb-missing">
                            <strong>Deepen it:</strong> {fb.feedback.missingPiece}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
