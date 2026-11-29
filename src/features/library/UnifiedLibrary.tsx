import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Mic,
  Play,
  ShieldAlert,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Library } from './Library';
import { PlayForgePlayer } from '../../components/playforge/PlayForgePlayer';
import { ExperienceViewer } from '../../components/ui/ExperienceViewer';
import {
  deletePlayForgeGame,
  getAllPlayForgeGames,
  savePlayForgeGame,
} from '../../lib/playforgeStorage';
import {
  deleteVocabularyItem,
  getAllLearningPacks,
  getVocabularyItems,
  type SavedVocabularyItem,
} from '../../lib/storage';
import { buildLessonKey } from '../../lib/lessonCompanionExtractor';
import {
  resolveSpeechLang,
  speakWithCallbacks,
} from '../../lib/voiceService';
import {
  loadMasterySummary,
  recordMasteryOutcome,
  type MasterySummary,
} from '../../lib/masteryStorage';
import type { SavedPlayForgeGame } from '../../types/playforgeSpec';
import type { SavedAppRecord } from '../../types/appSpec';
import type { LearningPack, NavSection } from '../../types';
import './Library.css';

interface UnifiedLibraryProps {
  onNavigate: (section: NavSection) => void;
  onOpenInStudio?: (saved: SavedAppRecord) => void;
  onSendToStudio?: (prompt: string) => void;
  initialOpenAppId?: string | null;
  initialTab?: 'games' | 'packs' | 'history';
}

