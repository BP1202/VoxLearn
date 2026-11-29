import { useState, useEffect, useRef } from 'react';
import {
  ListOrdered,
  CheckCircle2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Shield,
  FlaskConical,
} from 'lucide-react';
import type { TutorialData, TutorialStep } from '../../../types/schemas';
import './TutorialViewer.css';

interface TutorialViewerProps {
  tutorial: TutorialData;
}

// 5-colour cycling palette for step domain labels
const STEP_COLORS = [
  { bg: '#ede9fe', text: '#6d28d9', border: '#c4b5fd' },
  { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' },
  { bg: '#d1fae5', text: '#065f46', border: '#6ee7b7' },
  { bg: '#fef3c7', text: '#92400e', border: '#fcd34d' },
  { bg: '#fce7f3', text: '#9d174d', border: '#f9a8d4' },
];

export function TutorialViewer({ tutorial }: TutorialViewerProps) {
  // Checkbox state for prerequisites
  const [checkedPrereqs, setCheckedPrereqs] = useState<Record<number, boolean>>({});
  // Track completed steps
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  // Track expanded steps
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({
    0: true, // First step expanded by default
  });
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Flash animation tracking for step nodes
  const [flashingStep, setFlashingStep] = useState<number | null>(null);
  // Toast visibility per step
  const [toastStep, setToastStep] = useState<number | null>(null);

  // Refs for auto-collapse timers
  const collapseTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const steps = tutorial.steps;
  const totalSteps = steps.length;
  const completedCount = Object.values(completedSteps).filter(Boolean).length;

  const prereqs = tutorial.prerequisites ?? [];
  const totalPrereqs = prereqs.length;
  const checkedPrereqCount = Object.values(checkedPrereqs).filter(Boolean).length;
  const allPrereqsDone = totalPrereqs > 0 && checkedPrereqCount === totalPrereqs;

  function togglePrereq(idx: number) {
    setCheckedPrereqs((prev) => ({ ...prev, [idx]: !prev[idx] }));
  }

  function toggleStepCompletion(idx: number) {
    const willBeComplete = !completedSteps[idx];
    setCompletedSteps((prev) => ({ ...prev, [idx]: willBeComplete }));

    if (willBeComplete) {
      // Flash node
      setFlashingStep(idx);
      setTimeout(() => setFlashingStep(null), 600);

      // Toast badge
      setToastStep(idx);
      setTimeout(() => setToastStep(null), 1500);

      // Auto-collapse after 500 ms
      collapseTimers.current[idx] = setTimeout(() => {
        setExpandedSteps((prev) => ({ ...prev, [idx]: false }));
      }, 500);
    } else {
      // Undo — cancel any pending collapse
      clearTimeout(collapseTimers.current[idx]);
    }
  }

  function toggleExpand(idx: number) {
    setExpandedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  }

  function copyExample(text: string, idx: number) {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  }

  // Clean up timers on unmount
  useEffect(() => {
    const timers = collapseTimers.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="tutorial-experience" aria-label="Interactive Tutorial Lab">

      {/* ═══════════════════════════════════════════════════════
          1. LAB WORKBENCH HEADER
         ═══════════════════════════════════════════════════════ */}
      <div className="lab-workbench-header">
        {/* Left — animated beaker */}
        <div className="lab-beaker-wrap" aria-hidden="true">
          <div className="lab-beaker">
            <div className="beaker-body">
              <div className="beaker-liquid" style={{ height: `${Math.round((completedCount / Math.max(totalSteps, 1)) * 72)}%` }} />
              <div className="beaker-bubbles">
                <span className="bubble b1" />
                <span className="bubble b2" />
                <span className="bubble b3" />
              </div>
            </div>
            <div className="beaker-neck" />
            <div className="beaker-top" />
          </div>
          <FlaskConical size={14} className="beaker-icon-label" />
        </div>

        {/* Center — segmented progress */}
        <div className="lab-progress-center">
          <span className="lab-progress-title">Lab Progress</span>
          <div className="lab-seg-bar" role="progressbar" aria-valuenow={completedCount} aria-valuemax={totalSteps}>
            {steps.map((_: TutorialStep, i: number) => (
              <div
                key={i}
                className={`lab-seg ${Boolean(completedSteps[i]) ? 'done' : ''}`}
                title={`Step ${i + 1}${Boolean(completedSteps[i]) ? ' — complete' : ''}`}
              />
            ))}
          </div>

          {/* Prerequisites chip strip */}
          {prereqs.length > 0 && (
            <div className="prereq-chip-strip">
              {prereqs.map((p: string, idx: number) => {
                const isChecked = Boolean(checkedPrereqs[idx]);
                return (
                  <button
                    key={idx}
                    className={`prereq-chip ${isChecked ? 'ready' : ''}`}
                    onClick={() => togglePrereq(idx)}
                    title={p}
                  >
                    {isChecked ? '✓ ' : ''}{p.length > 22 ? p.slice(0, 22) + '…' : p}
                  </button>
                );
              })}
            </div>
          )}

          {allPrereqsDone && (
            <div className="ready-banner">
              <span>🚀 Ready to Begin!</span>
            </div>
          )}
        </div>

        {/* Right — digital readout */}
        <div className="lab-readout">
          <div className="lab-readout-inner">
            <span className="readout-num">{completedCount}</span>
            <span className="readout-sep">/</span>
            <span className="readout-num">{totalSteps}</span>
          </div>
          <span className="readout-label">Steps Complete</span>

          {/* Lab Readiness ring */}
          {prereqs.length > 0 && (
            <div className="readiness-ring-wrap" title={`${checkedPrereqCount}/${totalPrereqs} prerequisites ready`}>
              <svg className="readiness-ring" viewBox="0 0 36 36" width="36" height="36">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#334155" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15.9"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3"
                  strokeDasharray={`${(checkedPrereqCount / Math.max(totalPrereqs, 1)) * 100} 100`}
                  strokeLinecap="round"
                  strokeDashoffset="25"
                  className="readiness-arc"
                />
              </svg>
              <span className="readiness-pct">{Math.round((checkedPrereqCount / Math.max(totalPrereqs, 1)) * 100)}%</span>
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
          2. TIMELINE + STEPS
         ═══════════════════════════════════════════════════════ */}
      <div className="tutorial-timeline-container">
        {/* Vertical connector line */}
        <div className="timeline-rail">
          <div
            className="timeline-rail-fill"
            style={{ height: `${Math.round((completedCount / Math.max(totalSteps, 1)) * 100)}%` }}
          />
        </div>

        <div className="tutorial-steps-list">
          {steps.map((st: TutorialStep, idx: number) => {
            const isCompleted = Boolean(completedSteps[idx]);
            const isExpanded = Boolean(expandedSteps[idx]);
            const isFlashing = flashingStep === idx;
            const showToast = toastStep === idx;
            const stepColor = STEP_COLORS[idx % STEP_COLORS.length];

            let nodeClass = 'timeline-node';
            if (isCompleted) nodeClass += ' node-done';
            else if (isExpanded) nodeClass += ' node-active';
            if (isFlashing) nodeClass += ' node-flash';

            return (
              <div key={st.stepNumber} className="timeline-row">
                {/* Node */}
                <div className={nodeClass}>
                  {isCompleted ? (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M2.5 7L5.5 10L11.5 4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span className="node-num">{st.stepNumber}</span>
                  )}
                  {isExpanded && !isCompleted && <span className="node-glow-ring" aria-hidden="true" />}
                  {showToast && (
                    <div className="step-complete-toast">✓ Step Complete!</div>
                  )}
                </div>

                {/* Step card */}
                <div
                  className={`tutorial-step-card ${isCompleted ? 'completed' : ''} ${isExpanded ? 'expanded' : ''}`}
                >
                  {/* Station header */}
                  <div className="step-card-header" onClick={() => toggleExpand(idx)}>
                    <div className="step-header-text">
                      <div className="step-header-top">
                        <span className="step-kicker">Step {st.stepNumber}</span>
                        <span
                          className="step-domain-tag"
                          style={{ background: stepColor.bg, color: stepColor.text, border: `1px solid ${stepColor.border}` }}
                        >
                          Station {String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                      <h4 className="step-title">{st.title}</h4>
                    </div>

                    <div className="step-header-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        className={`mark-done-btn ${isCompleted ? 'done' : ''}`}
                        onClick={() => toggleStepCompletion(idx)}
                        title={isCompleted ? 'Mark step incomplete' : 'Mark step complete'}
                      >
                        <CheckCircle2 size={15} />
                        <span>{isCompleted ? 'Completed' : 'Mark Done'}</span>
                      </button>

                      <button
                        className="expand-btn"
                        onClick={() => toggleExpand(idx)}
                        aria-label={isExpanded ? 'Collapse step' : 'Expand step'}
                      >
                        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* Station body */}
                  {isExpanded && (
                    <div className="step-body">
                      {/* Explanation with colored left border */}
                      <p
                        className="step-explanation"
                        style={{ borderLeftColor: stepColor.border }}
                      >
                        {st.explanation}
                      </p>

                      {/* Terminal / Lab window for example */}
                      {st.example && (
                        <div className="terminal-window">
                          {/* Title bar */}
                          <div className="terminal-titlebar">
                            <span className="term-dot dot-red" />
                            <span className="term-dot dot-yellow" />
                            <span className="term-dot dot-green" />
                            <span className="terminal-filename">example.sh</span>
                            <button
                              className="copy-btn"
                              onClick={() => copyExample(st.example!, idx)}
                            >
                              {copiedIndex === idx ? <Check size={13} /> : <Copy size={13} />}
                              <span>{copiedIndex === idx ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                          {/* Code area */}
                          <div className="terminal-body">
                            <pre className="terminal-pre">
                              <code>{st.example}</code>
                            </pre>
                            <span className="terminal-cursor" aria-hidden="true">▌</span>
                          </div>
                        </div>
                      )}

                      {/* Common Mistakes — Danger Zone + Best Practice */}
                      {st.commonMistakes && (
                        <div className="mistake-zone-wrap">
                          <div className="danger-zone-card">
                            <div className="danger-zone-header">
                              <AlertTriangle size={16} className="danger-icon" />
                              <span className="danger-zone-title">Danger Zone — Common Mistake</span>
                            </div>
                            <p className="danger-zone-text">{st.commonMistakes}</p>
                          </div>
                          <div className="best-practice-card">
                            <div className="best-practice-header">
                              <Shield size={16} className="bp-icon" />
                              <span className="bp-title">Best Practice</span>
                            </div>
                            <p className="bp-text">Follow the step sequence and verify prerequisites before moving forward.</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
          Legacy progress bar — hidden, kept for unused imports guard
         ═══════════════════════════════════════════════════════ */}
      {false && <ListOrdered size={0} />}
    </div>
  );
}
