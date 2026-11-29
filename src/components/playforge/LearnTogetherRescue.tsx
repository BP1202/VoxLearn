import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Compass,
  HeartHandshake,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { speakTextWithLanguage } from '../../lib/voiceService';

export interface RescueConceptItem {
  concept: string;
  whatSlipped: string;
  coreTruth: string;
}

interface LearnTogetherRescueProps {
  topic: string;
  language: string;
  items: RescueConceptItem[];
  onReenterChallenge: () => void;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}

export function LearnTogetherRescue({
  topic,
  language,
  items,
  onReenterChallenge,
  onGoToLearn,
}: LearnTogetherRescueProps) {
  const { speechRate } = useAccessibility();
  const [stepIdx, setStepIdx] = useState(0);
  const [confirmedIndices, setConfirmedIndices] = useState<number[]>([]);
  const cancelSpeechRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelSpeechRef.current?.();
    };
  }, []);

  const safeItems: RescueConceptItem[] =
    items.length > 0
      ? items
      : [
          {
            concept: topic,
            whatSlipped: 'A core concept in this challenge needs a quick reset.',
            coreTruth: `Review the key rules of ${topic}, then re-enter the challenge with fresh hearts.`,
          },
        ];

  const current = safeItems[Math.min(stepIdx, safeItems.length - 1)];
  const allConfirmed = confirmedIndices.length >= safeItems.length;
  const isCurrentConfirmed = confirmedIndices.includes(stepIdx);

  function handleSpeakCurrent() {
    cancelSpeechRef.current?.();
    cancelSpeechRef.current = speakTextWithLanguage(
      `${current.concept}. ${current.coreTruth}`,
      { language, rate: speechRate }
    );
  }

  function handleConfirmStep() {
    if (!confirmedIndices.includes(stepIdx)) {
      setConfirmedIndices((prev) => [...prev, stepIdx]);
    }
    if (stepIdx < safeItems.length - 1) {
      setStepIdx((i) => i + 1);
    }
  }

  return (
    <div className="pf-rescue-card" role="region" aria-label="Learn Together Concept Rescue">
      <div className="pf-rescue-header">
        <div className="pf-rescue-title-wrap">
          <span className="pf-rescue-badge">
            <HeartHandshake size={14} /> Learn Together · Concept Rescue
          </span>
          <h3>Let&apos;s master what slipped before we jump back in</h3>
          <p>
            Mistakes show us the exact spots to strengthen. Walk through{' '}
            {safeItems.length === 1 ? 'this concept' : `these ${safeItems.length} concepts`}{' '}
            together, then re-enter at full strength.
          </p>
        </div>
        <span className="pf-rescue-step-pill">
          {stepIdx + 1} / {safeItems.length}
        </span>
      </div>

      <div className="pf-rescue-concept-box">
        <div className="pf-rescue-concept-top">
          <span className="pf-rescue-concept-tag">
            <Compass size={13} /> {current.concept}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSpeakCurrent}
          >
            <Volume2 size={13} /> Listen
          </button>
        </div>

        <div className="pf-rescue-compare">
          <div className="pf-rescue-slip">
            <span className="pf-rescue-col-label">What Tripped Us Up</span>
            <p>{current.whatSlipped}</p>
          </div>
          <div className="pf-rescue-truth">
            <span className="pf-rescue-col-label">Core Principle to Remember</span>
            <p>{current.coreTruth}</p>
          </div>
        </div>

        <div className="pf-rescue-step-actions">
          {!isCurrentConfirmed ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleConfirmStep}
            >
              <CheckCircle2 size={14} />
              {stepIdx < safeItems.length - 1
                ? 'Got It — Next Concept'
                : 'Got It — Ready to Retry'}
            </button>
          ) : (
            <span className="pf-rescue-confirmed">
              <CheckCircle2 size={14} /> Concept Reviewed
            </span>
          )}

          {safeItems.length > 1 && (
            <div className="pf-rescue-dots" aria-label="Concept steps">
              {safeItems.map((item, idx) => (
                <button
                  key={item.concept + idx}
                  type="button"
                  className={`pf-rescue-dot ${idx === stepIdx ? 'active' : ''} ${
                    confirmedIndices.includes(idx) ? 'done' : ''
                  }`}
                  onClick={() => setStepIdx(idx)}
                  aria-label={`Review concept ${idx + 1}: ${item.concept}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="pf-rescue-footer">
        <button
          type="button"
          className={`btn ${allConfirmed ? 'btn-primary' : 'btn-secondary'}`}
          onClick={onReenterChallenge}
        >
          <RotateCcw size={14} />
          {allConfirmed ? 'Re-Enter Challenge at Full Strength' : 'Retry Challenge Now'}
        </button>

        {onGoToLearn && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              onGoToLearn(
                topic,
                safeItems.map((item) => item.concept)
              )
            }
          >
            <BookOpen size={14} />
            <ArrowLeft size={13} /> Go Back &amp; Learn Together
            <Sparkles size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

