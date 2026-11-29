import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonSection, SpeakableSegment } from '../lib/lessonContentAdapter';
import {
  isSpeechSynthesisSupported,
  pickPreferredFemaleVoice,
  resolveSpeechLang,
  stopSpeaking,
} from '../lib/voiceService';

export type VoiceoverStatus = 'idle' | 'blocked' | 'playing' | 'paused' | 'ended';

interface UseLessonVoiceoverOptions {
  segments: SpeakableSegment[];
  sections: LessonSection[];
  language: string;
  autoStart?: boolean;
}

export function useLessonVoiceover({
  segments,
  sections,
  language,
  autoStart = false,
}: UseLessonVoiceoverOptions) {
  const [status, setStatus] = useState<VoiceoverStatus>('idle');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [rate, setRateState] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);

  const sessionTokenRef = useRef(0);
  const rateRef = useRef(rate);
  const mutedRef = useRef(isMuted);
  const segmentsRef = useRef(segments);
  const currentIndexRef = useRef(currentIndex);
  const speakAtIndexRef = useRef<(idx: number, isAutoAttempt?: boolean) => void>(() => {});

  useEffect(() => {
    rateRef.current = rate;
    mutedRef.current = isMuted;
    segmentsRef.current = segments;
    currentIndexRef.current = currentIndex;
  }, [rate, isMuted, segments, currentIndex]);

  const supported = isSpeechSynthesisSupported();
  const currentSegment = segments[currentIndex] ?? null;

  const speakAtIndex = useCallback(
    (idx: number, isAutoAttempt = false) => {
      const list = segmentsRef.current;
      if (!supported || list.length === 0) return;

      const bounded = Math.max(0, Math.min(idx, list.length - 1));
      setCurrentIndex(bounded);
      currentIndexRef.current = bounded;

      // Cancel any active speech before starting new utterance
      sessionTokenRef.current += 1;
      const myToken = sessionTokenRef.current;
      stopSpeaking();

      if (mutedRef.current) {
        // Preserve reading position silently when muted
        setStatus('paused');
        return;
      }

      const seg = list[bounded];
      if (!seg) return;

      try {
        const utterance = new SpeechSynthesisUtterance(seg.speakableText);
        const langCode = resolveSpeechLang(seg.speakableText, language);
        utterance.lang = langCode;
        const voice = pickPreferredFemaleVoice(langCode);
        if (voice) utterance.voice = voice;
        utterance.pitch = 1.05;
        utterance.rate = rateRef.current;

        utterance.onstart = () => {
          if (sessionTokenRef.current !== myToken) return;
          setStatus('playing');
        };

        utterance.onend = () => {
          if (sessionTokenRef.current !== myToken) return;
          const nextIdx = bounded + 1;
          if (nextIdx < segmentsRef.current.length) {
            speakAtIndexRef.current(nextIdx, false);
          } else {
            setStatus('ended');
          }
        };

        utterance.onerror = (event) => {
          if (sessionTokenRef.current !== myToken) return;
          if (event.error === 'not-allowed' || (isAutoAttempt && event.error === 'interrupted')) {
            setStatus('blocked');
          } else if (event.error !== 'canceled') {
            setStatus('idle');
          }
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        setStatus(isAutoAttempt ? 'blocked' : 'idle');
      }
    },
    [language, supported]
  );

  useEffect(() => {
    speakAtIndexRef.current = speakAtIndex;
  }, [speakAtIndex]);

  // Stop speech cleanly on unmount or when lesson segments reset
  useEffect(() => {
    const token = ++sessionTokenRef.current;
    stopSpeaking();

    let startTimer: number | undefined;
    if (autoStart && supported && segments.length > 0 && !mutedRef.current) {
      startTimer = window.setTimeout(() => {
        if (sessionTokenRef.current === token) {
          speakAtIndex(0, true);
        }
      }, 60);
    }

    return () => {
      if (startTimer !== undefined) window.clearTimeout(startTimer);
      sessionTokenRef.current += 1;
      stopSpeaking();
    };
    // Intentionally reset only when the lesson segment list identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segments]);

  const play = useCallback(() => {
    if (status === 'paused' && supported && window.speechSynthesis.paused) {
      try {
        window.speechSynthesis.resume();
        setStatus('playing');
        return;
      } catch {
        // Fall through to re-speak current segment
      }
    }
    const startIdx = status === 'ended' ? 0 : currentIndexRef.current;
    speakAtIndex(startIdx, false);
  }, [speakAtIndex, status, supported]);

  const pause = useCallback(() => {
    if (!supported) return;
    sessionTokenRef.current += 1;
    stopSpeaking();
    setStatus('paused');
  }, [supported]);

  const replay = useCallback(() => {
    speakAtIndex(0, false);
  }, [speakAtIndex]);

  const next = useCallback(() => {
    const nextIdx = Math.min(segmentsRef.current.length - 1, currentIndexRef.current + 1);
    speakAtIndex(nextIdx, false);
  }, [speakAtIndex]);

  const prev = useCallback(() => {
    const prevIdx = Math.max(0, currentIndexRef.current - 1);
    speakAtIndex(prevIdx, false);
  }, [speakAtIndex]);

  const jumpToSection = useCallback(
    (sectionId: string) => {
      const sec = sections.find((s) => s.sectionId === sectionId);
      if (!sec) return;
      speakAtIndex(sec.startIndex, false);
    },
    [sections, speakAtIndex]
  );

  const setRate = useCallback(
    (newRate: number) => {
      setRateState(newRate);
      rateRef.current = newRate;
      if (status === 'playing') {
        speakAtIndex(currentIndexRef.current, false);
      }
    },
    [speakAtIndex, status]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prevMuted) => {
      const nextMuted = !prevMuted;
      mutedRef.current = nextMuted;
      if (nextMuted) {
        sessionTokenRef.current += 1;
        stopSpeaking();
        if (status === 'playing') setStatus('paused');
      } else if (status === 'paused') {
        speakAtIndex(currentIndexRef.current, false);
      }
      return nextMuted;
    });
  }, [speakAtIndex, status]);

  return {
    supported,
    status,
    currentIndex,
    currentSegment,
    totalSegments: segments.length,
    rate,
    isMuted,
    play,
    pause,
    replay,
    next,
    prev,
    jumpToSection,
    setRate,
    toggleMute,
  };
}
