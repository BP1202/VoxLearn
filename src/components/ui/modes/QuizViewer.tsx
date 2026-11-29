import { useState, useEffect, useRef } from 'react';
import {
  Trophy,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Lightbulb,
  Brain,
} from 'lucide-react';
import type { QuizData } from '../../../types/schemas';
import './QuizViewer.css';

interface QuizViewerProps {
  quiz: QuizData;
  topic?: string;
}

// SVG Arc Score Ring
function ScoreRing({
  correct,
  total,
  size = 90,
  large = false,
}: {
  correct: number;
  total: number;
  size?: number;
  large?: boolean;
}) {
  const radius = size / 2 - 8;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? correct / total : 0;
  const offset = circumference - pct * circumference;
  const cx = size / 2;
  const cy = size / 2;

  return (
    <svg
      width={size}
      height={size}
      className={`score-ring-svg${large ? ' score-ring-large' : ''}`}
      aria-label={`Score: ${correct} of ${total}`}
    >
      {/* Background track */}
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.15)"
        strokeWidth={large ? 10 : 7}
      />
      {/* Animated arc */}
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke="url(#arcGrad)"
        strokeWidth={large ? 10 : 7}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${cx} ${cy})`}
        className="score-arc"
      />
      <defs>
        <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <text
        x={cx}
        y={cy - 4}
        textAnchor="middle"
        dominantBaseline="middle"
        className="score-ring-num"
        fontSize={large ? 32 : 18}
        fontWeight="800"
        fill="white"
      >
        {correct}
      </text>
      <text
        x={cx}
        y={cy + (large ? 18 : 11)}
        textAnchor="middle"
        dominantBaseline="middle"
        className="score-ring-denom"
        fontSize={large ? 13 : 9}
        fill="rgba(255,255,255,0.65)"
        fontWeight="600"
      >
        of {total}
      </text>
    </svg>
  );
}

// Confetti particles for celebration
function Confetti() {
  const colors = [
    '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#60a5fa',
    '#fb923c', '#4ade80', '#e879f9',
  ];
  return (
    <div className="confetti-container" aria-hidden="true">
      {Array.from({ length: 24 }).map((_, i) => (
        <div
          key={i}
          className="confetti-piece"
          style={{
            left: `${(i / 24) * 100 + Math.sin(i) * 3}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i * 0.13) % 2}s`,
            animationDuration: `${1.8 + (i % 5) * 0.3}s`,
            width: `${6 + (i % 4) * 3}px`,
            height: `${8 + (i % 3) * 4}px`,
            borderRadius: i % 3 === 0 ? '50%' : '2px',
            transform: `rotate(${i * 23}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function gradeInfo(pct: number): { label: string; className: string } {
  if (pct >= 90) return { label: 'Mastery Achieved! 🏆', className: 'grade-gold' };
  if (pct >= 70) return { label: 'Strong Understanding! ⭐', className: 'grade-silver' };
  if (pct >= 50) return { label: 'Good Progress! 📚', className: 'grade-teal' };
  return { label: 'Keep Practicing! 💪', className: 'grade-amber' };
}

const LETTER_COLORS = ['indigo', 'violet', 'teal', 'amber'];

export function QuizViewer({ quiz, topic }: QuizViewerProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [streak, setStreak] = useState(0);
  const [streakBump, setStreakBump] = useState(false);
  const [trophyAnim, setTrophyAnim] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const questions = quiz.questions;
  const totalQuestions = questions.length;
  const currentQ = questions[activeQuestionIndex] || questions[0];

  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.entries(answers).filter(
    ([qIdx, optIdx]) => questions[Number(qIdx)]?.correctIndex === optIdx
  ).length;

  const isCompleted = answeredCount === totalQuestions;
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  // Show celebration screen after all answered
  useEffect(() => {
    if (isCompleted) {
      const t = setTimeout(() => setShowCelebration(true), 400);
      return () => clearTimeout(t);
    } else {
      setShowCelebration(false);
    }
  }, [isCompleted]);

  function handleSelectOption(qIndex: number, optIndex: number) {
    if (answers[qIndex] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [qIndex]: optIndex }));
    const isCorrect = optIndex === questions[qIndex].correctIndex;
    if (isCorrect) {
      setStreak((s) => s + 1);
      setStreakBump(true);
      setTimeout(() => setStreakBump(false), 600);
    } else {
      setStreak(0);
    }
    setTrophyAnim(true);
    setTimeout(() => setTrophyAnim(false), 700);
  }

  function handleReset() {
    setAnswers({});
    setActiveQuestionIndex(0);
    setStreak(0);
    setShowCelebration(false);
    topRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleReviewAnswers() {
    setShowCelebration(false);
    setActiveQuestionIndex(0);
    topRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  const grade = gradeInfo(scorePercent);
  const selectedOpt = answers[activeQuestionIndex];
  const isCurrentAnswered = selectedOpt !== undefined;
  const isCurrentCorrect = selectedOpt === currentQ?.correctIndex;

  const ghostNum = String(activeQuestionIndex + 1).padStart(2, '0');

  return (
    <div className="quiz-experience" aria-label="Interactive Assessment Arena" ref={topRef}>

      {/* ══════════════════════════════════════════
          1. EPIC ARENA HEADER
      ══════════════════════════════════════════ */}
      <div className="quiz-arena-header">
        {/* Left: Trophy */}
        <div className="arena-left">
          <div className={`arena-trophy${trophyAnim ? ' trophy-spin' : ''}`}>
            <Trophy size={28} />
          </div>
          <div className="arena-title-group">
            <span className="arena-kicker">Active Recall Challenge</span>
            <h3 className="arena-title">Knowledge Arena</h3>
          </div>
        </div>

        {/* Center: Score Arc Ring */}
        <div className="arena-center">
          <ScoreRing correct={correctCount} total={totalQuestions} size={90} />
        </div>

        {/* Right: Streak Badge */}
        <div className="arena-right">
          <div className={`streak-badge${streakBump ? ' streak-bump' : ''}`}>
            <span className="streak-fire">🔥</span>
            <span className="streak-label">Streak</span>
            <span className="streak-num">{streak}</span>
          </div>
          <div className="arena-progress-pill">
            <span>{answeredCount}</span>
            <span className="progress-sep">/</span>
            <span>{totalQuestions}</span>
            <span className="progress-label">done</span>
          </div>
        </div>

        {/* Bottom: Navigation Dots */}
        <div className="arena-nav-dots">
          {questions.map((_, idx) => {
            const isAnswered = answers[idx] !== undefined;
            const isCorrect = isAnswered && answers[idx] === questions[idx].correctIndex;
            const isActive = idx === activeQuestionIndex;
            let dotClass = 'arena-dot';
            if (isActive) dotClass += ' dot-active';
            else if (isAnswered) dotClass += isCorrect ? ' dot-correct' : ' dot-wrong';
            return (
              <button
                key={idx}
                className={dotClass}
                onClick={() => setActiveQuestionIndex(idx)}
                aria-label={`Question ${idx + 1}`}
                title={`Q${idx + 1}`}
              >
                {isAnswered ? (
                  isCorrect ? <CheckCircle2 size={11} /> : <XCircle size={11} />
                ) : (
                  <span className="dot-num">{idx + 1}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ══════════════════════════════════════════
          2. QUESTION CARD
      ══════════════════════════════════════════ */}
      {currentQ && !showCelebration && (
        <div className="quiz-question-card" key={activeQuestionIndex}>

          {/* Ghost numeral watermark */}
          <div className="q-ghost-num" aria-hidden="true">{ghostNum}</div>

          <div className="quiz-q-header">
            <div className="q-meta-row">
              <span className="q-number-tag">
                Question {activeQuestionIndex + 1} <span className="q-of">of {totalQuestions}</span>
              </span>
              {currentQ.difficulty && (
                <span className={`q-diff-badge diff-${currentQ.difficulty.toLowerCase()}`}>
                  {currentQ.difficulty}
                </span>
              )}
            </div>
            <h3 className="q-prompt">{currentQ.question}</h3>
          </div>

          {/* ── Options Grid 2×2 ── */}
          <div className="quiz-options-grid">
            {currentQ.options.map((optionText: string, optIdx: number) => {
              const isThisSelected = selectedOpt === optIdx;
              const isThisCorrect = optIdx === currentQ.correctIndex;
              const letter = String.fromCharCode(65 + optIdx);
              const colorKey = LETTER_COLORS[optIdx % LETTER_COLORS.length];

              let tileClass = `quiz-option-tile letter-${colorKey}`;
              if (isCurrentAnswered) {
                if (isThisCorrect) tileClass += ' tile-correct';
                else if (isThisSelected) tileClass += ' tile-incorrect';
                else tileClass += ' tile-faded';
              }

              return (
                <button
                  key={optIdx}
                  className={tileClass}
                  disabled={isCurrentAnswered}
                  onClick={() => handleSelectOption(activeQuestionIndex, optIdx)}
                  aria-pressed={isThisSelected}
                >
                  <div className={`option-letter-circle letter-circle-${colorKey}`}>
                    {letter}
                  </div>
                  <span className="option-tile-text">{optionText}</span>
                  {isCurrentAnswered && isThisCorrect && (
                    <CheckCircle2 size={20} className="tile-feedback-icon icon-correct" />
                  )}
                  {isCurrentAnswered && isThisSelected && !isThisCorrect && (
                    <XCircle size={20} className="tile-feedback-icon icon-incorrect" />
                  )}
                </button>
              );
            })}
          </div>

          {/* ── Explanation Insight Panel ── */}
          {isCurrentAnswered && (
            <div className={`insight-panel${isCurrentCorrect ? ' insight-correct' : ' insight-wrong'}`}>
              <div className="insight-icon-col">
                {isCurrentCorrect ? (
                  <Lightbulb size={22} className="insight-icon" />
                ) : (
                  <Brain size={22} className="insight-icon" />
                )}
              </div>
              <div className="insight-body">
                <div className="insight-heading">
                  {isCurrentCorrect ? 'Brilliant!' : "Here's why:"}
                </div>
                {!isCurrentCorrect && (
                  <div className="insight-correct-answer">
                    ✓ Correct answer: <strong>{currentQ.options[currentQ.correctIndex]}</strong>
                  </div>
                )}
                <p className="insight-explanation">{currentQ.explanation}</p>
              </div>
            </div>
          )}

          {/* ── Nav Footer ── */}
          <div className="quiz-nav-footer">
            <button
              className="btn btn-secondary nav-btn"
              onClick={() => setActiveQuestionIndex((p) => Math.max(0, p - 1))}
              disabled={activeQuestionIndex === 0}
            >
              ← Previous
            </button>

            {activeQuestionIndex < totalQuestions - 1 ? (
              <button
                className="btn btn-primary nav-btn"
                onClick={() => setActiveQuestionIndex((p) => p + 1)}
              >
                Next →
              </button>
            ) : isCompleted ? (
              <button className="btn btn-primary nav-btn celebration-pulse" onClick={() => setShowCelebration(true)}>
                See Results 🏆
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════
          5. FINAL CELEBRATION SCREEN
      ══════════════════════════════════════════ */}
      {showCelebration && isCompleted && (
        <div className="celebration-screen">
          <Confetti />
          <div className="celebration-body">
            <ScoreRing correct={correctCount} total={totalQuestions} size={180} large />

            <div className={`grade-label ${grade.className}`}>{grade.label}</div>

            <div className="celebration-score-text">
              You scored <strong>{scorePercent}%</strong> — {correctCount} of {totalQuestions} correct
            </div>

            {quiz.scoreGuidance && (
              <p className="celebration-guidance">{quiz.scoreGuidance}</p>
            )}

            {topic && (
              <p className="celebration-topic">Topic: <em>{topic}</em></p>
            )}

            <div className="celebration-actions">
              <button className="btn btn-primary celebration-btn review-btn" onClick={handleReviewAnswers}>
                📖 Review Answers
              </button>
              <button className="btn btn-secondary celebration-btn" onClick={handleReset}>
                <RotateCcw size={15} /> Retake Quiz
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
