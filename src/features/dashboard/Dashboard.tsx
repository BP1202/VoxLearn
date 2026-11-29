import { useState, useEffect } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  FileSearch,
  FileUp,
  Gamepad2,
  HelpCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { getAllLearningPacks } from '../../lib/storage.ts';
import { getAllPlayForgeGames } from '../../lib/playforgeStorage.ts';
import { loadMasterySummary, type MasterySummary } from '../../lib/masteryStorage.ts';
import type { SavedPlayForgeGame } from '../../types/playforgeSpec.ts';
import type { LearningModeId, NavSection, LearningPack } from '../../types/index.ts';
import './Dashboard.css';

interface DashboardProps {
  onNavigate: (section: NavSection) => void;
  onTopicSelect: (topic: string) => void;
  onModeSelect?: (mode: LearningModeId) => void;
  onOpenPacks?: () => void;
  onLaunchPlayForge?: (topic: string) => void;
}

const SMART_START_INTENTS: {
  label: string;
  target: NavSection;
  icon: React.ReactNode;
}[] = [
  {
    label: 'I have a question',
    target: 'knowledge',
    icon: <HelpCircle size={14} />,
  },
  {
    label: 'I have a PDF',
    target: 'knowledge',
    icon: <FileUp size={14} />,
  },
  {
    label: 'I want to understand a topic',
    target: 'learn',
    icon: <BookOpen size={14} />,
  },
  {
    label: 'I want to practice',
    target: 'studio',
    icon: <Gamepad2 size={14} />,
  },
];

