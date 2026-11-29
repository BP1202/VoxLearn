import { useState, useEffect } from 'react';
import {
  Search,
  BookOpen,
  Sparkles,
  Plus,
  Trash2,
  Cpu,
  Cloud,
  Film,
  ListOrdered,
  Building2,
  GitBranch,
  Trophy,
  ArrowRight,
  ChevronLeft,
} from 'lucide-react';
import { getAllLearningPacks, deleteLearningPack } from '../../lib/storage.ts';
import { ExperienceViewer } from '../../components/ui/ExperienceViewer.tsx';
import type { LearningModeId, NavSection, LearningPack } from '../../types/index.ts';
import './Library.css';

type ModeFilter = 'all' | LearningModeId;

const MODE_FILTERS: { id: ModeFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'story', label: 'Story' },
  { id: 'storyboard', label: 'Storyboard' },
  { id: 'tutorial', label: 'Tutorial' },
  { id: 'memory-palace', label: 'Memory Palace' },
  { id: 'simulation', label: 'Simulation' },
  { id: 'quiz', label: 'Quiz' },
];

interface LibraryProps {
  onNavigate: (section: NavSection) => void;
  onOpenPack?: (pack: LearningPack) => void;
  onSendToStudio?: (prompt: string) => void;
}

export function Library({ onNavigate, onSendToStudio }: LibraryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ModeFilter>('all');
  const [packs, setPacks] = useState<LearningPack[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPack, setSelectedPack] = useState<LearningPack | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAllLearningPacks().then((loaded) => {
      if (!cancelled) {
        setPacks(loaded);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this saved learning pack?')) {
      await deleteLearningPack(id);
      setPacks((prev) => prev.filter((p) => p.id !== id));
      if (selectedPack?.id === id) {
        setSelectedPack(null);
      }
    }
  }

  function getModeIcon(mode: LearningModeId) {
    switch (mode) {
      case 'story':
        return <BookOpen size={15} />;
      case 'storyboard':
        return <Film size={15} />;
      case 'tutorial':
        return <ListOrdered size={15} />;
      case 'memory-palace':
        return <Building2 size={15} />;
      case 'simulation':
        return <GitBranch size={15} />;
      case 'quiz':
        return <Trophy size={15} />;
    }
  }

  const query = searchQuery.trim().toLowerCase();
  const filteredPacks = packs.filter((pack) => {
    const matchesFilter = activeFilter === 'all' || pack.mode === activeFilter;
    if (!matchesFilter) return false;
    if (!query) return true;
    return (
      pack.title.toLowerCase().includes(query) ||
      pack.topic.toLowerCase().includes(query) ||
      (pack.content.introduction && pack.content.introduction.toLowerCase().includes(query))
    );
  });

  const hasAnyPacks = packs.length > 0;
  const hasFilteredResults = filteredPacks.length > 0;

  // If a pack is selected to view
  if (selectedPack) {
    return (
      <div className="library" aria-label="Viewing Learning Pack">
        <div className="view-pack-top-bar">
          <button
            className="btn btn-secondary back-to-lib-btn"
            onClick={() => setSelectedPack(null)}
          >
            <ChevronLeft size={16} />
            <span>Back to Library</span>
          </button>
        </div>

        <ExperienceViewer
          experience={selectedPack.content}
          actualSource={selectedPack.actualSource}
          onReset={() => setSelectedPack(null)}
          isSaved={true}
          onOpenStudioWithPrompt={onSendToStudio}
        />
      </div>
    );
  }

  return (
    <div className="library" aria-label="My Library">
      <div className="library-header">
        <div>
          <h1 className="library-title">My Library</h1>
          <p className="library-subtitle">
            Your saved learning experiences — stored locally on your device for offline access.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => onNavigate('learn')}
          aria-label="Create a new learning experience"
        >
          <Plus size={16} />
          New experience
        </button>
      </div>

      {/* Search + filter bar */}
      <div className="library-controls" role="search" aria-label="Search and filter packs">
        <div className="library-search-wrap">
          <span className="library-search-icon" aria-hidden="true">
            <Search size={16} />
          </span>
          <input
            type="search"
            className="library-search-input"
            placeholder="Search your saved packs by topic or title…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search learning packs"
            disabled={!hasAnyPacks}
          />
        </div>
        <div
          className="library-filter-group"
          role="group"
          aria-label="Filter by mode"
        >
          {MODE_FILTERS.map((f) => (
            <button
              key={f.id}
              className={`library-filter-btn${activeFilter === f.id ? ' active' : ''}`}
              onClick={() => setActiveFilter(f.id)}
              aria-pressed={activeFilter === f.id}
              disabled={!hasAnyPacks}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="library-loading" role="status">
          <div className="library-empty-title">Loading your learning packs…</div>
        </div>
      )}

      {/* Populated Saved Packs Grid */}
      {!isLoading && hasFilteredResults && (
        <div className="library-grid" role="list" aria-label="Saved learning packs">
          {filteredPacks.map((pack) => (
            <div
              key={pack.id}
              className="pack-card"
              role="listitem"
              onClick={() => setSelectedPack(pack)}
            >
              <div className="pack-card-header">
                <span className="badge badge-info pack-mode-badge">
                  {getModeIcon(pack.mode)}
                  {pack.mode.toUpperCase()}
                </span>

                {pack.actualSource === 'on_device' ? (
                  <span className="badge badge-success pack-source-badge" title="Generated completely on-device">
                    <Cpu size={12} />
                    LOCAL
                  </span>
                ) : (
                  <span className="badge badge-accent pack-source-badge" title="Generated via Cloud AI">
                    <Cloud size={12} />
                    CLOUD
                  </span>
                )}
              </div>

              <h3 className="pack-card-title">{pack.title}</h3>
              <p className="pack-card-intro">{pack.content.introduction}</p>

              <div className="pack-card-tags">
                <span className="pack-tag">{pack.audience}</span>
                <span className="pack-tag">{pack.difficulty}</span>
                <span className="pack-date">
                  {new Date(pack.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </div>

              <div className="pack-card-footer">
                <span className="pack-open-link">
                  Open experience <ArrowRight size={14} />
                </span>

                <button
                  className="pack-delete-btn"
                  onClick={(e) => handleDelete(pack.id, e)}
                  title="Delete learning pack"
                  aria-label={`Delete ${pack.title}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No matching results for active filter */}
      {!isLoading && hasAnyPacks && !hasFilteredResults && (
        <div className="library-no-match">
          <div className="library-empty-title">No matching learning packs found</div>
          <p className="library-empty-text">
            Try adjusting your search query or switching the mode filter.
          </p>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setSearchQuery('');
              setActiveFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Genuine Empty state */}
      {!isLoading && !hasAnyPacks && (
        <div className="library-empty" role="status" aria-label="Library is empty">
          <div className="library-empty-visual" aria-hidden="true">
            <div className="library-empty-icon-bg">
              <BookOpen size={40} />
            </div>
            <div className="library-empty-icon-accent">
              <Sparkles size={16} color="#fff" />
            </div>
          </div>

          <h2 className="library-empty-title">Your library is empty</h2>
          <p className="library-empty-text">
            Create your first learning experience and save it here.
            All packs are stored locally on your device — available offline.
          </p>

          <div className="library-empty-features" aria-label="Library features">
            {[
              'Search and filter your saved packs',
              'Access saved packs offline',
              'Preserves your on-device learning history',
              'Delete packs you no longer need',
            ].map((feature) => (
              <div key={feature} className="library-empty-feature">
                <span className="library-empty-feature-dot" aria-hidden="true" />
                {feature}
              </div>
            ))}
          </div>

          <button
            className="btn btn-primary"
            onClick={() => onNavigate('learn')}
            aria-label="Go to Create Experience screen"
          >
            <Sparkles size={16} />
            Create your first experience
          </button>
        </div>
      )}
    </div>
  );
}
