import { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  FlaskConical,
  FolderOpen,
  Loader2,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Wand2,
  XCircle,
} from 'lucide-react';
import { AppRenderer } from '../../components/runtime/AppRenderer';
import {
  generateAppSpec,
  modifyAppSpec,
} from '../../lib/appArchitect';
import {
  getAllApps,
  getTestRun,
  saveApp,
  saveTestRun,
} from '../../lib/appStorage';
import { runAppTests } from '../../lib/testRunner';
import {
  THEME_ACCENTS,
  type AppFieldType,
  type CreateSpaceAppSpec,
  type SavedAppRecord,
  type TestRunReport,
} from '../../types/appSpec';
import type { AppInferenceMode, AppInferenceSource } from '../../types';
import './CreateStudio.css';

const MAX_PROMPT_LENGTH = 3000;

const STARTER_PROBLEMS: { label: string; prompt: string }[] = [
  {
    label: 'Personal Expense Manager',
    prompt:
      'Build a personal expense manager where I can log expenses with title, amount, category (Food, Transport, Bills, Other), and date, see total spend and a category breakdown chart, and get a warning alert if total spending exceeds 500.',
  },
  {
    label: 'School Attendance Tracker',
    prompt:
      'Create a school attendance manager for teachers to record student name, date, status (Present, Absent, Late), and notes, with KPI counts for total records and absent count plus an alert when absences exceed 3.',
  },
  {
    label: 'Equipment Maintenance Log',
    prompt:
      'Build an equipment maintenance tracker with machine name, service type (Inspection, Repair, Calibration), cost, next due date, and completed status, plus total maintenance cost and overdue/high-cost alerts.',
  },
  {
    label: 'Inventory & Stock Calculator',
    prompt:
      'Create a small business inventory manager to track item name, SKU, quantity in stock, unit price, and category, with a stock value KPI, low-stock alert when quantity is below 5, and a quick margin calculator.',
  },
];

interface CreateStudioProps {
  initialSavedApp?: SavedAppRecord | null;
  initialPrompt?: string;
}

