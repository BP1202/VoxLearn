import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Minimize2,
  Presentation,
  Volume2,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { speakTextWithLanguage } from '../../lib/voiceService';
import type { GeneratedExperience } from '../../types/schemas';

interface SlideItem {
  kicker: string;
  title: string;
  body: string;
  bullets?: string[];
  callout?: string;
}

interface LessonSlideDeckProps {
  experience: GeneratedExperience;
  quickNotes: string[];
  onClose: () => void;
}

function buildSlides(
  experience: GeneratedExperience,
  quickNotes: string[]
): SlideItem[] {
  const slides: SlideItem[] = [
    {
      kicker: experience.mode.toUpperCase(),
      title: experience.title,
      body: experience.introduction,
    },
  ];

  if (experience.story) {
    for (const ch of experience.story.chapters) {
      slides.push({
        kicker: `Chapter ${ch.chapterNumber}`,
        title: ch.title,
        body: ch.content,
        bullets: ch.conceptsExplained,
        callout: ch.realWorldBridge?.whyItMatters
          ? `Real-world connection: ${ch.realWorldBridge.whyItMatters}`
          : undefined,
      });
    }
  } else if (experience.storyboard) {
    for (const sc of experience.storyboard.scenes) {
      slides.push({
        kicker: `Scene ${sc.sceneNumber}`,
        title: sc.title,
        body: sc.narration,
        callout: sc.learningConcept,
      });
    }
  } else if (experience.tutorial) {
    for (const st of experience.tutorial.steps) {
      slides.push({
        kicker: `Step ${st.stepNumber}`,
        title: st.title,
        body: st.explanation,
        callout: st.example ? `Example: ${st.example}` : undefined,
      });
    }
  } else if (experience.memoryPalace) {
    for (const loc of experience.memoryPalace.locations) {
      slides.push({
        kicker: 'Memory Location',
        title: loc.locationName,
        body: `${loc.concept} — ${loc.memoryAssociation}`,
        callout: loc.recallCue,
      });
    }
  } else if (experience.simulation) {
    for (const stage of experience.simulation.stages) {
      slides.push({
        kicker: `Stage ${stage.stageNumber}`,
        title: stage.prompt,
        body: stage.choices.map((c) => `• ${c.text}`).join('\n'),
      });
    }
  } else if (experience.quiz) {
    for (const [idx, q] of experience.quiz.questions.entries()) {
      slides.push({
        kicker: `Question ${idx + 1}`,
        title: q.question,
        body: q.explanation,
        bullets: q.options,
      });
    }
  }

  slides.push({
    kicker: 'Summary & Takeaways',
    title: 'Quick Notes & Key Takeaways',
    body: 'Review these core points before practicing in the Mastery Arena.',
    bullets:
      quickNotes.length > 0 ? quickNotes : experience.keyTakeaways,
  });

  return slides;
}

export function LessonSlideDeck({
  experience,
  quickNotes,
  onClose,
}: LessonSlideDeckProps) {
  const { speechRate } = useAccessibility();
  const slides = useMemo(
    () => buildSlides(experience, quickNotes),
    [experience, quickNotes]
  );
  const [index, setIndex] = useState(0);
  const cancelSpeechRef = useRef<(() => void) | null>(null);

  const current = slides[Math.min(index, slides.length - 1)];
  const progressPct = Math.round(((index + 1) / slides.length) * 100);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setIndex((i) => Math.min(slides.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cancelSpeechRef.current?.();
    };
  }, [onClose, slides.length]);

  function handleSpeakSlide() {
    cancelSpeechRef.current?.();
    const spoken = `${current.title}. ${current.body}${
      current.bullets?.length ? `. ${current.bullets.join('. ')}` : ''
    }`;
    cancelSpeechRef.current = speakTextWithLanguage(spoken, {
      language: experience.language,
      rate: speechRate,
    });
  }

  return (
    <div
      className="ppt-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Lesson Slide Presentation"
    >
      <header className="ppt-topbar">
        <div className="ppt-brand">
          <Presentation size={16} />
          <span>{experience.title}</span>
        </div>

        <div className="ppt-top-actions">
          <span className="ppt-counter">
            Slide {index + 1} / {slides.length}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSpeakSlide}
          >
            <Volume2 size={14} /> Listen
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
          >
            <Minimize2 size={14} /> Exit Slides
          </button>
        </div>
      </header>

      <main className="ppt-stage">
        <article key={index} className="ppt-slide-card">
          <span className="ppt-kicker">{current.kicker}</span>
          <h1 className="ppt-title">{current.title}</h1>
          <p className="ppt-body">{current.body}</p>

          {current.bullets && current.bullets.length > 0 && (
            <ul className="ppt-bullets">
              {current.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}

          {current.callout && (
            <div className="ppt-callout">{current.callout}</div>
          )}
        </article>
      </main>

      <footer className="ppt-footer">
        <div className="ppt-progress-track" aria-hidden="true">
          <div className="ppt-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div className="ppt-nav-row">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <div className="ppt-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`ppt-dot ${i === index ? 'active' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
              />
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={index === slides.length - 1}
            onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      </footer>
    </div>
  );
}
