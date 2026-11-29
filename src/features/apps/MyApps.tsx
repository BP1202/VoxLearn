import { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  Cloud,
  Copy,
  Cpu,
  Download,
  FolderOpen,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import { AppRenderer } from '../../components/runtime/AppRenderer';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import {
  deleteApp,
  duplicateApp,
  exportAppPackageJson,
  getAllApps,
  parseImportedAppPackage,
  renameApp,
  saveApp,
  saveTestRun,
} from '../../lib/appStorage';
import { runAppTests } from '../../lib/testRunner';
import type { AppCategory, SavedAppRecord } from '../../types/appSpec';
import type { NavSection } from '../../types';
import './MyApps.css';

type CategoryFilter = 'all' | AppCategory;

const CATEGORY_FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'finance', label: 'Finance' },
  { id: 'education', label: 'Education' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'custom', label: 'Custom' },
];

interface MyAppsProps {
  onNavigate: (section: NavSection) => void;
  onOpenInStudio?: (saved: SavedAppRecord) => void;
  initialOpenAppId?: string | null;
}

export function MyApps({
  onNavigate,
  onOpenInStudio,
  initialOpenAppId = null,
}: MyAppsProps) {
  const isOnline = useOnlineStatus();
  const [apps, setApps] = useState<SavedAppRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [activeApp, setActiveApp] = useState<SavedAppRecord | null>(null);

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAllApps()
      .then((loaded) => {
        if (!cancelled) {
          setApps(loaded);
          if (initialOpenAppId) {
            const match = loaded.find((a) => a.id === initialOpenAppId);
            if (match) setActiveApp(match);
          }
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load saved apps from IndexedDB.'
          );
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialOpenAppId]);

  function flashStatus(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2800);
  }

  async function refreshList() {
    const loaded = await getAllApps();
    setApps(loaded);
  }

  async function handleRenameSubmit(appId: string) {
    setError(null);
    try {
      const updated = await renameApp(appId, renameDraft);
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      if (activeApp?.id === appId) setActiveApp(updated);
      setRenamingId(null);
      setRenameDraft('');
      flashStatus('App renamed (all saved records preserved).');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Rename failed.');
    }
  }

  async function handleDuplicate(appId: string) {
    setError(null);
    try {
      const copy = await duplicateApp(appId, true);
      await refreshList();
      flashStatus(`Duplicated "${copy.spec.meta.name}" with its records.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Duplicate failed.');
    }
  }

  function handleExport(saved: SavedAppRecord) {
    const json = exportAppPackageJson(saved.spec);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const slug =
      saved.spec.meta.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'createspace-app';

    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.createspace.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashStatus(`Exported ${slug}.createspace.json`);
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    try {
      const text = await file.text();
      const validatedSpec = parseImportedAppPackage(text);
      const saved = await saveApp(validatedSpec, 'curated');
      const report = runAppTests(validatedSpec);
      await saveTestRun(report);
      await refreshList();
      flashStatus(`Imported "${saved.spec.meta.name}" successfully.`);
    } catch (err: unknown) {
      setError(
        `Import failed: ${
          err instanceof Error ? err.message : 'Invalid CreateSpace app package.'
        }`
      );
    }
  }

  async function handleDelete(saved: SavedAppRecord) {
    if (
      !window.confirm(
        `Delete "${saved.spec.meta.name}" and all of its locally stored records?`
      )
    ) {
      return;
    }
    setError(null);
    await deleteApp(saved.id);
    setApps((prev) => prev.filter((a) => a.id !== saved.id));
    if (activeApp?.id === saved.id) setActiveApp(null);
    flashStatus('App deleted.');
  }

  if (activeApp) {
    return (
      <main className="cs-my-apps" aria-label="Running VoxLearn App">
        <div className="cs-active-app-bar">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setActiveApp(null)}
          >
            <ChevronLeft size={16} />
            <span>Back to My Apps</span>
          </button>

          <div className="cs-active-app-actions">
            {onOpenInStudio && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onOpenInStudio(activeApp)}
              >
                <Wand2 size={15} />
                <span>Customize in Studio</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleExport(activeApp)}
            >
              <Download size={15} />
              <span>Export</span>
            </button>
          </div>
        </div>

        <AppRenderer
          spec={activeApp.spec}
          persistRecords={true}
          showTestRunner={true}
          isOffline={!isOnline}
        />
      </main>
    );
  }

  const filteredApps = apps.filter((a) => {
    if (categoryFilter !== 'all' && a.spec.meta.category !== categoryFilter) {
      return false;
    }
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      return (
        a.spec.meta.name.toLowerCase().includes(q) ||
        a.spec.meta.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <main className="cs-my-apps" aria-label="My Apps Library">
      <header className="cs-apps-header">
        <div>
          <div className="cs-apps-status-row">
            <span className="cs-apps-kicker">VoxLearn · Local Ownership</span>
            <span className={`cs-conn-pill ${isOnline ? 'online' : 'offline'}`}>
              {isOnline ? (
                'Online · Offline Runtime Ready'
              ) : (
                <>
                  <WifiOff size={12} /> Offline Mode · Saved Apps Active
                </>
              )}
            </span>
          </div>
          <h1 className="cs-apps-title">My Apps</h1>
          <p className="cs-apps-subtitle">
            All your created and cloned mini-applications live locally in
            IndexedDB and operate without internet or AI calls.
          </p>
        </div>

        <div className="cs-apps-header-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.createspace.json,application/json"
            onChange={handleImportFile}
            className="cs-hidden-file"
            aria-label="Import CreateSpace app package JSON"
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('studio')}
          >
            <Plus size={15} />
            <span>New App</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="cs-error-banner" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div className="cs-status-toast" role="status">
          <Check size={15} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="cs-apps-toolbar">
        <div className="cs-apps-search">
          <Search size={15} className="cs-apps-search-icon" />
          <input
            type="search"
            className="cs-input"
            placeholder="Search saved apps..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search saved apps"
          />
        </div>

        <div className="cs-cat-filters" role="tablist" aria-label="Filter apps by category">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={categoryFilter === cat.id}
              className={`cs-cat-pill ${categoryFilter === cat.id ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Apps Grid */}
      {isLoading ? (
        <div className="cs-apps-empty">Loading your saved apps...</div>
      ) : filteredApps.length === 0 ? (
        <div className="cs-apps-empty">
          <FolderOpen size={32} className="cs-empty-icon" />
          <h3>No matching VoxLearn apps</h3>
          <p>
            Create a new tool in VoxLearn Studio, clone a template from the
            Starter Catalog, or import a <code>.createspace.json</code> package.
          </p>
          <div className="cs-empty-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('studio')}
            >
              <Wand2 size={15} /> Open VoxLearn Studio
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('studio')}
            >
              <Sparkles size={15} /> Browse Starter Catalog
            </button>
          </div>
        </div>
      ) : (
        <div className="cs-apps-grid">
          {filteredApps.map((saved) => {
            const isRenaming = renamingId === saved.id;
            return (
              <article key={saved.id} className="cs-app-card">
                <div className="cs-app-card-top">
                  <span className="cs-saved-cat-badge">
                    {saved.spec.meta.category}
                  </span>
                  <span className="cs-app-source-tag">
                    {saved.actualSource === 'on_device' ? (
                      <>
                        <Cpu size={12} /> On-Device
                      </>
                    ) : saved.actualSource === 'in_cloud' ? (
                      <>
                        <Cloud size={12} /> Cloud
                      </>
                    ) : (
                      <>
                        <Layers size={12} /> Catalog
                      </>
                    )}
                  </span>
                </div>

                {isRenaming ? (
                  <div className="cs-rename-row">
                    <input
                      type="text"
                      className="cs-input"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      aria-label="New app name"
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleRenameSubmit(saved.id)}
                      aria-label="Save new name"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setRenamingId(null)}
                      aria-label="Cancel rename"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <h3 className="cs-app-card-title">{saved.spec.meta.name}</h3>
                )}

                <p className="cs-app-card-desc">{saved.spec.meta.description}</p>

                <div className="cs-app-card-meta">
                  {saved.spec.entities.length} entity ·{' '}
                  {saved.spec.computedMetrics.length} metrics · Updated{' '}
                  {new Date(saved.updatedAt).toLocaleDateString()}
                </div>

                <div className="cs-app-card-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm cs-open-app-btn"
                    onClick={() => setActiveApp(saved)}
                  >
                    Open App
                  </button>
                  <button
                    type="button"
                    className="cs-icon-action"
                    onClick={() => {
                      setRenamingId(saved.id);
                      setRenameDraft(saved.spec.meta.name);
                    }}
                    title="Rename app (preserves records)"
                    aria-label={`Rename ${saved.spec.meta.name}`}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="cs-icon-action"
                    onClick={() => handleDuplicate(saved.id)}
                    title="Duplicate app (with records)"
                    aria-label={`Duplicate ${saved.spec.meta.name}`}
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    className="cs-icon-action"
                    onClick={() => handleExport(saved)}
                    title="Export .createspace.json"
                    aria-label={`Export ${saved.spec.meta.name}`}
                  >
                    <Download size={14} />
                  </button>
                  <button
                    type="button"
                    className="cs-icon-action danger"
                    onClick={() => handleDelete(saved)}
                    title="Delete app"
                    aria-label={`Delete ${saved.spec.meta.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