export function CreateStudio({
  initialSavedApp = null,
  initialPrompt = '',
}: CreateStudioProps) {
  const [problemPrompt, setProblemPrompt] = useState(
    initialSavedApp?.prompt ?? initialPrompt ?? ''
  );
  const [inferenceMode, setInferenceMode] =
    useState<AppInferenceMode>('prefer_on_device');
  const [cloudConsent, setCloudConsent] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [progressDetail, setProgressDetail] = useState('');
  const [downloadProgress, setDownloadProgress] = useState<number | undefined>(
    undefined
  );
  const [error, setError] = useState<string | null>(null);

  const [currentSpec, setCurrentSpec] = useState<CreateSpaceAppSpec | null>(
    initialSavedApp?.spec ?? null
  );
  const [actualSource, setActualSource] = useState<AppInferenceSource>(
    initialSavedApp?.actualSource === 'in_cloud' ? 'in_cloud' : 'on_device'
  );
  const [testReport, setTestReport] = useState<TestRunReport | null>(() =>
    initialSavedApp ? runAppTests(initialSavedApp.spec) : null
  );
  const [isSaved, setIsSaved] = useState(Boolean(initialSavedApp));

  // Customization & AI refinement state
  const [modifyPrompt, setModifyPrompt] = useState('');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<AppFieldType>('text');

  // Saved Apps library state (createspace_ai_db)
  const [savedApps, setSavedApps] = useState<SavedAppRecord[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAllApps()
      .then((apps) => {
        if (!cancelled) {
          setSavedApps(apps);
          setStorageError(null);
          setIsLoadingSaved(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setStorageError(
            err instanceof Error
              ? err.message
              : 'Failed to load saved apps from local storage.'
          );
          setIsLoadingSaved(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const trimmedPrompt = problemPrompt.trim();
  const consentOk =
    inferenceMode === 'only_on_device' || cloudConsent === true;
  const canGenerate = trimmedPrompt.length > 0 && consentOk && !isGenerating;

  async function handleBuildApp() {
    if (!canGenerate) return;

    setError(null);
    setIsGenerating(true);
    setIsSaved(false);
    setProgressDetail('Initializing VoxLearn Architect...');
    setDownloadProgress(undefined);

    try {
      const result = await generateAppSpec(
        {
          problemDescription: trimmedPrompt,
          inferenceMode,
          allowCloudFallback: cloudConsent,
        },
        (_stage, detail, progress) => {
          if (detail) setProgressDetail(detail);
          if (progress !== undefined) setDownloadProgress(progress);
        }
      );

      setCurrentSpec(result.spec);
      setActualSource(result.actualSource);
      setTestReport(result.testReport);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to generate application specification.'
      );
    } finally {
      setIsGenerating(false);
      setProgressDetail('');
      setDownloadProgress(undefined);
    }
  }

  async function handleModifyWithAI() {
    if (!currentSpec || !modifyPrompt.trim() || !consentOk || isGenerating) {
      return;
    }

    setError(null);
    setIsGenerating(true);
    setProgressDetail('Applying requested changes to your app...');
    setDownloadProgress(undefined);

    try {
      const result = await modifyAppSpec(
        currentSpec,
        modifyPrompt.trim(),
        inferenceMode,
        cloudConsent,
        (_stage, detail, progress) => {
          if (detail) setProgressDetail(detail);
          if (progress !== undefined) setDownloadProgress(progress);
        }
      );

      setCurrentSpec(result.spec);
      setActualSource(result.actualSource);
      setTestReport(result.testReport);
      setModifyPrompt('');
      if (isSaved) {
        await saveApp(result.spec, result.actualSource, trimmedPrompt);
        await saveTestRun(result.testReport);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to modify application specification.'
      );
    } finally {
      setIsGenerating(false);
      setProgressDetail('');
    }
  }

  async function handleSaveApp() {
    if (!currentSpec) return;
    try {
      setStorageError(null);
      await saveApp(currentSpec, actualSource, trimmedPrompt);
      const report = testReport ?? runAppTests(currentSpec);
      await saveTestRun(report);
      setTestReport(report);
      setIsSaved(true);
      const refreshed = await getAllApps();
      setSavedApps(refreshed);
    } catch (err: unknown) {
      setStorageError(
        err instanceof Error
          ? err.message
          : 'Failed to save app to local IndexedDB.'
      );
    }
  }

  async function handleReopenSavedApp(saved: SavedAppRecord) {
    setError(null);
    setStorageError(null);
    setCurrentSpec(saved.spec);
    setActualSource(saved.actualSource === 'in_cloud' ? 'in_cloud' : 'on_device');
    setProblemPrompt(saved.prompt ?? '');
    setIsSaved(true);

    try {
      const storedReport = await getTestRun(saved.id);
      setTestReport(storedReport ?? runAppTests(saved.spec));
    } catch {
      setTestReport(runAppTests(saved.spec));
    }
  }

  function handleUpdateMeta(patch: Partial<CreateSpaceAppSpec['meta']>) {
    if (!currentSpec) return;
    const updated: CreateSpaceAppSpec = {
      ...currentSpec,
      meta: {
        ...currentSpec.meta,
        ...patch,
        updatedAt: Date.now(),
      },
    };
    setCurrentSpec(updated);
    setIsSaved(false);
  }

  function handleQuickAddField() {
    if (!currentSpec || !newFieldLabel.trim()) return;
    const label = newFieldLabel.trim();
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || `field_${Date.now()}`;

    const primaryEntity = currentSpec.entities[0];
    if (!primaryEntity) return;
    if (primaryEntity.fields.some((f) => f.key === key)) {
      setError(`Field "${key}" already exists.`);
      return;
    }

    const newField = {
      key,
      label,
      type: newFieldType,
      required: false,
      options: newFieldType === 'select' ? ['Option 1', 'Option 2'] : undefined,
    };

    const updatedEntities = currentSpec.entities.map((ent, idx) =>
      idx === 0 ? { ...ent, fields: [...ent.fields, newField] } : ent
    );

    const updatedViews = currentSpec.views.map((view) => ({
      ...view,
      blocks: view.blocks.map((block) =>
        block.type === 'record_table' && block.entityId === primaryEntity.id
          ? { ...block, columns: [...block.columns, key] }
          : block
      ),
    }));

    setCurrentSpec({
      ...currentSpec,
      entities: updatedEntities,
      views: updatedViews,
      meta: { ...currentSpec.meta, updatedAt: Date.now() },
    });
    setNewFieldLabel('');
    setIsSaved(false);
  }

  function handleResetStudio() {
    setCurrentSpec(null);
    setTestReport(null);
    setError(null);
    setIsSaved(false);
  }

  return (
    <main className="cs-studio" aria-label="VoxLearn Studio">
      <header className="cs-studio-header">
        <div>
          <span className="cs-studio-kicker">VoxLearn · Studio</span>
          <h1 className="cs-studio-title">Creation Studio</h1>
          <p className="cs-studio-subtitle">
            Describe a workflow or problem. AI architects a validated,
            offline-ready mini-application you can customize, test, and own.
          </p>
        </div>

        {currentSpec && (
          <div className="cs-studio-header-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleResetStudio}
            >
              <RotateCcw size={15} />
              <span>New App</span>
            </button>
            <button
              type="button"
              className={`btn ${isSaved ? 'btn-secondary' : 'btn-primary'}`}
              onClick={handleSaveApp}
            >
              {isSaved ? <Check size={15} /> : <Bookmark size={15} />}
              <span>{isSaved ? 'Saved Offline' : 'Save App Locally'}</span>
            </button>
          </div>
        )}
      </header>

      <div className={`cs-studio-grid ${currentSpec ? 'has-preview' : ''}`}>
        {/* Left Column: Architect Controls & Customizer */}
        <section className="cs-studio-panel" aria-label="App Architect Controls">
          {!currentSpec ? (
            <div className="cs-card">
              <div className="cs-section-heading">
                <Sparkles size={18} className="cs-heading-icon" />
                <h2>1. Describe your tool</h2>
              </div>

              <textarea
                className="cs-prompt-textarea"
                rows={5}
                maxLength={MAX_PROMPT_LENGTH}
                value={problemPrompt}
                onChange={(e) => setProblemPrompt(e.target.value)}
                placeholder="Example: Build a personal expense manager with categories, monthly total KPI, and an alert when spending exceeds 500..."
                aria-label="Describe the application you want to create"
              />
              <div className="cs-char-count">
                {problemPrompt.length} / {MAX_PROMPT_LENGTH}
              </div>

              <div className="cs-starters">
                <span className="cs-starters-label">Starter Ideas:</span>
                <div className="cs-starter-chips">
                  {STARTER_PROBLEMS.map((st) => (
                    <button
                      key={st.label}
                      type="button"
                      className="cs-starter-chip"
                      onClick={() => setProblemPrompt(st.prompt)}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Privacy & Inference Mode */}
              <div className="cs-inference-box">
                <div className="cs-section-heading">
                  <Lock size={16} className="cs-heading-icon" />
                  <h3>2. AI Inference Mode</h3>
                </div>

                <div className="cs-mode-radios">
                  <label
                    className={`cs-radio-card ${
                      inferenceMode === 'only_on_device' ? 'selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="cs-inference-mode"
                      checked={inferenceMode === 'only_on_device'}
                      onChange={() => setInferenceMode('only_on_device')}
                    />
                    <div>
                      <strong>Private Local Mode (ONLY_ON_DEVICE)</strong>
                      <p>
                        Uses Chrome Gemini Nano strictly on-device. Never sends
                        prompts to cloud.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`cs-radio-card ${
                      inferenceMode === 'prefer_on_device' ? 'selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="cs-inference-mode"
                      checked={inferenceMode === 'prefer_on_device'}
                      onChange={() => setInferenceMode('prefer_on_device')}
                    />
                    <div>
                      <strong>Smart Hybrid Mode (PREFER_ON_DEVICE)</strong>
                      <p>
                        Tries Gemini Nano locally first; falls back to Gemini
                        Flash in cloud if needed.
                      </p>
                    </div>
                  </label>
                </div>

                {inferenceMode === 'prefer_on_device' && (
                  <label className="cs-consent-check">
                    <input
                      type="checkbox"
                      checked={cloudConsent}
                      onChange={(e) => setCloudConsent(e.target.checked)}
                    />
                    <span>
                      I consent to sending my app description to Google Cloud AI
                      only if on-device inference is unavailable.
                    </span>
                  </label>
                )}
              </div>

              {error && (
                <div className="cs-error-banner" role="alert">
                  <AlertTriangle size={16} />
                  <span>{error}</span>
                </div>
              )}

              {isGenerating && (
                <div className="cs-progress-box" role="status">
                  <Loader2 size={18} className="cs-spin" />
                  <div className="cs-progress-text">
                    <span>{progressDetail}</span>
                    {downloadProgress !== undefined && (
                      <div className="cs-progress-track">
                        <div
                          className="cs-progress-fill"
                          style={{
                            width: `${Math.round(downloadProgress * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary cs-build-btn"
                disabled={!canGenerate}
                onClick={handleBuildApp}
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={16} className="cs-spin" />
                    <span>Building App...</span>
                  </>
                ) : (
                  <>
                    <Wand2 size={16} />
                    <span>Generate Working App</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="cs-card cs-customizer-card">
              {/* Honest Source & Test Status */}
              <div className="cs-status-badges">
                <span
                  className={`cs-source-pill ${
                    actualSource === 'on_device' ? 'local' : 'cloud'
                  }`}
                >
                  {actualSource === 'on_device' ? (
                    <>
                      <Cpu size={13} /> Actual Source: ON_DEVICE (Gemini Nano)
                    </>
                  ) : (
                    <>
                      <Cloud size={13} /> Actual Source: IN_CLOUD (Gemini Flash)
                    </>
                  )}
                </span>

                {testReport && (
                  <span
                    className={`cs-test-pill ${
                      testReport.allPassed ? 'pass' : 'fail'
                    }`}
                  >
                    {testReport.allPassed ? (
                      <CheckCircle2 size={13} />
                    ) : (
                      <XCircle size={13} />
                    )}
                    <FlaskConical size={12} />
                    <span>
                      {testReport.passedTests}/{testReport.totalTests} Tests
                      Passed
                    </span>
                  </span>
                )}
              </div>

              {/* Visual Customizer */}
              <div className="cs-customizer-section">
                <h3 className="cs-customizer-title">
                  <Palette size={15} /> Customize App
                </h3>

                <label className="cs-field-label">
                  App Name
                  <input
                    type="text"
                    className="cs-input"
                    value={currentSpec.meta.name}
                    onChange={(e) => handleUpdateMeta({ name: e.target.value })}
                  />
                </label>

                <label className="cs-field-label">
                  Description
                  <input
                    type="text"
                    className="cs-input"
                    value={currentSpec.meta.description}
                    onChange={(e) =>
                      handleUpdateMeta({ description: e.target.value })
                    }
                  />
                </label>

                <div className="cs-accent-picker">
                  <span className="cs-field-label">Accent Color</span>
                  <div className="cs-accent-swatches">
                    {THEME_ACCENTS.map((accent) => (
                      <button
                        key={accent}
                        type="button"
                        className={`cs-swatch swatch-${accent} ${
                          currentSpec.meta.themeAccent === accent
                            ? 'active'
                            : ''
                        }`}
                        onClick={() => handleUpdateMeta({ themeAccent: accent })}
                        title={`Accent: ${accent}`}
                        aria-label={`Select ${accent} theme accent`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick Add Field */}
              <div className="cs-customizer-section">
                <h3 className="cs-customizer-title">
                  <Plus size={15} /> Add Field to{' '}
                  {currentSpec.entities[0]?.label ?? 'Entity'}
                </h3>
                <div className="cs-add-field-row">
                  <input
                    type="text"
                    className="cs-input"
                    placeholder="Field label (e.g. Location)"
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                  />
                  <select
                    className="cs-input cs-type-select"
                    value={newFieldType}
                    onChange={(e) =>
                      setNewFieldType(e.target.value as AppFieldType)
                    }
                    aria-label="New field type"
                  >
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                    <option value="boolean">Checkbox</option>
                    <option value="select">Select</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleQuickAddField}
                    disabled={!newFieldLabel.trim()}
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Iterative AI Modification */}
              <div className="cs-customizer-section">
                <h3 className="cs-customizer-title">
                  <Wand2 size={15} /> Refine with AI
                </h3>
                <textarea
                  className="cs-prompt-textarea"
                  rows={2}
                  value={modifyPrompt}
                  onChange={(e) => setModifyPrompt(e.target.value)}
                  placeholder='e.g. "Add a warning alert if total exceeds 1000" or "Add a tax calculator"'
                />
                {error && (
                  <div className="cs-error-banner" role="alert">
                    <AlertTriangle size={15} />
                    <span>{error}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!modifyPrompt.trim() || !consentOk || isGenerating}
                  onClick={handleModifyWithAI}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={14} className="cs-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Apply AI Update</span>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Saved Apps (when idle) OR Live Runtime Preview */}
        {!currentSpec ? (
          <section className="cs-studio-saved-panel" aria-label="Saved VoxLearn Apps">
            <div className="cs-card cs-saved-card">
              <div className="cs-section-heading">
                <FolderOpen size={17} className="cs-heading-icon" />
                <h2>Saved Apps ({savedApps.length})</h2>
              </div>

              {storageError && (
                <div className="cs-error-banner" role="alert">
                  <AlertTriangle size={15} />
                  <span>{storageError}</span>
                </div>
              )}

              {isLoadingSaved ? (
                <div className="cs-saved-empty">
                  <Loader2 size={15} className="cs-spin" />
                  <span>Loading saved apps...</span>
                </div>
              ) : savedApps.length === 0 ? (
                <div className="cs-saved-empty">
                  No saved apps yet. Generate an app on the left and click{' '}
                  <strong>Save App Locally</strong> to keep it offline.
                </div>
              ) : (
                <div className="cs-saved-apps-list">
                  {savedApps.map((saved) => (
                    <div key={saved.id} className="cs-saved-app-row">
                      <div className="cs-saved-app-info">
                        <div className="cs-saved-app-title">
                          <strong>{saved.spec.meta.name}</strong>
                          <span className="cs-saved-cat-badge">
                            {saved.spec.meta.category}
                          </span>
                        </div>
                        <p className="cs-saved-app-desc">
                          {saved.spec.meta.description}
                        </p>
                        <span className="cs-saved-app-meta">
                          {saved.actualSource === 'on_device'
                            ? 'On-Device'
                            : saved.actualSource === 'in_cloud'
                              ? 'Cloud Fallback'
                              : 'Curated'}{' '}
                          · Updated{' '}
                          {new Date(saved.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary cs-reopen-btn"
                        onClick={() => handleReopenSavedApp(saved)}
                      >
                        Open App
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="cs-studio-preview" aria-label="Live Application Preview">
            <AppRenderer
              spec={currentSpec}
              persistRecords={isSaved}
              showTestRunner={true}
            />
          </section>
        )}
      </div>
    </main>
  );
}

