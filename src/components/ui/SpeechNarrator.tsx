import { useState, useEffect } from 'react';
import { Volume2, VolumeX, Play, Pause } from 'lucide-react';
import { pickPreferredFemaleVoice, resolveSpeechLang } from '../../lib/voiceService';
import './SpeechNarrator.css';

interface SpeechNarratorProps {
  text: string;
  label?: string;
  rate?: number;
  autoPlay?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export function SpeechNarrator({
  text,
  label = 'Listen',
  rate = 1.0,
  autoPlay = false,
  onStart,
  onEnd,
  onError,
}: SpeechNarratorProps) {
  const [isSupported, setIsSupported] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setIsSupported(true);
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Cancel speaking whenever text changes (scene switch)
  useEffect(() => {
    if (isSupported && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      setIsPaused(false);
    }
  }, [text, isSupported]);

  // Handle autoPlay when enabled (e.g. during cinematic reel playback)
  useEffect(() => {
    if (!isSupported || !autoPlay || !text || text.trim() === '') return;

    // Brief timeout to let previous cancel settle cleanly
    const timer = setTimeout(() => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const langCode = resolveSpeechLang(text);
        utterance.lang = langCode;
        const femaleVoice = pickPreferredFemaleVoice(langCode);
        if (femaleVoice) utterance.voice = femaleVoice;
        utterance.pitch = 1.06;
        utterance.rate = rate;

        utterance.onstart = () => {
          setIsPlaying(true);
          setIsPaused(false);
          onStart?.();
        };

        utterance.onend = () => {
          setIsPlaying(false);
          setIsPaused(false);
          onEnd?.();
        };

        utterance.onerror = () => {
          setIsPlaying(false);
          setIsPaused(false);
          onError?.();
        };

        window.speechSynthesis.speak(utterance);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [text, autoPlay, isSupported, rate]);

  // If autoPlay is turned off while speaking, stop speaking
  useEffect(() => {
    if (!autoPlay && isPlaying && isSupported && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      setIsPaused(false);
    }
  }, [autoPlay, isSupported]);

  if (!isSupported || !text || text.trim() === '') {
    return null;
  }

  function handleTogglePlay() {
    if (!window.speechSynthesis) return;

    if (isPlaying) {
      if (isPaused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsPaused(true);
      }
    } else {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const langCode = resolveSpeechLang(text);
      utterance.lang = langCode;
      const femaleVoice = pickPreferredFemaleVoice(langCode);
      if (femaleVoice) utterance.voice = femaleVoice;
      utterance.pitch = 1.06;
      utterance.rate = rate;

      utterance.onstart = () => {
        setIsPlaying(true);
        setIsPaused(false);
        onStart?.();
      };

      utterance.onend = () => {
        setIsPlaying(false);
        setIsPaused(false);
        onEnd?.();
      };

      utterance.onerror = () => {
        setIsPlaying(false);
        setIsPaused(false);
        onError?.();
      };

      window.speechSynthesis.speak(utterance);
    }
  }

  function handleStop() {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsPaused(false);
    onEnd?.();
  }

  return (
    <div className={`speech-narrator-pill ${isPlaying ? 'speaking' : ''}`}>
      <button
        className="narrator-toggle-btn"
        onClick={handleTogglePlay}
        title={isPlaying ? (isPaused ? 'Resume narration' : 'Pause narration') : 'Listen to narration'}
        aria-label={isPlaying ? (isPaused ? 'Resume narration' : 'Pause narration') : 'Listen to narration'}
      >
        {isPlaying ? (
          isPaused ? (
            <Play size={14} className="narrator-icon" />
          ) : (
            <Pause size={14} className="narrator-icon" />
          )
        ) : (
          <Volume2 size={14} className="narrator-icon" />
        )}
        <span className="narrator-label">
          {isPlaying ? (isPaused ? 'Paused' : 'Listening...') : label}
        </span>
      </button>

      {isPlaying && (
        <>
          <div className="audio-wave" aria-hidden="true">
            <span className="wave-bar" />
            <span className="wave-bar" />
            <span className="wave-bar" />
          </div>

          <button
            className="narrator-stop-btn"
            onClick={handleStop}
            title="Stop narration"
            aria-label="Stop narration"
          >
            <VolumeX size={13} />
          </button>
        </>
      )}
    </div>
  );
}
