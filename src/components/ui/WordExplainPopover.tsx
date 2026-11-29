import { useState, useRef, useEffect } from 'react';
import {
  Bookmark,
  Check,
  Cloud,
  Cpu,
  Loader2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import {
  explainSelectedWord,
  type WordExplainResult,
} from '../../lib/wordExplainService';
import { saveVocabularyItem } from '../../lib/storage';
import {
  speakTextWithLanguage,
  stopCopilotSpeech,
} from '../../lib/voiceService';
import './WordExplainPopover.css';

interface WordExplainPopoverProps {
  children: React.ReactNode;
  language?: string;
  lessonKey?: string;
}

interface SelectionTrigger {
  word: string;
  context: string;
  top: number;
  left: number;
}

export function WordExplainPopover({
  children,
  language = 'English',
  lessonKey = 'general_dictionary',
}: WordExplainPopoverProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { speechRate } = useAccessibility();

  const [trigger, setTrigger] = useState<SelectionTrigger | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [savedToDict, setSavedToDict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WordExplainResult | null>(null);
  const cancelSpeechRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelSpeechRef.current?.();
      stopCopilotSpeech();
    };
  }, []);

  function handleMouseUp() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;

    const text = sel.toString().trim();
    if (text.length < 2 || text.length > 160 || text.includes('\n')) return;

    const container = containerRef.current;
    if (!container || !sel.anchorNode || !container.contains(sel.anchorNode)) {
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    const contextText =
      sel.anchorNode.textContent?.slice(0, 350) || text;

    setResult(null);
    setSavedToDict(false);
    setError(null);
    setTrigger({
      word: text,
      context: contextText,
      top: Math.max(8, rect.bottom - containerRect.top + 8),
      left: Math.min(
        Math.max(8, rect.left - containerRect.left),
        Math.max(8, containerRect.width - 310)
      ),
    });
  }

  function speakExplanation(resToSpeak: WordExplainResult) {
    cancelSpeechRef.current?.();
    cancelSpeechRef.current = null;
    stopCopilotSpeech();

    const { word, definition, realWorldExample } = resToSpeak.explanation;
    const isHindi =
      /[\u0900-\u097F]/.test(definition) ||
      language.toLowerCase() === 'hindi';
    const examplePrefix = isHindi ? 'उदाहरण:' : 'Example:';

    setIsSpeaking(true);
    cancelSpeechRef.current = speakTextWithLanguage(
      `${word}. ${definition} ${examplePrefix} ${realWorldExample}`,
      {
        language,
        rate: speechRate,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      }
    );
  }

  async function handleExplainClick() {
    if (!trigger) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await explainSelectedWord({
        word: trigger.word,
        surroundingContext: trigger.context,
        language,
      });
      setResult(res);
      speakExplanation(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Could not explain selected text.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSpeak() {
    if (!result) return;
    if (isSpeaking) {
      cancelSpeechRef.current?.();
      cancelSpeechRef.current = null;
      setIsSpeaking(false);
      return;
    }

    speakExplanation(result);
  }

  async function handleSaveToDictionary() {
    if (!result || savedToDict) return;
    const { word, definition, realWorldExample } = result.explanation;
    const norm = word.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
    await saveVocabularyItem({
      id: `${lessonKey}__dict_${norm}`,
      lessonKey,
      word,
      simpleDefinition: definition,
      lessonContext: realWorldExample,
      whyItMatters: 'Saved from your reading lookup.',
      language,
      createdAt: Date.now(),
    });
    setSavedToDict(true);
    window.dispatchEvent(new CustomEvent('sc-vocab-updated'));
  }

  function handleClose() {
    cancelSpeechRef.current?.();
    cancelSpeechRef.current = null;
    setIsSpeaking(false);
    stopCopilotSpeech();
    setTrigger(null);
    setResult(null);
    setSavedToDict(false);
    setError(null);
  }

  return (
    <div
      ref={containerRef}
      className="word-explain-wrapper"
      onMouseUp={handleMouseUp}
    >
      {children}

      {trigger && (
        <div
          className="word-explain-popover"
          style={{ top: trigger.top, left: trigger.left }}
          role="dialog"
          aria-label={`Explain ${trigger.word}`}
          onMouseUp={(e) => e.stopPropagation()}
        >
          <div className="wep-header">
            <strong className="wep-word">{trigger.word}</strong>
            <button
              type="button"
              className="wep-close"
              onClick={handleClose}
              aria-label="Close word explanation"
            >
              <X size={14} />
            </button>
          </div>

          {!result && !isLoading && !error && (
            <button
              type="button"
              className="btn btn-primary btn-sm wep-trigger-btn"
              onClick={handleExplainClick}
            >
              <Sparkles size={13} />
              <span>
                {trigger.word.split(/\s+/).length > 3
                  ? 'Explain Simply & Listen'
                  : 'Explain & Listen'}
              </span>
            </button>
          )}

          {isLoading && (
            <div className="wep-loading">
              <Loader2 size={14} className="cs-spin" />
              <span>Defining in context...</span>
            </div>
          )}

          {error && <div className="wep-error">{error}</div>}

          {result && (
            <div className="wep-body">
              {result.explanation.pronunciation && (
                <div className="wep-pronunciation">
                  /{result.explanation.pronunciation}/
                </div>
              )}
              <p className="wep-definition">{result.explanation.definition}</p>
              <div className="wep-example">
                <strong>Example:</strong> {result.explanation.realWorldExample}
              </div>

              <div className="wep-footer">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleSpeak}
                  >
                    <Volume2 size={13} />
                    <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleSaveToDictionary}
                    disabled={savedToDict}
                    title="Save word to your local dictionary"
                  >
                    {savedToDict ? <Check size={13} /> : <Bookmark size={13} />}
                    <span>{savedToDict ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
                <span className="wep-source">
                  {result.actualSource === 'on_device' ? (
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}