export function UnifiedLibrary({
  onNavigate,
  onSendToStudio,
  initialTab = 'games',
}: UnifiedLibraryProps) {
  const [tab, setTab] = useState<'games' | 'packs' | 'history' | 'dictionary'>(initialTab);
  const [games, setGames] = useState<SavedPlayForgeGame[]>([]);
  const [vocabItems, setVocabItems] = useState<SavedVocabularyItem[]>([]);
  const [packsByKey, setPacksByKey] = useState<Record<string, LearningPack>>({});
  const [activePack, setActivePack] = useState<LearningPack | null>(null);
  const [activeGame, setActiveGame] = useState<SavedPlayForgeGame | null>(null);
  const [mastery, setMastery] = useState<MasterySummary>(() => loadMasterySummary());

  useEffect(() => {
    let cancelled = false;
    getAllPlayForgeGames().then((loaded) => {
      if (!cancelled) setGames(loaded);
    });
    getVocabularyItems().then((items) => {
      if (!cancelled) setVocabItems(items);
    });
    getAllLearningPacks().then((packs) => {
      if (cancelled) return;
      const map: Record<string, LearningPack> = {};
      packs.forEach((p) => {
        map[buildLessonKey(p.content)] = p;
      });
      setPacksByKey(map);
    });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  async function handleDeleteVocab(id: string) {
    await deleteVocabularyItem(id);
    setVocabItems((prev) => prev.filter((v) => v.id !== id));
  }

  async function handleDeleteGame(id: string) {
    await deletePlayForgeGame(id);
    setGames((prev) => prev.filter((g) => g.id !== id));
  }

  async function handleGameComplete(score: number) {
    if (!activeGame) return;
    const updated: SavedPlayForgeGame = {
      ...activeGame,
      bestScore: Math.max(activeGame.bestScore, score),
      completed: true,
      updatedAt: Date.now(),
    };
    setActiveGame(updated);
    setMastery(
      recordMasteryOutcome({
        topic: activeGame.spec.topic,
        scorePct: score,
        kind: 'practice',
      })
    );
    await savePlayForgeGame(updated).catch(() => {});
  }

  if (activePack) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', maxWidth: 1600, margin: '0 auto', width: '100%' }}>
        <div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setActivePack(null)}
          >
            <ArrowLeft size={14} />
            <span>Back to My Dictionary</span>
          </button>
        </div>
        <ExperienceViewer
          experience={activePack.content}
          actualSource={activePack.actualSource}
          onReset={() => setActivePack(null)}
          isSaved={true}
          onOpenStudioWithPrompt={onSendToStudio}
        />
      </div>
    );
  }

  if (activeGame) {
    return (
      <PlayForgePlayer
        spec={activeGame.spec}
        onComplete={handleGameComplete}
        onBack={() => setActiveGame(null)}
        onGoToLearn={() => {
          setActiveGame(null);
          onNavigate('learn');
        }}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', maxWidth: 1600, margin: '0 auto', width: '100%' }}>
      {/* Mastery Progress Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 'var(--space-3)',
        }}
      >
        <div className="home-continue-card" style={{ cursor: 'default' }}>
          <span className="home-type-tag">COMPLETED SCENARIOS</span>
          <strong style={{ fontSize: '1.35rem', color: 'var(--text-heading)' }}>
            {mastery.completedScenarios}
          </strong>
        </div>
        <div className="home-continue-card" style={{ cursor: 'default' }}>
          <span className="home-type-tag" style={{ background: 'var(--success-light)', color: 'var(--success)' }}>
            <CheckCircle2 size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            MASTERED CONCEPTS
          </span>
          <strong style={{ fontSize: '1.35rem', color: 'var(--text-heading)' }}>
            {mastery.masteredConcepts.length}
          </strong>
        </div>
        <div className="home-continue-card" style={{ cursor: 'default' }}>
          <span className="home-type-tag" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}>
            <ShieldAlert size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            NEEDS REVISION
          </span>
          <strong style={{ fontSize: '1.35rem', color: 'var(--text-heading)' }}>
            {mastery.weakConcepts.length}
          </strong>
        </div>
        <div className="home-continue-card" style={{ cursor: 'default' }}>
          <span className="home-type-tag">SPEAK &amp; MASTER SESSIONS</span>
          <strong style={{ fontSize: '1.35rem', color: 'var(--text-heading)' }}>
            {mastery.readingSessions.length}
          </strong>
        </div>
      </div>

      {/* Weak Concepts Quick Practice */}
      {mastery.weakConcepts.length > 0 && (
        <div className="home-continue-card" style={{ cursor: 'default' }}>
          <strong style={{ fontSize: '0.92rem' }}>Concepts Needing Revision</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {mastery.weakConcepts.map((wc) => (
              <button
                key={wc}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onSendToStudio ? onSendToStudio(wc) : onNavigate('studio')
                }
              >
                <Play size={12} /> Practice: {wc}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="ul-tabs" role="tablist" aria-label="My Learning sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'games'}
          className={`ul-tab ${tab === 'games' ? 'active' : ''}`}
          onClick={() => setTab('games')}
        >
          <Gamepad2 size={15} />
          <span>Saved Practice ({games.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'packs'}
          className={`ul-tab ${tab === 'packs' ? 'active' : ''}`}
          onClick={() => setTab('packs')}
        >
          <BookOpen size={15} />
          <span>Saved Lessons</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={`ul-tab ${tab === 'history' ? 'active' : ''}`}
          onClick={() => setTab('history')}
        >
          <Mic size={15} />
          <span>Reading History ({mastery.readingSessions.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'dictionary'}
          className={`ul-tab ${tab === 'dictionary' ? 'active' : ''}`}
          onClick={() => setTab('dictionary')}
        >
          <BookMarked size={15} />
          <span>My Dictionary ({vocabItems.length})</span>
        </button>
      </div>

      {tab === 'games' ? (
        games.length === 0 ? (
          <div className="ul-empty-card">
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No saved practice scenarios yet. Create one in Practice to play offline anytime!
            </p>
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate('studio')}
              >
                Open Practice Workspace
              </button>
            </div>
          </div>
        ) : (
          <div className="ul-practice-grid">
            {games.map((g) => {
              const modeLabel: Record<SavedPlayForgeGame['spec']['mode'], string> = {
                recall_rush: 'Recall Rush',
                word_forge: 'Word Forge',
                reality_lab: 'Reality Lab',
                teach_defeat: 'Teach & Defeat',
                adventure: 'Find the Mistake',
                sequencer: 'Put It Together',
                sandbox: 'Beat the Challenge',
                boss_duel: 'Face the Expert',
              };
              const isMastered = g.completed && g.bestScore >= 80;
              const needsReview = g.completed && g.bestScore < 80;
              return (
                <article key={g.id} className="ul-practice-card">
                  <div className="ul-practice-card-top">
                    <span className="pf-mode-pill">
                      {modeLabel[g.spec.mode]}
                    </span>
                    {g.completed ? (
                      <span
                        className={`ul-score-pill ${
                          isMastered ? 'mastered' : 'review'
                        }`}
                      >
                        {isMastered ? 'Mastered' : 'Needs Review'} · {g.bestScore}%
                      </span>
                    ) : (
                      <span className="ul-score-pill neutral">New</span>
                    )}
                  </div>
                  <h3 className="ul-practice-title">{g.spec.title}</h3>
                  <p className="ul-practice-desc">{g.spec.description}</p>
                  <div className="ul-practice-footer">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setActiveGame(g)}
                    >
                      <Play size={13} /> {needsReview ? 'Practice Again' : 'Play'}
                    </button>
                    <button
                      type="button"
                      className="pack-delete-btn"
                      onClick={() => handleDeleteGame(g.id)}
                      aria-label={`Delete ${g.spec.title}`}
                      title="Delete saved practice"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : tab === 'history' ? (
        mastery.readingSessions.length === 0 ? (
          <div className="pf-builder-card" style={{ textAlign: 'center' }}>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No Speak &amp; Master reading sessions recorded yet.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {mastery.readingSessions.map((rs) => (
              <div key={rs.id} className="home-continue-card" style={{ cursor: 'default' }}>
                <div className="home-continue-top">
                  <span className="home-type-tag">{rs.completionPct}% MATCHED</span>
                  <span className="home-date">
                    {new Date(rs.timestamp).toLocaleDateString()}
                  </span>
                </div>
                <strong style={{ fontSize: '0.94rem' }}>{rs.topic}</strong>
                {rs.missedWords.length > 0 && (
                  <p className="home-continue-desc">
                    Missed / uncertain: {rs.missedWords.join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      ) : tab === 'dictionary' ? (
        vocabItems.length === 0 ? (
          <div className="ul-empty-card">
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No saved dictionary words yet. Highlight any word in a lesson or bookmark one from the Words panel!
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 'var(--space-4)' }}>
            {vocabItems.map((v) => {
              const sourcePack = packsByKey[v.lessonKey];
              return (
              <div
                key={v.id}
                className="home-continue-card"
                style={{ cursor: 'default', minWidth: 0, overflow: 'hidden' }}
              >
                <div className="home-continue-top">
                  <span className="home-type-tag">{v.language}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        speakWithCallbacks(
                          `${v.word}. ${v.simpleDefinition}`,
                          resolveSpeechLang(v.simpleDefinition, v.language)
                        )
                      }
                      aria-label={`Listen to ${v.word}`}
                    >
                      <Volume2 size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDeleteVocab(v.id)}
                      aria-label={`Remove ${v.word}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <strong style={{ fontSize: '1.02rem', color: 'var(--text-heading)' }}>
                  {v.word}
                </strong>
                <p className="home-continue-desc">{v.simpleDefinition}</p>
                {v.lessonContext && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {v.lessonContext}
                  </span>
                )}
                {sourcePack && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{
                      width: '100%',
                      maxWidth: '100%',
                      marginTop: 'auto',
                      justifyContent: 'space-between',
                    }}
                    onClick={() => setActivePack(sourcePack)}
                    title={`Open lesson: ${sourcePack.title}`}
                  >
                    <BookOpen size={13} style={{ flexShrink: 0 }} />
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        textAlign: 'left',
                      }}
                    >
                      {sourcePack.title}
                    </span>
                    <ArrowRight size={13} style={{ flexShrink: 0 }} />
                  </button>
                )}
              </div>
              );
            })}
          </div>
        )
      ) : (
        <Library onNavigate={onNavigate} onSendToStudio={onSendToStudio} />
      )}
    </div>
  );
}
