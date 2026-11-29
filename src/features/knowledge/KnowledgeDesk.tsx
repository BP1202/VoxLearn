import { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  AlignLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Cpu,
  FileSearch,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { WordExplainPopover } from '../../components/ui/WordExplainPopover';
import { SpeakAndMasterPanel } from '../../components/ui/SpeakAndMasterPanel';
import { KnowledgeRecallSprint } from './KnowledgeRecallSprint';
import { PdfPageCanvas } from './PdfPageCanvas';
import {
  buildKnowledgeRecallBank,
  type RecallTargetWord,
} from '../../lib/knowledgeRecallService';
import {
  getAllLearningPacks,
  getVocabularyItems,
} from '../../lib/storage';
import { loadMasterySummary } from '../../lib/masteryStorage';
import {
  extractImageSource,
  extractPdfSource,
  extractTextSource,
} from '../../lib/pdfExtractor';
import {
  deleteKnowledgeSource,
  getAllKnowledgeSources,
  getChunksForSources,
  saveKnowledgeSource,
} from '../../lib/knowledgeStorage';
import {
  askKnowledgeSources,
  type KnowledgeQueryResult,
} from '../../lib/knowledgeService';
import {
  isSpeechRecognitionSupported,
  pickPreferredFemaleVoice,
  startVoiceRecognition,
  stopCopilotSpeech,
} from '../../lib/voiceService';
import {
  MAX_SELECTED_SOURCES,
  type KnowledgeSource,
  type VerifiedCitation,
} from '../../types/knowledgeSpec';
import { COPILOT_LANGUAGES } from '../../types/copilotSpec';
import type { AppInferenceMode } from '../../types';
import './KnowledgeDesk.css';

export function KnowledgeDesk() {
  const { speechRate } = useAccessibility();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stopVoiceRef = useRef<(() => void) | null>(null);

  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeReaderId, setActiveReaderId] = useState<string | null>(null);
  const [readerPage, setReaderPage] = useState(1);

  const [isLoadingSources, setIsLoadingSources] = useState(true);
  const [isExtracting, setIsExtracting] = useState(false);
  const [question, setQuestion] = useState('');
  const [langCode, setLangCode] = useState('en-US');
  const [inferenceMode, setInferenceMode] =
    useState<AppInferenceMode>('prefer_on_device');
  const [cloudConsent, setCloudConsent] = useState(true);

  const [isListening, setIsListening] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queryResult, setQueryResult] = useState<KnowledgeQueryResult | null>(
    null
  );
  const [highlightedCitation, setHighlightedCitation] = useState<string | null>(
    null
  );
  const [readerView, setReaderView] = useState<'pdf' | 'text'>('pdf');
  const [showSpeakMaster, setShowSpeakMaster] = useState(false);
  const [showAiPrefs, setShowAiPrefs] = useState(false);
  const [recallBank, setRecallBank] = useState<RecallTargetWord[]>([]);
  const [sprintEngaged, setSprintEngaged] = useState(false);
  const [sprintDismissed, setSprintDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getAllKnowledgeSources(),
      getAllLearningPacks().catch(() => []),
      getVocabularyItems().catch(() => []),
    ])
      .then(([loaded, packs, vocabItems]) => {
        if (!cancelled) {
          setSources(loaded);
          if (loaded.length > 0) {
            setSelectedIds(loaded.slice(0, MAX_SELECTED_SOURCES).map((s) => s.id));
            setActiveReaderId(loaded[0].id);
          }
          setRecallBank(
            buildKnowledgeRecallBank({
              packs,
              vocabItems,
              mastery: loadMasterySummary(),
              fallbackText: loaded
                .flatMap((s) => s.pages.map((p) => p.text))
                .join(' '),
            })
          );
          setIsLoadingSources(false);
        }
      })
      .catch(() => {
        if (!cancelled) setIsLoadingSources(false);
      });

    return () => {
      cancelled = true;
      stopVoiceRef.current?.();
      stopCopilotSpeech();
    };
  }, []);

  const selectedLanguageLabel =
    COPILOT_LANGUAGES.find((l) => l.code === langCode)?.label ?? 'English';

  async function handleUploadFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setError(null);
    setIsExtracting(true);

    try {
      for (const file of files) {
        let extracted;
        if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
          extracted = await extractPdfSource(file);
        } else if (file.type.startsWith('image/')) {
          extracted = await extractImageSource(file);
        } else if (
          file.type.startsWith('text/') ||
          file.name.endsWith('.txt') ||
          file.name.endsWith('.md')
        ) {
          extracted = await extractTextSource(file);
        } else {
          throw new Error(
            `Unsupported file "${file.name}". Upload PDF, PNG/JPG/WebP images, or TXT/MD.`
          );
        }

        await saveKnowledgeSource(extracted.source, extracted.chunks);
        setSources((prev) => [extracted.source, ...prev]);
        setSelectedIds((prev) =>
          prev.length < MAX_SELECTED_SOURCES
            ? [extracted.source.id, ...prev]
            : prev
        );
        setActiveReaderId(extracted.source.id);
        setReaderPage(1);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to extract document.'
      );
    } finally {
      setIsExtracting(false);
    }
  }

  function toggleSourceSelection(id: string) {
    setError(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= MAX_SELECTED_SOURCES) {
        setError(
          `You can query up to ${MAX_SELECTED_SOURCES} selected documents at once.`
        );
        return prev;
      }
      return [...prev, id];
    });
  }

  async function handleDeleteSource(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    await deleteKnowledgeSource(id);
    setSources((prev) => prev.filter((s) => s.id !== id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    if (activeReaderId === id) {
      setActiveReaderId(null);
    }
  }

  async function handleAsk(customQuestion?: string) {
    const q = (customQuestion ?? question).trim();
    if (!q || isAsking) return;

    setError(null);
    setQueryResult(null);
    setSprintEngaged(false);
    setSprintDismissed(false);
    setIsAsking(true);

    try {
      const selectedSources = sources.filter((s) => selectedIds.includes(s.id));
      const allChunks = await getChunksForSources(selectedIds);

      const res = await askKnowledgeSources({
        selectedSources,
        allChunksForSelected: allChunks,
        question: q,
        language: selectedLanguageLabel,
        inferenceMode,
        allowCloudFallback: cloudConsent,
      });

      setQueryResult(res);
      setHighlightedCitation(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to answer from selected sources.'
      );
    } finally {
      setIsAsking(false);
    }
  }

  function handleToggleMic() {
    if (isListening) {
      stopVoiceRef.current?.();
      setIsListening(false);
      return;
    }

    setError(null);
    setIsListening(true);
    stopVoiceRef.current = startVoiceRecognition(langCode, {
      onTranscript: (text) => {
        setQuestion(text);
        handleAsk(text);
      },
      onError: (msg) => setError(msg),
      onEnd: () => setIsListening(false),
    });
  }

  function handleJumpToCitation(cit: VerifiedCitation) {
    setActiveReaderId(cit.sourceId);
    setReaderPage(cit.pageNumber);
    setHighlightedCitation(cit.snippet);
  }

  function handleSpeakAnswer() {
    if (!queryResult || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const fullText = queryResult.answer.segments
      .map((s) => s.statement)
      .join(' ');
    const utterance = new SpeechSynthesisUtterance(fullText);
    utterance.lang = langCode;
    const femaleVoice = pickPreferredFemaleVoice(langCode);
    if (femaleVoice) utterance.voice = femaleVoice;
    utterance.pitch = 1.06;
    utterance.rate = speechRate;
    window.speechSynthesis.speak(utterance);
  }

  const activeSource = sources.find((s) => s.id === activeReaderId) ?? sources[0];
  const currentPageObj =
    activeSource?.pages.find((p) => p.pageNumber === readerPage) ??
    activeSource?.pages[0];

  return (
    <div className="kd-workspace" aria-label="Knowledge Desk">
      <div className="kd-grid">
        {/* Column 1: Multi-Source Vault */}
        <aside className="kd-sources-col" aria-label="Document Library">
          {/* Source Library Card */}
          <div className="kd-card">
            <div className="kd-card-header">
              <div className="kd-title-row">
                <FileSearch size={18} className="cs-inline-icon" />
                <h2>Sources ({sources.length})</h2>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.txt,.md,image/*,application/pdf"
                onChange={handleUploadFiles}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={isExtracting}
                onClick={() => fileInputRef.current?.click()}
              >
                {isExtracting ? (
                  <>
                    <Loader2 size={14} className="cs-spin" />
                    <span>Extracting...</span>
                  </>
                ) : (
                  <>
                    <FileUp size={14} />
                    <span>Upload PDF / Notes / Image</span>
                  </>
                )}
              </button>
            </div>

            {isLoadingSources ? (
              <div className="kd-empty-mini">Loading stored sources...</div>
            ) : sources.length === 0 ? (
              <div className="kd-empty-mini">
                Upload PDFs, study notes, or images. Extracted pages are saved
                locally in IndexedDB so you can read and cite them offline.
              </div>
            ) : (
              <div className="kd-sources-list">
                {sources.map((src) => {
                  const isChecked = selectedIds.includes(src.id);
                  const isViewing = activeSource?.id === src.id;
                  return (
                    <div
                      key={src.id}
                      className={`kd-source-row ${isViewing ? 'viewing' : ''}`}
                      onClick={() => {
                        setActiveReaderId(src.id);
                        setReaderPage(1);
                        setHighlightedCitation(null);
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSourceSelection(src.id)}
                        aria-label={`Select ${src.name} for Q&A`}
                      />
                      <span className="kd-source-icon">
                        {src.kind === 'image' ? (
                          <ImageIcon size={14} />
                        ) : (
                          <FileText size={14} />
                        )}
                      </span>
                      <div className="kd-source-meta">
                        <strong>{src.name}</strong>
                        <span>
                          {src.pageCount}{' '}
                          {src.pageCount === 1 ? 'page' : 'pages'}
                          {src.isScannedOrImage ? ' · Multimodal' : ' · Indexed'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="cs-delete-row-btn"
                        onClick={(e) => handleDeleteSource(src.id, e)}
                        aria-label={`Delete ${src.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Column 2: Grounded Q&A + Inline Numbered Citations */}
        <section className="kd-qa-col" aria-label="Grounded Questions and Answers">
          {/* Ask Sources Card */}
          <div className="kd-card">
            <div className="kd-ask-row">
              <button
                type="button"
                className={`kd-mic-btn ${
                  isListening ? 'listening' : ''
                }`}
                onClick={handleToggleMic}
                disabled={isAsking || !isSpeechRecognitionSupported()}
                aria-label="Ask by voice"
              >
                {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>

              <input
                type="text"
                className="kd-ask-input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAsk();
                }}
                placeholder="Ask across selected sources..."
                aria-label="Question for selected documents"
              />

              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={
                  isAsking || !question.trim() || selectedIds.length === 0
                }
                onClick={() => handleAsk()}
              >
                {isAsking ? (
                  <Loader2 size={15} className="cs-spin" />
                ) : (
                  <Send size={15} />
                )}
                <span>{isAsking ? 'Searching...' : 'Ask'}</span>
              </button>
            </div>

            <div className="kd-prefs-wrap">
              <button
                type="button"
                className="kd-prefs-toggle"
                onClick={() => setShowAiPrefs((v) => !v)}
                aria-expanded={showAiPrefs}
              >
                <Settings2 size={13} />
                <span>
                  {selectedLanguageLabel} ·{' '}
                  {inferenceMode === 'only_on_device'
                    ? 'Private Local'
                    : 'Smart Hybrid'}
                </span>
                {showAiPrefs ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {showAiPrefs && (
                <div className="kd-ask-controls">
                  <select
                    className="kd-select"
                    value={langCode}
                    onChange={(e) => setLangCode(e.target.value)}
                    aria-label="Answer language"
                  >
                    {COPILOT_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>

                  <select
                    className="kd-select"
                    value={inferenceMode}
                    onChange={(e) =>
                      setInferenceMode(e.target.value as AppInferenceMode)
                    }
                    aria-label="Inference mode"
                  >
                    <option value="prefer_on_device">Smart Hybrid</option>
                    <option value="only_on_device">Private Local</option>
                  </select>

                  {inferenceMode === 'prefer_on_device' && (
                    <label className="kd-consent-label">
                      <input
                        type="checkbox"
                        checked={cloudConsent}
                        onChange={(e) => setCloudConsent(e.target.checked)}
                      />
                      <span>Cloud Consent</span>
                    </label>
                  )}
                </div>
              )}
            </div>

            {error && (
              <div className="cs-error-banner" role="alert">
                <AlertTriangle size={15} />
                <span>{error}</span>
              </div>
            )}

            {!queryResult && !isAsking && (
              <div className="kd-empty-qa">
                <h3>Ask your selected sources</h3>
                <p>
                  Get concise answers with clickable [1], [2] citations—or highlight
                  any unfamiliar word for an instant definition and audio.
                </p>
                <div className="kd-prompt-chips">
                  {[
                    'Summarize the key concepts',
                    'List real-world examples mentioned',
                    'What skills or topics should I master first?',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      className="kd-prompt-chip"
                      onClick={() => handleAsk(sample)}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(isAsking || (queryResult && sprintEngaged && !sprintDismissed)) && (
              <KnowledgeRecallSprint
                bank={recallBank}
                language={selectedLanguageLabel}
                isAnswerReady={!isAsking && queryResult !== null}
                onEngage={() => setSprintEngaged(true)}
                onViewAnswer={() => setSprintDismissed(true)}
              />
            )}

            {/* Grounded Answer with Contextual Word Explain */}
            {!isAsking && queryResult && (!sprintEngaged || sprintDismissed) && (
              <WordExplainPopover language={selectedLanguageLabel}>
                <div className="kd-answer-box">
                  <div className="kd-answer-meta">
                    <span
                      className={`cs-source-pill ${
                        queryResult.actualSource === 'on_device'
                          ? 'local'
                          : 'cloud'
                      }`}
                    >
                      {queryResult.actualSource === 'on_device' ? (
                        <>
                          <Cpu size={12} /> ON_DEVICE ·{' '}
                          {queryResult.latencyMs >= 1000
                            ? `${(queryResult.latencyMs / 1000).toFixed(1)}s`
                            : `${queryResult.latencyMs}ms`}
                        </>
                      ) : (
                        <>
                          <Cloud size={12} /> IN_CLOUD ·{' '}
                          {queryResult.latencyMs >= 1000
                            ? `${(queryResult.latencyMs / 1000).toFixed(1)}s`
                            : `${queryResult.latencyMs}ms`}
                        </>
                      )}
                    </span>

                    <div className="kd-answer-actions">
                      {queryResult.answer.isModelDerivedOnly && (
                        <span className="kd-model-derived-pill">
                          Model-Derived (Multimodal)
                        </span>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleSpeakAnswer}
                      >
                        <Volume2 size={13} /> Listen
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          showSpeakMaster ? 'btn-primary' : 'btn-secondary'
                        }`}
                        onClick={() => setShowSpeakMaster((v) => !v)}
                      >
                        <Mic size={13} />{' '}
                        {showSpeakMaster ? 'Hide Reading' : 'Start Reading'}
                      </button>
                    </div>
                  </div>

                  {showSpeakMaster && (
                    <SpeakAndMasterPanel
                      text={queryResult.answer.segments
                        .map((s) => s.statement)
                        .join(' ')}
                      language={selectedLanguageLabel}
                      topic={question}
                      onClose={() => setShowSpeakMaster(false)}
                    />
                  )}

                  <p className="kd-highlight-hint">
                    Tip: Highlight any unfamiliar word below to see its
                    definition, example &amp; audio.
                  </p>

                  <div className="kd-segments">
                    {queryResult.answer.segments.map((seg, i) => (
                      <div key={i} className="kd-segment">
                        <p className="kd-segment-text">{seg.statement}</p>
                        {seg.citations.length > 0 && (
                          <div className="kd-citation-pills">
                            {seg.citations.map((cit, ci) => (
                              <button
                                key={cit.chunkId}
                                type="button"
                                className="kd-citation-pill"
                                onClick={() => handleJumpToCitation(cit)}
                                title={cit.snippet}
                              >
                                [{ci + 1}] {cit.sourceName} · p.{cit.pageNumber}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {queryResult.answer.notFoundInSources.length > 0 && (
                    <div className="kd-not-found-box">
                      <strong>Not found in selected sources:</strong>
                      <ul>
                        {queryResult.answer.notFoundInSources.map((gap, i) => (
                          <li key={i}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                </div>
              </WordExplainPopover>
            )}
          </div>
        </section>

        {/* Right Column: Selectable PDF.js / Text Document Reader */}
        <section
          className="kd-reader-card"
          aria-label="Selectable Document Reader"
        >
          {!activeSource ? (
            <div className="kd-reader-empty">
              <Sparkles size={28} className="cs-inline-icon" />
              <h3>Selectable Document Reader</h3>
              <p>
                Select a document on the left to read page-by-page, jump to
                verified citations, and highlight any word for instant
                explanations.
              </p>
            </div>
          ) : (
            <>
              <div className="kd-reader-header">
                <div className="kd-reader-title">
                  <strong>{activeSource.name}</strong>
                  <span>
                    Page {currentPageObj?.pageNumber ?? 1} of{' '}
                    {activeSource.pageCount}
                  </span>
                </div>

                <div className="kd-reader-controls">
                  {activeSource.kind === 'pdf' && activeSource.pdfBytes && (
                    <div
                      className="kd-reader-tabs"
                      role="tablist"
                      aria-label="PDF view mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={readerView === 'pdf'}
                        className={`kd-reader-tab ${readerView === 'pdf' ? 'active' : ''}`}
                        onClick={() => setReaderView('pdf')}
                      >
                        <FileText size={12} />
                        <span>Real PDF</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={readerView === 'text'}
                        className={`kd-reader-tab ${readerView === 'text' ? 'active' : ''}`}
                        onClick={() => setReaderView('text')}
                      >
                        <AlignLeft size={12} />
                        <span>Extracted Text</span>
                      </button>
                    </div>
                  )}

                  {activeSource.pageCount > 1 && (
                    <div className="kd-page-nav">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={readerPage <= 1}
                        onClick={() => setReaderPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous page"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={readerPage >= activeSource.pageCount}
                        onClick={() =>
                          setReaderPage((p) =>
                            Math.min(activeSource.pageCount, p + 1)
                          )
                        }
                        aria-label="Next page"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {highlightedCitation && (
                <div className="kd-cited-snippet">
                  <strong>Cited Excerpt:</strong> {highlightedCitation}
                </div>
              )}

              <WordExplainPopover language={selectedLanguageLabel}>
                <div className="kd-reader-body">
                  {activeSource.kind === 'image' && activeSource.imageBase64 ? (
                    <img
                      src={`data:${activeSource.mimeType};base64,${activeSource.imageBase64}`}
                      alt={activeSource.name}
                      className="kd-reader-image"
                    />
                  ) : activeSource.kind === 'pdf' &&
                    activeSource.pdfBytes &&
                    readerView === 'pdf' ? (
                    <PdfPageCanvas
                      pdfBytes={activeSource.pdfBytes}
                      pageNumber={currentPageObj?.pageNumber ?? 1}
                    />
                  ) : (
                    <p className="kd-reader-text">
                      {(() => {
                        const pageText =
                          currentPageObj?.text ||
                          'No selectable text on this page (scanned PDF).';
                        if (!highlightedCitation || !currentPageObj?.text) {
                          return pageText;
                        }
                        const needle = highlightedCitation
                          .replace(/\.\.\.$/, '')
                          .slice(0, 60)
                          .trim();
                        const matchIdx = needle
                          ? pageText.toLowerCase().indexOf(needle.toLowerCase())
                          : -1;
                        if (matchIdx === -1) return pageText;
                        const before = pageText.slice(0, matchIdx);
                        const matched = pageText.slice(
                          matchIdx,
                          matchIdx + Math.min(needle.length + 40, pageText.length - matchIdx)
                        );
                        const after = pageText.slice(matchIdx + matched.length);
                        return (
                          <>
                            {before}
                            <mark className="kd-cited-mark">{matched}</mark>
                            {after}
                          </>
                        );
                      })()}
                    </p>
                  )}
                </div>
              </WordExplainPopover>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

