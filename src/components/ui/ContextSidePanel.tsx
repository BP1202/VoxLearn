import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  Check,
  CheckCircle2,
  Globe,
  Mic,
  MicOff,
  PanelRightClose,
  PanelRightOpen,
  PenLine,
  Save,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ImportantWord,
  RealWorldExampleItem,
} from '../../lib/lessonCompanionExtractor';
import {
  deleteLessonNote,
  deleteVocabularyItem,
  getLessonNotes,
  getVocabularyItems,
  saveLessonNote,
  saveVocabularyItem,
  type LessonNote,
  type SavedVocabularyItem,
} from '../../lib/storage';
import {
  isSpeechRecognitionSupported,
  resolveSpeechLang,
  speakWithCallbacks,
  startVoiceRecognition,
  stopSpeaking,
} from '../../lib/voiceService';
import './ContextSidePanel.css';

export type CompanionTab = 'words' | 'realworld' | 'takeaways' | 'notes';

interface ContextSidePanelProps {
  lessonKey: string;
  language: string;
  activeSectionId?: string;
  activeSectionTitle?: string;
  words: ImportantWord[];
  realWorldExamples: RealWorldExampleItem[];
  keyTakeaways?: string[];
  onBeforeAudioPlay?: () => void;
}

export function ContextSidePanel({
  lessonKey,
  language,
  activeSectionId,
  activeSectionTitle,
  words,
  realWorldExamples,
  keyTakeaways = [],
  onBeforeAudioPlay,
}: ContextSidePanelProps) {
  const [activeTab, setActiveTab] = useState<CompanionTab>('words');
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Vocabulary IndexedDB state
  const [savedVocab, setSavedVocab] = useState<SavedVocabularyItem[]>([]);
  const [speakingWordId, setSpeakingWordId] = useState<string | null>(null);
  const [wordFilter, setWordFilter] = useState<'all' | 'saved'>('all');
  const [expandedWordId, setExpandedWordId] = useState<string | null>(null);

  // Voice Notes IndexedDB state
  const [notes, setNotes] = useState<LessonNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [noteStatus, setNoteStatus] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);

  const stopMicRef = useRef<(() => void) | null>(null);
  const stopTtsRef = useRef<(() => void) | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    let cancelled = false;
    function refreshVocab() {
      getVocabularyItems(lessonKey).then((items) => {
        if (!cancelled) setSavedVocab(items);
      });
    }
    refreshVocab();
    getLessonNotes(lessonKey).then((loaded) => {
      if (!cancelled) setNotes(loaded);
    });
    window.addEventListener('sc-vocab-updated', refreshVocab);
    return () => {
      cancelled = true;
      window.removeEventListener('sc-vocab-updated', refreshVocab);
    };
  }, [lessonKey]);

  useEffect(() => {
    return () => {
      stopMicRef.current?.();
      stopTtsRef.current?.();
    };
  }, []);

  function speakLine(text: string, id: string) {
    onBeforeAudioPlay?.();
    stopMicRef.current?.();
    setIsRecording(false);
    stopTtsRef.current?.();
    setSpeakingWordId(id);
    const langCode = resolveSpeechLang(text, language);
    stopTtsRef.current = speakWithCallbacks(text, langCode, {
      onEnd: () => setSpeakingWordId((curr) => (curr === id ? null : curr)),
    });
  }

  async function handleToggleSaveWord(w: ImportantWord) {
    const existing = savedVocab.find(
      (s) => s.word.toLowerCase() === w.word.toLowerCase()
    );
    if (existing) {
      await deleteVocabularyItem(existing.id);
      setSavedVocab((prev) => prev.filter((item) => item.id !== existing.id));
    } else {
      const record: SavedVocabularyItem = {
        id: `${lessonKey}__${w.id}`,
        lessonKey,
        word: w.word,
        simpleDefinition: w.simpleDefinition,
        lessonContext: w.lessonContext,
        whyItMatters: w.whyItMatters,
        language,
        createdAt: Date.now(),
      };
      await saveVocabularyItem(record);
      setSavedVocab((prev) => [record, ...prev]);
    }
  }

  function handleToggleRecordNote() {
    setNoteError(null);
    if (isRecording) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setIsRecording(false);
      return;
    }

    onBeforeAudioPlay?.();
    stopTtsRef.current?.();
    stopSpeaking();
    setSpeakingWordId(null);
    setIsRecording(true);

    const speechLang = resolveSpeechLang(noteDraft || language, language);
    stopMicRef.current = startVoiceRecognition(speechLang, {
      onTranscript: (transcript) => {
        setNoteDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsRecording(false);
      },
      onError: (msg) => {
        setNoteError(msg);
        setIsRecording(false);
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });
  }

  async function handleSaveNote() {
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    setNoteError(null);

    const now = Date.now();
    const note: LessonNote = editingNoteId
      ? {
          id: editingNoteId,
          lessonKey,
          sectionTitle: activeSectionTitle,
          text: trimmed,
          createdAt:
            notes.find((n) => n.id === editingNoteId)?.createdAt ?? now,
          updatedAt: now,
        }
      : {
          id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
          lessonKey,
          sectionTitle: activeSectionTitle,
          text: trimmed,
          createdAt: now,
          updatedAt: now,
        };

    await saveLessonNote(note);
    setNotes((prev) => {
      const filtered = prev.filter((n) => n.id !== note.id);
      return [note, ...filtered];
    });
    setNoteDraft('');
    setEditingNoteId(null);
    setNoteStatus('Saved locally');
    window.setTimeout(() => setNoteStatus(null), 2000);
  }

  async function handleDeleteNote(id: string) {
    await deleteLessonNote(id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (editingNoteId === id) {
      setEditingNoteId(null);
      setNoteDraft('');
    }
  }

  // Sort real-world examples so active chapter/section appears first
  const sortedExamples = [...realWorldExamples].sort((a, b) => {
    const aMatch = a.sectionId && a.sectionId === activeSectionId ? 1 : 0;
    const bMatch = b.sectionId && b.sectionId === activeSectionId ? 1 : 0;
    return bMatch - aMatch;
  });

  // Merge user-saved dictionary lookups that aren't already in extracted words
  const allWords: ImportantWord[] = [
    ...savedVocab
      .filter(
        (sv) =>
          !words.some((w) => w.word.toLowerCase() === sv.word.toLowerCase())
      )
      .map((sv) => ({
        id: sv.id,
        word: sv.word,
        simpleDefinition: sv.simpleDefinition,
        lessonContext: sv.lessonContext,
        exampleSentence: sv.lessonContext,
        whyItMatters: sv.whyItMatters,
      })),
    ...words,
  ];

  function renderTabBody() {
    if (activeTab === 'words') {
      const visibleWords =
        wordFilter === 'saved'
          ? allWords.filter((w) =>
              savedVocab.some((s) => s.word.toLowerCase() === w.word.toLowerCase())
            )
          : allWords;

      return (
        <div className="csp-tab-body">
          <div className="csp-filter-row" role="group" aria-label="Filter words">
            <button
              type="button"
              className={`csp-filter-pill ${wordFilter === 'all' ? 'active' : ''}`}
              onClick={() => setWordFilter('all')}
            >
              All ({allWords.length})
            </button>
            <button
              type="button"
              className={`csp-filter-pill ${wordFilter === 'saved' ? 'active' : ''}`}
              onClick={() => setWordFilter('saved')}
            >
              Saved ({savedVocab.length})
            </button>
          </div>

          {visibleWords.length === 0 ? (
            <p className="csp-empty">
              {wordFilter === 'saved'
                ? 'No saved words yet—bookmark any word or look one up in the text.'
                : 'No key vocabulary extracted for this lesson yet.'}
            </p>
          ) : (
            <div className="csp-list">
              {visibleWords.map((w) => {
                const isSaved = savedVocab.some(
                  (s) => s.word.toLowerCase() === w.word.toLowerCase()
                );
                const isSpeaking = speakingWordId === w.id;
                const isExpanded = expandedWordId === w.id;
                return (
                  <div
                    key={w.id}
                    className={`csp-card csp-word-card ${isExpanded ? 'expanded' : ''}`}
                  >
                    <div className="csp-card-head">
                      <button
                        type="button"
                        className="csp-word-toggle"
                        onClick={() =>
                          setExpandedWordId((curr) => (curr === w.id ? null : w.id))
                        }
                        aria-expanded={isExpanded}
                      >
                        <strong className="csp-word">{w.word}</strong>
                        {w.id.includes('__dict_') && (
                          <span className="csp-lookup-tag">Lookup</span>
                        )}
                      </button>
                      <div className="csp-card-actions">
                        <button
                          type="button"
                          className={`csp-icon-btn ${isSpeaking ? 'active' : ''}`}
                          onClick={() =>
                            speakLine(`${w.word}. ${w.simpleDefinition}`, w.id)
                          }
                          aria-label={`Listen to ${w.word}`}
                          title="Listen"
                        >
                          <Volume2 size={14} />
                        </button>
                        <button
                          type="button"
                          className={`csp-icon-btn ${isSaved ? 'saved' : ''}`}
                          onClick={() => handleToggleSaveWord(w)}
                          aria-label={
                            isSaved
                              ? `Remove ${w.word} from saved words`
                              : `Save ${w.word} to vocabulary`
                          }
                          title={isSaved ? 'Saved' : 'Save word'}
                        >
                          {isSaved ? <Check size={14} /> : <Bookmark size={14} />}
                        </button>
                      </div>
                    </div>
                    <p className={`csp-def ${isExpanded ? '' : 'clamped'}`}>
                      {w.simpleDefinition}
                    </p>
                    {isExpanded && (
                      <div className="csp-word-details">
                        <span className="csp-meta">{w.lessonContext}</span>
                        <span className="csp-why">Why it matters: {w.whyItMatters}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (activeTab === 'realworld') {
      return (
        <div className="csp-tab-body">
          <p className="csp-hint">
            See how this lesson shows up in everyday life, technology, and work.
          </p>
          <div className="csp-list">
            {sortedExamples.map((ex) => {
              const isCurrent = ex.sectionId && ex.sectionId === activeSectionId;
              return (
                <div
                  key={ex.id}
                  className={`csp-card ${isCurrent ? 'highlighted' : ''}`}
                >
                  <div className="csp-card-head">
                    <span className="csp-domain-pill">{ex.domain}</span>
                    {isCurrent && <span className="csp-active-pill">Current</span>}
                  </div>
                  <strong className="csp-word">{ex.title}</strong>
                  <p className="csp-def">{ex.scenario}</p>
                  <span className="csp-meta">{ex.application}</span>
                  <span className="csp-why">Why it matters: {ex.whyItMatters}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeTab === 'takeaways') {
      return (
        <div className="csp-tab-body">
          <p className="csp-hint">
            Core takeaways from this lesson for quick review.
          </p>
          <div className="csp-list">
            {keyTakeaways.length === 0 ? (
              <p className="csp-empty">No key takeaways available for this lesson.</p>
            ) : (
              keyTakeaways.map((takeaway, i) => (
                <div key={i} className="csp-card">
                  <div className="csp-card-head">
                    <span className="csp-domain-pill">Takeaway {i + 1}</span>
                  </div>
                  <p className="csp-def">{takeaway}</p>
                </div>
              ))
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="csp-tab-body">
        <p className="csp-hint">
          Private local notes—stored only in your browser’s IndexedDB, never sent to cloud AI.
        </p>

        <div className="csp-note-editor">
          {activeSectionTitle && (
            <span className="csp-note-context">Section: {activeSectionTitle}</span>
          )}
          <textarea
            className="csp-note-textarea"
            rows={3}
            placeholder="Record with mic or type a personal note..."
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={1000}
            aria-label="Personal lesson note"
          />
          {noteError && <span className="csp-error">{noteError}</span>}
          <div className="csp-note-actions">
            {micSupported && (
              <button
                type="button"
                className={`btn btn-secondary btn-sm ${isRecording ? 'csp-recording' : ''}`}
                onClick={handleToggleRecordNote}
              >
                {isRecording ? <MicOff size={13} /> : <Mic size={13} />}
                <span>{isRecording ? 'Stop' : 'Voice Note'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSaveNote}
              disabled={!noteDraft.trim()}
            >
              <Save size={13} />
              <span>{editingNoteId ? 'Update' : 'Save Note'}</span>
            </button>
            {noteStatus && <span className="csp-saved-msg">{noteStatus}</span>}
          </div>
        </div>

        <div className="csp-list">
          {notes.length === 0 ? (
            <p className="csp-empty">No saved notes for this lesson yet.</p>
          ) : (
            notes.map((n) => (
              <div key={n.id} className="csp-card">
                <div className="csp-card-head">
                  <span className="csp-meta">
                    {n.sectionTitle || 'Lesson Note'} ·{' '}
                    {new Date(n.updatedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  <div className="csp-card-actions">
                    <button
                      type="button"
                      className="csp-icon-btn"
                      onClick={() => speakLine(n.text, n.id)}
                      aria-label="Replay note"
                      title="Listen"
                    >
                      <Volume2 size={13} />
                    </button>
                    <button
                      type="button"
                      className="csp-icon-btn"
                      onClick={() => {
                        setEditingNoteId(n.id);
                        setNoteDraft(n.text);
                      }}
                      aria-label="Edit note"
                      title="Edit"
                    >
                      <PenLine size={13} />
                    </button>
                    <button
                      type="button"
                      className="csp-icon-btn"
                      onClick={() => handleDeleteNote(n.id)}
                      aria-label="Delete note"
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <p className="csp-def">{n.text}</p>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Collapsible Supporting Panel */}
      <aside
        className={`csp-desktop ${desktopCollapsed ? 'collapsed' : ''}`}
        aria-label="Study Companion Panel"
      >
        {desktopCollapsed ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm csp-expand-btn"
            onClick={() => setDesktopCollapsed(false)}
            aria-label="Expand Study Companion"
          >
            <PanelRightOpen size={15} />
            <span>Study Panel</span>
          </button>
        ) : (
          <div className="csp-panel-shell">
            <div className="csp-panel-header">
              <div className="csp-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'words'}
                  className={`csp-tab ${activeTab === 'words' ? 'active' : ''}`}
                  onClick={() => setActiveTab('words')}
                >
                  <BookMarked size={13} />
                  <span>Words ({allWords.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'realworld'}
                  className={`csp-tab ${activeTab === 'realworld' ? 'active' : ''}`}
                  onClick={() => setActiveTab('realworld')}
                >
                  <Globe size={13} />
                  <span>Real World</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'takeaways'}
                  className={`csp-tab ${activeTab === 'takeaways' ? 'active' : ''}`}
                  onClick={() => setActiveTab('takeaways')}
                >
                  <CheckCircle2 size={13} />
                  <span>Takeaways ({keyTakeaways.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'notes'}
                  className={`csp-tab ${activeTab === 'notes' ? 'active' : ''}`}
                  onClick={() => setActiveTab('notes')}
                >
                  <PenLine size={13} />
                  <span>Notes ({notes.length})</span>
                </button>
              </div>
              <button
                type="button"
                className="csp-icon-btn"
                onClick={() => setDesktopCollapsed(true)}
                aria-label="Collapse Study Panel"
                title="Collapse panel"
              >
                <PanelRightClose size={15} />
              </button>
            </div>
            {renderTabBody()}
          </div>
        )}
      </aside>

      {/* Mobile Bottom Navigation Bar + Accessible Sheet */}
      <div className="csp-mobile-bar" role="navigation" aria-label="Mobile Study Companion">
        <button
          type="button"
          className={`csp-mobile-btn ${mobileSheetOpen && activeTab === 'words' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('words');
            setMobileSheetOpen(true);
          }}
        >
          <BookMarked size={15} />
          <span>Words</span>
        </button>
        <button
          type="button"
          className={`csp-mobile-btn ${mobileSheetOpen && activeTab === 'realworld' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('realworld');
            setMobileSheetOpen(true);
          }}
        >
          <Globe size={15} />
          <span>Real World</span>
        </button>
        <button
          type="button"
          className={`csp-mobile-btn ${mobileSheetOpen && activeTab === 'takeaways' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('takeaways');
            setMobileSheetOpen(true);
          }}
        >
          <CheckCircle2 size={15} />
          <span>Takeaways</span>
        </button>
        <button
          type="button"
          className={`csp-mobile-btn ${mobileSheetOpen && activeTab === 'notes' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('notes');
            setMobileSheetOpen(true);
          }}
        >
          <PenLine size={15} />
          <span>Notes ({notes.length})</span>
        </button>
      </div>

      {mobileSheetOpen && (
        <div className="csp-mobile-sheet-backdrop" role="dialog" aria-modal="true">
          <div className="csp-mobile-sheet">
            <div className="csp-panel-header">
              <strong style={{ color: 'var(--text-heading)', fontSize: '0.95rem' }}>
                {activeTab === 'words'
                  ? 'Important Words'
                  : activeTab === 'realworld'
                    ? 'Real World Examples'
                    : activeTab === 'takeaways'
                      ? 'Key Takeaways'
                      : 'Personal Voice Notes'}
              </strong>
              <button
                type="button"
                className="csp-icon-btn"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close panel"
              >
                <X size={16} />
              </button>
            </div>
            {renderTabBody()}
          </div>
        </div>
      )}
    </>
  );
}

