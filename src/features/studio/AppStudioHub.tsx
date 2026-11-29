import { useState } from 'react';
import { LayoutGrid, Wand2 } from 'lucide-react';
import { CreateStudio } from './CreateStudio';
import { Catalog } from '../marketplace/Catalog';
import type { SavedAppRecord } from '../../types/appSpec';
import type { NavSection } from '../../types';

interface AppStudioHubProps {
  onNavigate: (section: NavSection) => void;
  initialSavedApp?: SavedAppRecord | null;
  initialPrompt?: string;
}

export function AppStudioHub({
  onNavigate,
  initialSavedApp = null,
  initialPrompt = '',
}: AppStudioHubProps) {
  const [tab, setTab] = useState<'builder' | 'catalog'>('builder');
  const [studioApp, setStudioApp] = useState<SavedAppRecord | null>(
    initialSavedApp
  );

  function handleCloneToBuilder(saved: SavedAppRecord) {
    setStudioApp(saved);
    setTab('builder');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div
        className="cs-view-tabs"
        role="tablist"
        aria-label="App Studio modes"
        style={{ maxWidth: 1380, margin: '0 auto', width: '100%' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'builder'}
          className={`cs-view-tab ${tab === 'builder' ? 'active' : ''}`}
          onClick={() => setTab('builder')}
        >
          <Wand2 size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          App Builder
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'catalog'}
          className={`cs-view-tab ${tab === 'catalog' ? 'active' : ''}`}
          onClick={() => setTab('catalog')}
        >
          <LayoutGrid
            size={14}
            style={{ marginRight: 6, verticalAlign: 'middle' }}
          />
          Starter Catalog
        </button>
      </div>

      {tab === 'builder' ? (
        <CreateStudio
          key={studioApp?.id ?? `prompt-${initialPrompt.slice(0, 20)}`}
          initialSavedApp={studioApp}
          initialPrompt={initialPrompt}
        />
      ) : (
        <Catalog
          onNavigate={onNavigate}
          onCloneToStudio={handleCloneToBuilder}
        />
      )}
    </div>
  );
}

