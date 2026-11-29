import { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Layers,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type {
  AppRecord,
  CreateSpaceAppSpec,
  TestRunReport,
} from '../../types/appSpec';
import {
  deleteAppRecord,
  generateAppUUID,
  getAppRecords,
  saveAppRecord,
  saveTestRun,
} from '../../lib/appStorage';
import {
  computeAllMetrics,
  evaluateRules,
  type RecordDataMap,
} from '../../lib/rulesEngine';
import { runAppTests } from '../../lib/testRunner';
import { AppCopilotBar } from './AppCopilotBar';
import {
  AlertBannerBlockView,
  BarChartBlockView,
  CalculatorBlockView,
  KpiStripBlockView,
  RecordFormBlockView,
  RecordTableBlockView,
} from './ComponentRegistry';
import './AppRenderer.css';

interface AppRendererProps {
  spec: CreateSpaceAppSpec;
  persistRecords?: boolean;
  showTestRunner?: boolean;
  isOffline?: boolean;
}

export function AppRenderer({
  spec,
  persistRecords = true,
  showTestRunner = true,
  isOffline = false,
}: AppRendererProps) {
  const [activeViewId, setActiveViewId] = useState<string>(
    spec.views[0]?.id ?? ''
  );
  const [records, setRecords] = useState<AppRecord[]>([]);
  const [loadedForAppId, setLoadedForAppId] = useState<string | null>(null);
  const [testReport, setTestReport] = useState<TestRunReport | null>(null);
  const [showTestsPanel, setShowTestsPanel] = useState(false);

  const isLoadingRecords = persistRecords && loadedForAppId !== spec.id;

  // Load records from IndexedDB when running in persisted mode
  useEffect(() => {
    let cancelled = false;
    if (!persistRecords) {
      return;
    }

    getAppRecords(spec.id).then((loaded) => {
      if (!cancelled) {
        setRecords(loaded);
        setLoadedForAppId(spec.id);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [spec.id, persistRecords]);

  const entitiesById = useMemo(
    () => Object.fromEntries(spec.entities.map((e) => [e.id, e])),
    [spec.entities]
  );

  const metricsById = useMemo(
    () => Object.fromEntries(spec.computedMetrics.map((m) => [m.id, m])),
    [spec.computedMetrics]
  );

  const recordsByEntity = useMemo(() => {
    const grouped: Record<string, AppRecord[]> = {};
    const dataGrouped: Record<string, RecordDataMap[]> = {};
    for (const ent of spec.entities) {
      grouped[ent.id] = [];
      dataGrouped[ent.id] = [];
    }
    for (const rec of records) {
      if (!grouped[rec.entityId]) {
        grouped[rec.entityId] = [];
        dataGrouped[rec.entityId] = [];
      }
      grouped[rec.entityId].push(rec);
      dataGrouped[rec.entityId].push(rec.data);
    }
    return { grouped, dataGrouped };
  }, [records, spec.entities]);

  const metricValues = useMemo(
    () =>
      computeAllMetrics(spec.computedMetrics, recordsByEntity.dataGrouped),
    [spec.computedMetrics, recordsByEntity.dataGrouped]
  );

  const triggeredAlerts = useMemo(
    () =>
      evaluateRules(
        spec.rules,
        recordsByEntity.dataGrouped,
        metricValues
      ),
    [spec.rules, recordsByEntity.dataGrouped, metricValues]
  );

  async function handleAddRecord(
    entityId: string,
    data: Record<string, string | number | boolean>
  ) {
    if (persistRecords) {
      const saved = await saveAppRecord(spec.id, entityId, data);
      setRecords((prev) => [saved, ...prev]);
    } else {
      const now = Date.now();
      const memRec: AppRecord = {
        id: generateAppUUID(),
        appId: spec.id,
        entityId,
        data,
        createdAt: now,
        updatedAt: now,
      };
      setRecords((prev) => [memRec, ...prev]);
    }
  }

  async function handleDeleteRecord(recordId: string) {
    if (persistRecords) {
      await deleteAppRecord(recordId);
    }
    setRecords((prev) => prev.filter((r) => r.id !== recordId));
  }

  async function handleUpdateRecord(
    recordId: string,
    entityId: string,
    data: Record<string, string | number | boolean>
  ) {
    if (persistRecords) {
      const updated = await saveAppRecord(spec.id, entityId, data, recordId);
      setRecords((prev) =>
        prev.map((r) => (r.id === recordId ? updated : r))
      );
    } else {
      const now = Date.now();
      setRecords((prev) =>
        prev.map((r) =>
          r.id === recordId ? { ...r, data, updatedAt: now } : r
        )
      );
    }
  }

  async function handleRunTests() {
    const report = runAppTests(spec);
    setTestReport(report);
    setShowTestsPanel(true);
    if (persistRecords) {
      await saveTestRun(report);
    }
  }

  const activeView =
    spec.views.find((v) => v.id === activeViewId) ?? spec.views[0];
  const accentClass = `cs-accent-${spec.meta.themeAccent || 'indigo'}`;

  return (
    <div className={`cs-app-runtime ${accentClass}`}>
      {/* App Header */}
      <header className="cs-runtime-header">
        <div className="cs-runtime-title-row">
          <div className="cs-runtime-icon-badge" aria-hidden="true">
            <Layers size={20} />
          </div>
          <div>
            <div className="cs-runtime-meta-badges">
              <span className="cs-category-badge">{spec.meta.category}</span>
              <span className="cs-offline-ready-badge">
                {isOffline ? (
                  <>
                    <WifiOff size={11} /> Running Offline
                  </>
                ) : (
                  'Offline-Ready Runtime'
                )}
              </span>
            </div>
            <h2 className="cs-runtime-title">{spec.meta.name}</h2>
            <p className="cs-runtime-desc">{spec.meta.description}</p>
          </div>
        </div>

        {showTestRunner && spec.testCases.length > 0 && (
          <div className="cs-runtime-actions">
            <button
              type="button"
              className="btn btn-secondary cs-test-btn"
              onClick={handleRunTests}
            >
              <FlaskConical size={15} />
              <span>Verify Logic ({spec.testCases.length} tests)</span>
            </button>
          </div>
        )}
      </header>

      {/* Deterministic Test Runner Results */}
      {showTestsPanel && testReport && (
        <section
          className={`cs-test-report ${
            testReport.allPassed ? 'passed' : 'failed'
          }`}
          aria-label="Application logic verification report"
        >
          <div className="cs-test-report-header">
            <div className="cs-test-summary">
              {testReport.allPassed ? (
                <CheckCircle2 size={18} className="cs-test-icon pass" />
              ) : (
                <XCircle size={18} className="cs-test-icon fail" />
              )}
              <strong>
                {testReport.passedTests} of {testReport.totalTests} deterministic
                tests passed
              </strong>
            </div>
            <button
              type="button"
              className="cs-dismiss-btn"
              onClick={() => setShowTestsPanel(false)}
            >
              Hide
            </button>
          </div>
          <div className="cs-test-cases-list">
            {testReport.results.map((res) => (
              <div
                key={res.testId}
                className={`cs-test-case-item ${res.passed ? 'pass' : 'fail'}`}
              >
                <span className="cs-tc-status">
                  {res.passed ? 'PASS' : 'FAIL'}
                </span>
                <span className="cs-tc-name">{res.name}</span>
                <span className="cs-tc-assertions">
                  {res.assertions
                    .map(
                      (a) =>
                        `${a.label}: ${a.actual}${
                          a.passed ? '' : ` (expected ${a.expected})`
                        }`
                    )
                    .join(' · ')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Multimodal Voice + Camera Copilot */}
      <AppCopilotBar
        spec={spec}
        records={records}
        metricValues={metricValues}
        isOffline={isOffline}
        onConfirmAddRecord={handleAddRecord}
      />

      {/* View Switcher (if multiple views) */}
      {spec.views.length > 1 && (
        <nav className="cs-view-tabs" aria-label="Application views">
          {spec.views.map((view) => (
            <button
              key={view.id}
              type="button"
              className={`cs-view-tab ${
                view.id === activeView?.id ? 'active' : ''
              }`}
              onClick={() => setActiveViewId(view.id)}
            >
              {view.title}
            </button>
          ))}
        </nav>
      )}

      {/* Active View Blocks */}
      {isLoadingRecords ? (
        <div className="cs-loading-records">Loading local records...</div>
      ) : (
        activeView && (
          <div className={`cs-view-canvas layout-${activeView.layout}`}>
            {activeView.blocks.map((block, idx) => {
              switch (block.type) {
                case 'kpi_strip':
                  return (
                    <div key={idx} className="cs-block-full">
                      <KpiStripBlockView
                        block={block}
                        metricsById={metricsById}
                        metricValues={metricValues}
                      />
                    </div>
                  );
                case 'alert_banner':
                  return (
                    <div key={idx} className="cs-block-full">
                      <AlertBannerBlockView
                        block={block}
                        alerts={triggeredAlerts}
                      />
                    </div>
                  );
                case 'record_form':
                  return (
                    <RecordFormBlockView
                      key={idx}
                      block={block}
                      entity={entitiesById[block.entityId]}
                      onAddRecord={handleAddRecord}
                    />
                  );
                case 'record_table':
                  return (
                    <RecordTableBlockView
                      key={idx}
                      block={block}
                      entity={entitiesById[block.entityId]}
                      records={recordsByEntity.grouped[block.entityId] ?? []}
                      onDeleteRecord={handleDeleteRecord}
                      onUpdateRecord={handleUpdateRecord}
                    />
                  );
                case 'chart_bar':
                  return (
                    <BarChartBlockView
                      key={idx}
                      block={block}
                      records={recordsByEntity.grouped[block.entityId] ?? []}
                    />
                  );
                case 'calculator':
                  return <CalculatorBlockView key={idx} block={block} />;
                default:
                  return null;
              }
            })}
          </div>
        )
      )}
    </div>
  );
}

