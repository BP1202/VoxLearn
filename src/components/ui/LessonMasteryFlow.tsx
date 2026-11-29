import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Gamepad2,
  HelpCircle,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { GeneratedExperience, ReflectionFeedback } from '../../types/schemas';
import type { AppInferenceMode } from '../../types';
import type { ImportantWord } from '../../lib/lessonCompanionExtractor';
import { SpeakAndMasterPanel } from './SpeakAndMasterPanel';
import { evaluateReflectionAnswer } from '../../lib/reflectionService';
import { recordMasteryOutcome } from '../../lib/masteryStorage';
import {
  isSpeechRecognitionSupported,
  resolveSpeechLang,
  speakWithCallbacks,
  startVoiceRecognition,
  stopSpeaking,
} from '../../lib/voiceService';
import './LessonMasteryFlow.css';

interface LessonMasteryFlowProps {
  experience: GeneratedExperience;
  importantWords: ImportantWord[];
  inferenceMode?: AppInferenceMode;
  allowCloudFallback?: boolean;
  onBeforeAudioPlay?: () => void;
  onOpenStudioWithPrompt?: (prompt: string) => void;
}

type MasteryTab = 'practice' | 'quiz' | 'teachback';

function buildLocalTeachBackFeedback(
  answer: string,
  experience: GeneratedExperience,
  importantWords: ImportantWord[]
): ReflectionFeedback {
  const lower = answer.toLowerCase();
  const keyTerms = importantWords.map((w) => w.word).filter((w) => w.length > 2);
  const takeawayWords = experience.keyTakeaways
    .join(' ')
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length >= 5);

  const matchedTerms = keyTerms.filter((t) => lower.includes(t.toLowerCase()));
  const missedTerms = keyTerms.filter((t) => !lower.includes(t.toLowerCase()));
  const matchedTakeaways = takeawayWords.filter((w) => lower.includes(w));

  const strength =
    matchedTerms.length > 0 || matchedTakeaways.length >= 2
      ? `Great job explaining "${experience.title}" in your own words—you naturally included ${
          matchedTerms.length > 0
            ? matchedTerms.slice(0, 2).join(' and ')
            : 'key ideas from the lesson'
        }.`
      : `Good effort putting "${experience.title}" into your own words! Writing or speaking it out helps lock in the big picture.`;

  const missingPiece =
    missedTerms.length > 0
      ? `To make your explanation even stronger, try connecting ${missedTerms
          .slice(0, 2)
          .join(' and ')} to a real-world example.`
      : `Next, try adding one concrete everyday example of how "${experience.title}" works in practice.`;

  return {
    strength,
    missingPiece,
    suggestedActionPrompt: `Create a quick practice mission on ${experience.title}`,
  };
}

