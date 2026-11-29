/**
 * VoxLearn — VoicyTourContext
 *
 * Manages the interactive guided tour: step progression, automatic tab
 * navigation, spotlight bounding-box tracking, and offline SpeechSynthesis.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { NavSection } from '../types/index';
import { buildTourSteps, type TourStep } from '../lib/voicyTourSteps';
import {
  isSpeechSynthesisSupported,
  speakWithCallbacks,
  stopSpeaking,
} from '../lib/voiceService';

export type TourStatus = 'idle' | 'playing' | 'paused';
export type TourMode = 'current-tab' | 'full-app';

export interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface VoicyTourContextValue {
  status: TourStatus;
  tourMode: TourMode;
  steps: TourStep[];
  currentStepIndex: number;
  currentStep: TourStep | null;
  isMuted: boolean;
  isSpeaking: boolean;
  targetRect: SpotlightRect | null;
  startTabTour: () => void;
  startFullTour: () => void;
  pauseTour: () => void;
  resumeTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  stopTour: () => void;
  toggleMute: () => void;
}

const VoicyTourContext = createContext<VoicyTourContextValue | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export function useVoicyTour(): VoicyTourContextValue {
  const ctx = useContext(VoicyTourContext);
  if (!ctx) throw new Error('useVoicyTour must be used inside VoicyTourProvider');
  return ctx;
}

interface VoicyTourProviderProps {
  children: React.ReactNode;
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
}

export function VoicyTourProvider({
  children,
  activeSection,
  onNavigate,
}: VoicyTourProviderProps) {
  const [status, setStatus] = useState<TourStatus>('idle');
  const [tourMode, setTourMode] = useState<TourMode>('current-tab');
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);

  const advanceTimerRef = useRef<number | null>(null);
  const cancelSpeechRef = useRef<(() => void) | null>(null);
  const activeElRef = useRef<Element | null>(null);
  const activeSectionRef = useRef<NavSection>(activeSection);

  useEffect(() => {
    activeSectionRef.current = activeSection;
  }, [activeSection]);

  const currentStep = status !== 'idle' ? steps[currentStepIndex] ?? null : null;

  const clearTimersAndSpeech = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    cancelSpeechRef.current?.();
    cancelSpeechRef.current = null;
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  const stopTour = useCallback(() => {
    clearTimersAndSpeech();
    activeElRef.current = null;
    setTargetRect(null);
    setStatus('idle');
    setSteps([]);
    setCurrentStepIndex(0);
  }, [clearTimersAndSpeech]);

  const startTabTour = useCallback(() => {
    clearTimersAndSpeech();
    const list = buildTourSteps('current-tab', activeSectionRef.current);
    setTourMode('current-tab');
    setSteps(list);
    setCurrentStepIndex(0);
    setStatus('playing');
  }, [clearTimersAndSpeech]);

  const startFullTour = useCallback(() => {
    clearTimersAndSpeech();
    const list = buildTourSteps('full-app', activeSectionRef.current);
    setTourMode('full-app');
    setSteps(list);
    setCurrentStepIndex(0);
    setStatus('playing');
  }, [clearTimersAndSpeech]);

  const pauseTour = useCallback(() => {
    clearTimersAndSpeech();
    setStatus('paused');
  }, [clearTimersAndSpeech]);

  const resumeTour = useCallback(() => {
    setStatus('playing');
  }, []);

  const nextStep = useCallback(() => {
    clearTimersAndSpeech();
    setCurrentStepIndex((idx) => {
      if (idx + 1 >= steps.length) {
        // Tour finished
        setStatus('idle');
        setTargetRect(null);
        return 0;
      }
      return idx + 1;
    });
  }, [clearTimersAndSpeech, steps.length]);

  const prevStep = useCallback(() => {
    clearTimersAndSpeech();
    setCurrentStepIndex((idx) => Math.max(0, idx - 1));
  }, [clearTimersAndSpeech]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        cancelSpeechRef.current?.();
        stopSpeaking();
        setIsSpeaking(false);
      }
      return next;
    });
  }, []);

  // Measure target element rect smoothly on scroll & resize
  const updateRect = useCallback(() => {
    const el = activeElRef.current;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setTargetRect(null);
      return;
    }
    const pad = 8;
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    });
  }, []);

  useEffect(() => {
    if (status === 'idle') return;
    window.addEventListener('scroll', updateRect, true);
    window.addEventListener('resize', updateRect);
    return () => {
      window.removeEventListener('scroll', updateRect, true);
      window.removeEventListener('resize', updateRect);
    };
  }, [status, updateRect]);

  // Step runner: navigate if needed, locate & highlight element, speak, auto-advance
  useEffect(() => {
    if (status !== 'playing' || !currentStep) return;

    let cancelled = false;

    // 1. Navigate to target section if needed
    if (currentStep.section && currentStep.section !== activeSectionRef.current) {
      onNavigate(currentStep.section);
    }

    // 2. Locate target element (poll briefly for lazy-loaded routes)
    let attempts = 0;
    let safetyTimer: number | null = null;
    const syncTimers: number[] = [];

    const locateAndRun = () => {
      if (cancelled) return;
      setIsSpeaking(false);

      if (currentStep.selector) {
        const el = document.querySelector(currentStep.selector);
        if (!el && attempts < 12) {
          attempts += 1;
          advanceTimerRef.current = window.setTimeout(locateAndRun, 80);
          return;
        }
        if (el) {
          activeElRef.current = el;
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // Re-measure several times while smooth scroll settles so the spotlight lands accurately
          [80, 240, 450, 700].forEach((ms) => {
            syncTimers.push(
              window.setTimeout(() => {
                if (!cancelled) updateRect();
              }, ms)
            );
          });
        } else {
          // Element doesn't exist on this view — skip gracefully
          activeElRef.current = null;
          setTargetRect(null);
          nextStep();
          return;
        }
      } else {
        activeElRef.current = null;
        setTargetRect(null);
      }

      // 3. Speak narration or use muted timer
      const scheduleAdvance = (delayMs: number) => {
        if (cancelled) return;
        advanceTimerRef.current = window.setTimeout(() => {
          if (!cancelled) nextStep();
        }, delayMs);
      };

      if (!isMuted && isSpeechSynthesisSupported()) {
        // Wait until speech genuinely completes; never cut off mid-sentence
        const armSafety = (ms: number) => {
          if (safetyTimer !== null) window.clearTimeout(safetyTimer);
          safetyTimer = window.setTimeout(() => {
            if (cancelled) return;
            if (window.speechSynthesis?.speaking) {
              armSafety(1200);
              return;
            }
            setIsSpeaking(false);
            nextStep();
          }, ms);
        };
        armSafety(Math.max(9500, currentStep.narration.length * 120));

        cancelSpeechRef.current = speakWithCallbacks(
          currentStep.narration,
          'en-US',
          {
            onStart: () => {
              if (!cancelled) setIsSpeaking(true);
            },
            onEnd: () => {
              if (safetyTimer !== null) window.clearTimeout(safetyTimer);
              if (!cancelled) {
                setIsSpeaking(false);
                scheduleAdvance(800);
              }
            },
          }
        );
      } else {
        scheduleAdvance(4800);
      }
    };

    // Short initial delay so tab transitions settle
    advanceTimerRef.current = window.setTimeout(locateAndRun, 140);

    return () => {
      cancelled = true;
      if (safetyTimer !== null) window.clearTimeout(safetyTimer);
      syncTimers.forEach((t) => window.clearTimeout(t));
      clearTimersAndSpeech();
    };
  }, [
    status,
    currentStep,
    isMuted,
    onNavigate,
    updateRect,
    nextStep,
    clearTimersAndSpeech,
  ]);

  return (
    <VoicyTourContext.Provider
      value={{
        status,
        tourMode,
        steps,
        currentStepIndex,
        currentStep,
        isMuted,
        isSpeaking,
        targetRect,
        startTabTour,
        startFullTour,
        pauseTour,
        resumeTour,
        nextStep,
        prevStep,
        stopTour,
        toggleMute,
      }}
    >
      {children}
    </VoicyTourContext.Provider>
  );
}
