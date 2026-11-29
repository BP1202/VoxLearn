import { useState } from 'react';
import {
  ChevronLeft,
  Copy,
  Eye,
  FlaskConical,
  Layers,
  Sparkles,
} from 'lucide-react';
import { AppRenderer } from '../../components/runtime/AppRenderer';
import {
  generateAppUUID,
  saveApp,
  saveTestRun,
} from '../../lib/appStorage';
import { CURATED_CATALOG } from '../../lib/curatedCatalog';
import { runAppTests } from '../../lib/testRunner';
import type { CreateSpaceAppSpec, SavedAppRecord } from '../../types/appSpec';
import type { NavSection } from '../../types';
import './Catalog.css';

interface CatalogProps {
  onNavigate: (section: NavSection) => void;
  onCloneToStudio?: (saved: SavedAppRecord) => void;
}

export function Catalog({ onNavigate, onCloneToStudio }: CatalogProps) {
  const [previewSpec, setPreviewSpec] = useState<CreateSpaceAppSpec | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);

  async function handleCloneTemplate(template: CreateSpaceAppSpec) {
    setCloningId(template.id);
    try {
      const now = Date.now();
      const cloned: CreateSpaceAppSpec = {
        ...template,
        id: generateAppUUID(),
        meta: {
          ...template.meta,
          createdAt: now,
          updatedAt: now,
        },
      };
      const saved = await saveApp(cloned, 'curated');
      const report = runAppTests(cloned);
      await saveTestRun(report);

      if (onCloneToStudio) {
        onCloneToStudio(saved);
      } else {
        onNavigate('library');
      }
    } finally {
      setCloningId(null);
    }
  }

  if (previewSpec) {
    return (
      <main className="cs-catalog" aria-label="Starter App Preview">
        <div className="cs-catalog-preview-bar">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setPreviewSpec(null)}
          >
            <ChevronLeft size={16} />
            <span>Back to Starter Catalog</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={cloningId === previewSpec.id}
            onClick={() => handleCloneTemplate(previewSpec)}
          >
            <Copy size={15} />
            <span>Clone & Customize</span>
          </button>
        </div>

        <AppRenderer
          spec={previewSpec}
          persistRecords={false}
          showTestRunner={true}
        />
      </main>
    );
  }

  return (
    <main className="cs-catalog" aria-label="Curated Starter Catalog">
      <header className="cs-catalog-header">
        <div>
          <span className="cs-apps-kicker">
            <Sparkles size={11} /> VoxLearn · Offline Templates
          </span>
          <h1 className="cs-apps-title">Starter Catalog</h1>
          <p className="cs-apps-subtitle">
            Original, verified mini-application blueprints ready to run offline.
            Preview any tool or clone it into your workspace to customize.
          </p>
        </div>
      </header>

      <div className="cs-catalog-grid">
        {CURATED_CATALOG.map((template) => (
          <article key={template.id} className="cs-catalog-card">
            <div className="cs-catalog-card-top">
              <span className="cs-saved-cat-badge">
                {template.meta.category}
              </span>
              <span className="cs-catalog-test-count">
                <FlaskConical size={12} /> {template.testCases.length} tests
              </span>
            </div>

            <h3 className="cs-catalog-card-title">{template.meta.name}</h3>
            <p className="cs-catalog-card-desc">{template.meta.description}</p>

            <div className="cs-catalog-specs-meta">
              <span>
                <Layers size={12} /> {template.entities[0]?.fields.length ?? 0}{' '}
                fields
              </span>
              <span>·</span>
              <span>{template.computedMetrics.length} metrics</span>
              <span>·</span>
              <span>{template.rules.length} rules</span>
            </div>

            <div className="cs-catalog-card-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPreviewSpec(template)}
              >
                <Eye size={14} />
                <span>Preview</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm cs-clone-btn"
                disabled={cloningId === template.id}
                onClick={() => handleCloneTemplate(template)}
              >
                <Copy size={14} />
                <span>
                  {cloningId === template.id ? 'Cloning...' : 'Clone & Edit'}
                </span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