export function LessonMasteryFlow({
  experience,
  importantWords,
  inferenceMode = 'only_on_device',
  allowCloudFallback = false,
  onBeforeAudioPlay,
  onOpenStudioWithPrompt,
}: LessonMasteryFlowProps) {
  const [activeTab, setActiveTab] = useState<MasteryTab>('practice');
  const [showSpeakPanel, setShowSpeakPanel] = useState(false);

  // Quiz state
  const quizItems = useMemo(() => {
    if (experience.knowledgeCheck && experience.knowledgeCheck.length > 0) {
      return experience.knowledgeCheck;
    }
    if (experience.quiz?.questions && experience.quiz.questions.length > 0) {
      return experience.quiz.questions;
    }
    return [];
  }, [experience]);

  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSaved, setQuizSaved] = useState(false);

  // Teach It Back state
  const [teachInput, setTeachInput] = useState('');
  const [teachListening, setTeachListening] = useState(false);
  const [teachLoading, setTeachLoading] = useState(false);
  const [teachFeedback, setTeachFeedback] = useState<ReflectionFeedback | null>(null);
  const [teachSourceNote, setTeachSourceNote] = useState<string | null>(null);
  const [teachError, setTeachError] = useState<string | null>(null);

  const stopMicRef = useRef<(() => void) | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  const practiceSentence = useMemo(() => {
    const firstTakeaway = experience.keyTakeaways[0] || experience.introduction;
    return firstTakeaway;
  }, [experience]);

  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = quizItems.reduce(
    (acc, q, i) => (quizAnswers[i] === q.correctIndex ? acc + 1 : acc),
    0
  );
  const allQuizAnswered = quizItems.length > 0 && answeredCount === quizItems.length;

  function handleSelectQuizOption(qIdx: number, oIdx: number) {
    const next = { ...quizAnswers, [qIdx]: oIdx };
    setQuizAnswers(next);

    if (Object.keys(next).length === quizItems.length && !quizSaved) {
      const score = Math.round(
        (quizItems.reduce((acc, q, i) => (next[i] === q.correctIndex ? acc + 1 : acc), 0) /
          quizItems.length) *
          100
      );
      recordMasteryOutcome({
        topic: experience.title,
        scorePct: score,
        kind: 'practice',
      });
      setQuizSaved(true);
    }
  }

  function handleToggleTeachMic() {
    setTeachError(null);
    if (teachListening) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setTeachListening(false);
      return;
    }

    onBeforeAudioPlay?.();
    stopSpeaking();
    setTeachListening(true);

    const langCode = resolveSpeechLang(experience.title, experience.language);
    stopMicRef.current = startVoiceRecognition(langCode, {
      onTranscript: (t) => {
        setTeachInput((prev) => (prev ? `${prev} ${t}` : t));
        setTeachListening(false);
      },
      onError: (msg) => {
        setTeachError(msg);
        setTeachListening(false);
      },
      onEnd: () => setTeachListening(false),
    });
  }

  async function handleCheckTeachBack() {
    const clean = teachInput.trim();
    if (clean.length < 8) {
      setTeachError('Share at least a short sentence in your own words first.');
      return;
    }
    setTeachError(null);
    setTeachLoading(true);

    // Guardrail G: never silently send to cloud if unconsented or offline
    const canUseRemoteOrNano =
      navigator.onLine && (inferenceMode === 'only_on_device' || allowCloudFallback);

    if (!canUseRemoteOrNano) {
      const localFeedback = buildLocalTeachBackFeedback(
        clean,
        experience,
        importantWords
      );
      setTeachFeedback(localFeedback);
      setTeachSourceNote('Checked locally on your device (no cloud data sent).');
      setTeachLoading(false);
      return;
    }

    try {
      const res = await evaluateReflectionAnswer({
        topic: experience.title,
        question: `Explain ${experience.title} in your own words.`,
        userAnswer: clean,
        language: experience.language,
        inferenceMode,
        allowCloudFallback,
      });
      setTeachFeedback(res.feedback);
      setTeachSourceNote(
        res.actualSource === 'on_device'
          ? 'Evaluated on-device (Gemini Nano).'
          : 'Evaluated via consented Cloud AI.'
      );
    } catch {
      const localFeedback = buildLocalTeachBackFeedback(
        clean,
        experience,
        importantWords
      );
      setTeachFeedback(localFeedback);
      setTeachSourceNote('Checked locally using lesson concepts.');
    } finally {
      setTeachLoading(false);
    }
  }

  return (
    <section className="lmf-shell" aria-label="End-of-Lesson Mastery Flow">
      <div className="lmf-header">
        <div>
          <h2 className="lmf-title">Practice, Test &amp; Teach It Back</h2>
          <p className="lmf-sub">
            Lock in what you learned with speech reading practice, a quick quiz, and a teach-back check.
          </p>
        </div>

        <div className="lmf-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'practice'}
            className={`lmf-tab ${activeTab === 'practice' ? 'active' : ''}`}
            onClick={() => setActiveTab('practice')}
          >
            <Mic size={14} />
            <span>1. Speak &amp; Read</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quiz'}
            className={`lmf-tab ${activeTab === 'quiz' ? 'active' : ''}`}
            onClick={() => setActiveTab('quiz')}
          >
            <HelpCircle size={14} />
            <span>2. Final Quiz ({quizItems.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'teachback'}
            className={`lmf-tab ${activeTab === 'teachback' ? 'active' : ''}`}
            onClick={() => setActiveTab('teachback')}
          >
            <MessageSquare size={14} />
            <span>3. Teach It Back</span>
          </button>
        </div>
      </div>

      {/* TAB 1: READING & SPEAKING PRACTICE (Guardrail C: honest speech recognition framing) */}
      {activeTab === 'practice' && (
        <div className="lmf-body">
          <p className="lmf-honest-note">
            Speech recognition checks which words were recognized, missed, or uncertain—it helps you rehearse aloud without judging accent or pronunciation quality.
          </p>

          {importantWords.length > 0 && (
            <div className="lmf-word-chips">
              {importantWords.slice(0, 6).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  className="lmf-word-chip"
                  onClick={() => {
                    onBeforeAudioPlay?.();
                    speakWithCallbacks(
                      w.word,
                      resolveSpeechLang(w.word, experience.language)
                    );
                  }}
                  title={`Listen to "${w.word}"`}
                >
                  <Volume2 size={13} />
                  <span>{w.word}</span>
                </button>
              ))}
            </div>
          )}

          <div className="lmf-practice-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onBeforeAudioPlay?.();
                setShowSpeakPanel((v) => !v);
              }}
            >
              <Mic size={14} />
              <span>
                {showSpeakPanel ? 'Hide Reading Practice' : 'Start Reading & Speaking Practice'}
              </span>
            </button>
            {quizItems.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActiveTab('quiz')}
              >
                <span>Skip to Final Quiz →</span>
              </button>
            )}
          </div>

          {showSpeakPanel && (
            <SpeakAndMasterPanel
              text={practiceSentence}
              language={experience.language}
              topic={experience.title}
              onClose={() => setShowSpeakPanel(false)}
            />
          )}
        </div>
      )}

      {/* TAB 2: FINAL QUIZ & MASTERY REPORT */}
      {activeTab === 'quiz' && (
        <div className="lmf-body">
          {quizItems.length === 0 ? (
            <p className="lmf-honest-note">
              No quiz questions were included in this pack—try Teach It Back next!
            </p>
          ) : (
            <div className="lmf-quiz-list">
              {quizItems.map((kq, ki) => {
                const chosen = quizAnswers[ki];
                const answered = chosen !== undefined;
                const isCorrect = chosen === kq.correctIndex;
                return (
                  <div key={ki} className="lmf-quiz-card">
                    <div className="lmf-quiz-q">
                      <strong>Q{ki + 1}:</strong> {kq.question}
                    </div>
                    <div className="lmf-quiz-opts">
                      {kq.options.map((opt, oi) => (
                        <button
                          key={oi}
                          type="button"
                          disabled={answered}
                          className={`lmf-quiz-opt ${
                            answered
                              ? oi === kq.correctIndex
                                ? 'correct'
                                : oi === chosen
                                  ? 'incorrect'
                                  : ''
                              : ''
                          }`}
                          onClick={() => handleSelectQuizOption(ki, oi)}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {answered && (
                      <div className="lmf-quiz-feedback">
                        <strong>{isCorrect ? 'Correct!' : 'Not quite.'}</strong>{' '}
                        {kq.explanation}
                      </div>
                    )}
                  </div>
                );
              })}

              {allQuizAnswered && (
                <div className="lmf-quiz-summary" role="status">
                  <div className="lmf-summary-head">
                    <CheckCircle2 size={18} />
                    <strong>
                      Quiz Complete: {correctCount} / {quizItems.length} (
                      {Math.round((correctCount / quizItems.length) * 100)}%)
                    </strong>
                  </div>
                  <p>
                    {correctCount === quizItems.length
                      ? 'Strong grasp of the core ideas! Try explaining the concept in your own words in Teach It Back.'
                      : 'Review the explanations above for any missed questions, then try Teach It Back to reinforce them.'}
                  </p>
                  <div className="lmf-practice-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setActiveTab('teachback')}
                    >
                      <MessageSquare size={14} />
                      <span>Continue to Teach It Back →</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setQuizAnswers({});
                        setQuizSaved(false);
                      }}
                    >
                      <RotateCcw size={14} />
                      <span>Retry Quiz</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TEACH IT BACK (Consent-Safe) */}
      {activeTab === 'teachback' && (
        <div className="lmf-body">
          <p className="lmf-honest-note">
            Explain <strong>{experience.title}</strong> in your own words as if teaching a friend.
          </p>

          <textarea
            className="lmf-teach-textarea"
            rows={3}
            placeholder="Speak or type your explanation..."
            value={teachInput}
            onChange={(e) => setTeachInput(e.target.value)}
            maxLength={800}
            aria-label="Teach it back explanation"
          />

          {teachError && <div className="lmf-error">{teachError}</div>}

          <div className="lmf-practice-actions">
            {micSupported && (
              <button
                type="button"
                className={`btn btn-secondary btn-sm ${teachListening ? 'lmf-listening' : ''}`}
                onClick={handleToggleTeachMic}
              >
                {teachListening ? <MicOff size={14} /> : <Mic size={14} />}
                <span>{teachListening ? 'Stop Recording' : 'Speak Explanation'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleCheckTeachBack}
              disabled={teachLoading || !teachInput.trim()}
            >
              {teachLoading ? (
                <>
                  <Loader2 size={14} className="curiosity-spin" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Check My Understanding</span>
                </>
              )}
            </button>
          </div>

          {teachFeedback && (
            <div className="lmf-teach-feedback">
              <p>
                <strong>What worked well:</strong> {teachFeedback.strength}
              </p>
              <p>
                <strong>Missing or next idea:</strong> {teachFeedback.missingPiece}
              </p>
              {teachSourceNote && (
                <span className="lmf-source-note">{teachSourceNote}</span>
              )}
              {onOpenStudioWithPrompt && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start', marginTop: 4 }}
                  onClick={() => onOpenStudioWithPrompt(experience.title)}
                >
                  <Gamepad2 size={14} />
                  <span>Practice in Interactive Studio</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