export function Dashboard({
  onNavigate,
  onTopicSelect,
  onOpenPacks,
  onLaunchPlayForge,
}: DashboardProps) {
  const [topicInput, setTopicInput] = useState('');
  const [recentPacks, setRecentPacks] = useState<LearningPack[]>([]);
  const [totalPacksCount, setTotalPacksCount] = useState(0);
  const [recentGames, setRecentGames] = useState<SavedPlayForgeGame[]>([]);
  const [mastery] = useState<MasterySummary>(() => loadMasterySummary());

  useEffect(() => {
    let cancelled = false;
    getAllLearningPacks().then((packs) => {
      if (!cancelled) {
        setTotalPacksCount(packs.length);
        setRecentPacks(packs.slice(0, 3));
      }
    });
    getAllPlayForgeGames().then((games) => {
      if (!cancelled) {
        setRecentGames(games.slice(0, 2));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleStartCreating() {
    if (topicInput.trim()) {
      onTopicSelect(topicInput.trim());
    } else {
      onNavigate('learn');
    }
  }

  const hasContinueItems = recentPacks.length > 0 || recentGames.length > 0;
  const pendingGame = recentGames.find((g) => !g.completed);
  const topWeakConcept = mastery.weakConcepts[0];
  const latestPack = recentPacks[0];

  const nextStep = pendingGame
    ? {
        badge: 'RESUME PRACTICE',
        meta: `~1 min · ${pendingGame.spec.mode.replace('_', ' ')}`,
        title: pendingGame.spec.title,
        description: `Continue your in-progress practice mission on "${pendingGame.spec.topic}".`,
        ctaLabel: 'Resume Mission',
        ctaIcon: <Gamepad2 size={16} />,
        onPrimary: () =>
          onLaunchPlayForge
            ? onLaunchPlayForge(pendingGame.spec.topic)
            : onNavigate('studio'),
        secondary: null as null | { label: string; onClick: () => void },
      }
    : topWeakConcept
      ? {
          badge: 'TARGETED PRACTICE',
          meta: '~1 min · Below 80% mastery',
          title: `Reinforce: ${topWeakConcept}`,
          description:
            'Based on your recent session, rehearse this concept with a quick interactive challenge.',
          ctaLabel: 'Practice Now',
          ctaIcon: <Gamepad2 size={16} />,
          onPrimary: () =>
            onLaunchPlayForge ? onLaunchPlayForge(topWeakConcept) : onNavigate('studio'),
          secondary: null,
        }
      : latestPack
        ? {
            badge: 'PROVE UNDERSTANDING',
            meta: `${latestPack.mode} · Ready to practice`,
            title: `Challenge yourself on "${latestPack.title}"`,
            description:
              'Turn your saved lesson into an interactive simulation or boss duel to lock it in.',
            ctaLabel: 'Launch Practice',
            ctaIcon: <Gamepad2 size={16} />,
            onPrimary: () =>
              onLaunchPlayForge ? onLaunchPlayForge(latestPack.topic) : onNavigate('studio'),
            secondary: null,
          }
        : {
            badge: 'YOUR LEARNING LOOP',
            meta: 'Discover → Understand → Practice',
            title: 'No pending lessons yet — start with your own topic or notes',
            description:
              'Upload a PDF or photo in Knowledge, generate a visual lesson in Learn, or explore offline practice demos.',
            ctaLabel: 'Create First Lesson',
            ctaIcon: <Sparkles size={16} />,
            onPrimary: () => onNavigate('learn'),
            secondary: {
              label: 'Explore Practice',
              onClick: () => onNavigate('studio'),
            },
          };

  return (
    <div className="dashboard" aria-label="Home Workspace">
      {/* 02 · WELCOME + SMART START SEARCH */}
      <section className="home-welcome" aria-labelledby="welcome-heading">
        <h1 className="home-title" id="welcome-heading">
          What would you like to understand today?
        </h1>
        <p className="home-subtitle">
          Ask a question, upload a document, or continue learning.
        </p>

        <div className="home-search-bar">
          <Search size={18} className="home-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="home-search-input"
            placeholder="Search topics, ask AI, or upload PDF..."
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleStartCreating();
            }}
            aria-label="Search topics or enter a learning prompt"
            maxLength={500}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleStartCreating}
          >
            <span>Start</span>
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="home-smart-start" aria-label="Smart Start options">
          {SMART_START_INTENTS.map((intent) => (
            <button
              key={intent.label}
              type="button"
              className="home-intent-pill"
              onClick={() => onNavigate(intent.target)}
            >
              {intent.icon}
              <span>{intent.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* CONTEXT-AWARE NEXT STEP CENTERPIECE */}
      <section className="home-daily-challenge" aria-labelledby="daily-challenge-heading">
        <div className="home-daily-left">
          <div className="home-daily-badges">
            <span className="home-type-tag">{nextStep.badge}</span>
            <span className="home-daily-meta">
              <Clock size={12} /> {nextStep.meta}
            </span>
          </div>
          <h2 className="home-daily-title" id="daily-challenge-heading">
            {nextStep.title}
          </h2>
          <p className="home-daily-desc">{nextStep.description}</p>
        </div>
        <div className="home-daily-actions">
          {nextStep.secondary && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={nextStep.secondary.onClick}
            >
              <span>{nextStep.secondary.label}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={nextStep.onPrimary}
          >
            {nextStep.ctaIcon}
            <span>{nextStep.ctaLabel}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </section>

      {/* 03 · QUICK ACTIONS */}
      <section className="home-section" aria-labelledby="quick-actions-heading">
        <div className="home-section-head">
          <h2 className="home-section-title" id="quick-actions-heading">
            Quick Actions
          </h2>
        </div>

        <div className="home-actions-grid">
          <button
            type="button"
            className="home-action-card"
            onClick={() => onNavigate('knowledge')}
          >
            <span className="home-action-icon">
              <FileSearch size={18} />
            </span>
            <div className="home-action-body">
              <span className="home-action-kicker">Ask &amp; Verify</span>
              <strong>Knowledge Desk</strong>
              <span>Upload PDFs &amp; get cited answers</span>
            </div>
            <ArrowRight size={16} className="home-action-arrow" />
          </button>

          <button
            type="button"
            className="home-action-card"
            onClick={() => onNavigate('learn')}
          >
            <span className="home-action-icon">
              <Sparkles size={18} />
            </span>
            <div className="home-action-body">
              <span className="home-action-kicker">Create Lesson</span>
              <strong>VoxLearn</strong>
              <span>Visual stories, guides &amp; simulations</span>
            </div>
            <ArrowRight size={16} className="home-action-arrow" />
          </button>

          <button
            type="button"
            className="home-action-card"
            onClick={() => onNavigate('studio')}
          >
            <span className="home-action-icon">
              <Gamepad2 size={18} />
            </span>
            <div className="home-action-body">
              <span className="home-action-kicker">Rehearse &amp; Prove</span>
              <strong>Practice Workspace</strong>
              <span>Escape rooms, labs &amp; scenario missions</span>
            </div>
            <ArrowRight size={16} className="home-action-arrow" />
          </button>
        </div>
      </section>

      {/* Weak Concepts & Daily Challenge */}
      {mastery.weakConcepts.length > 0 && (
        <section className="home-section" aria-labelledby="weak-concepts-heading">
          <div className="home-section-head">
            <div>
              <h2 className="home-section-title" id="weak-concepts-heading">
                Weak Concepts to Practice
              </h2>
              <p className="home-section-sub">
                Topics below 80% mastery from your recent reading or practice sessions.
              </p>
            </div>
          </div>
          <div className="home-smart-start" style={{ justifyContent: 'flex-start' }}>
            {mastery.weakConcepts.map((wc) => (
              <button
                key={wc}
                type="button"
                className="home-intent-pill"
                onClick={() =>
                  onLaunchPlayForge ? onLaunchPlayForge(wc) : onNavigate('studio')
                }
              >
                <Gamepad2 size={13} />
                <span>Practice: {wc}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 04 · CONTINUE LEARNING */}
      <section className="home-section" aria-labelledby="continue-heading">
        <div className="home-section-head">
          <div>
            <h2 className="home-section-title" id="continue-heading">
              Continue Learning
            </h2>
            <p className="home-section-sub">
              Pick up saved lessons and playable games offline.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => (onOpenPacks ? onOpenPacks() : onNavigate('library'))}
          >
            View Library ({totalPacksCount + recentGames.length})
          </button>
        </div>

        {hasContinueItems ? (
          <div className="home-continue-grid">
            {recentPacks.map((pack) => (
              <div
                key={pack.id}
                className="home-continue-card"
                role="button"
                tabIndex={0}
                onClick={() => (onOpenPacks ? onOpenPacks() : onNavigate('library'))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (onOpenPacks) onOpenPacks();
                    else onNavigate('library');
                  }
                }}
              >
                <div className="home-continue-top">
                  <span className="home-type-tag">{pack.mode.toUpperCase()}</span>
                  <span className="home-date">
                    <Clock size={11} />
                    {new Date(pack.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
                <h3 className="home-continue-title">{pack.title}</h3>
                <p className="home-continue-desc">{pack.content.introduction}</p>
                <span className="home-continue-link">
                  Resume lesson <ArrowRight size={13} />
                </span>
              </div>
            ))}

            {recentGames.map((game) => (
              <div
                key={game.id}
                className="home-continue-card"
                role="button"
                tabIndex={0}
                onClick={() =>
                  onLaunchPlayForge
                    ? onLaunchPlayForge(game.spec.topic)
                    : onNavigate('studio')
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (onLaunchPlayForge) onLaunchPlayForge(game.spec.topic);
                    else onNavigate('studio');
                  }
                }}
              >
                <div className="home-continue-top">
                  <span className="home-type-tag">
                    {game.completed ? `PLAYFORGE · ${game.bestScore}%` : 'PLAYFORGE GAME'}
                  </span>
                  <span className="home-date">
                    <Gamepad2 size={11} />
                    {game.spec.mode.replace('_', ' ')}
                  </span>
                </div>
                <h3 className="home-continue-title">{game.spec.title}</h3>
                <p className="home-continue-desc">{game.spec.description}</p>
                <span className="home-continue-link">
                  Resume game <ArrowRight size={13} />
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="home-empty-card">
            <BookOpen size={22} className="home-empty-icon" />
            <div>
              <strong>No saved lessons or games yet</strong>
              <p>
                Start with a Smart Start option above—everything you create saves
                locally for offline access.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
