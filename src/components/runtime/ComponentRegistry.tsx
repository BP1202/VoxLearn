import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  Check,
  CheckCircle2,
  Info,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppEntity,
  AppField,
  AppRecord,
  ComputedMetric,
  ViewBlock,
} from '../../types/appSpec';
import {
  computeCalculator,
  formatMetricValue,
  type TriggeredAlert,
} from '../../lib/rulesEngine';

export function KpiStripBlockView({
  block,
  metricsById,
  metricValues,
}: {
  block: Extract<ViewBlock, { type: 'kpi_strip' }>;
  metricsById: Record<string, ComputedMetric>;
  metricValues: Record<string, number>;
}) {
  const items = block.metricIds
    .map((id) => metricsById[id])
    .filter((m): m is ComputedMetric => Boolean(m));

  if (items.length === 0) return null;

  return (
    <div className="cs-kpi-strip" role="region" aria-label="Key metrics">
      {items.map((metric) => {
        const val = metricValues[metric.id] ?? 0;
        return (
          <div key={metric.id} className="cs-kpi-card">
            <span className="cs-kpi-label">{metric.label}</span>
            <span className="cs-kpi-value">
              {formatMetricValue(val, metric.format)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function AlertBannerBlockView({
  block,
  alerts,
}: {
  block: Extract<ViewBlock, { type: 'alert_banner' }>;
  alerts: TriggeredAlert[];
}) {
  const visible = alerts.filter((a) => block.ruleIds.includes(a.ruleId));
  if (visible.length === 0) return null;

  return (
    <div className="cs-alerts-stack" role="status" aria-live="polite">
      {visible.map((alert) => (
        <div
          key={alert.ruleId}
          className={`cs-alert-banner severity-${alert.severity}`}
        >
          <span className="cs-alert-icon" aria-hidden="true">
            {alert.severity === 'info' ? (
              <Info size={18} />
            ) : (
              <AlertTriangle size={18} />
            )}
          </span>
          <div className="cs-alert-content">
            <strong className="cs-alert-title">{alert.ruleName}</strong>
            <p className="cs-alert-message">{alert.message}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function buildInitialFormState(
  fields: AppField[]
): Record<string, string | number | boolean> {
  const initial: Record<string, string | number | boolean> = {};
  for (const f of fields) {
    if (f.defaultValue !== undefined) {
      initial[f.key] = f.defaultValue;
    } else if (f.type === 'boolean') {
      initial[f.key] = false;
    } else if (f.type === 'select' && f.options && f.options.length > 0) {
      initial[f.key] = f.options[0];
    } else if (f.type === 'date') {
      initial[f.key] = new Date().toISOString().slice(0, 10);
    } else {
      initial[f.key] = '';
    }
  }
  return initial;
}

export function RecordFormBlockView({
  block,
  entity,
  onAddRecord,
}: {
  block: Extract<ViewBlock, { type: 'record_form' }>;
  entity: AppEntity | undefined;
  onAddRecord: (
    entityId: string,
    data: Record<string, string | number | boolean>
  ) => Promise<void> | void;
}) {
  const [formState, setFormState] = useState<
    Record<string, string | number | boolean>
  >(() => (entity ? buildInitialFormState(entity.fields) : {}));
  const [formError, setFormError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);

  if (!entity) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!entity) return;
    setFormError(null);

    const payload: Record<string, string | number | boolean> = {};
    for (const field of entity.fields) {
      const raw = formState[field.key];
      if (field.type === 'number') {
        const strVal = String(raw ?? '').trim();
        if (field.required && strVal === '') {
          setFormError(`"${field.label}" is required.`);
          return;
        }
        const num = strVal === '' ? 0 : Number(strVal);
        if (!Number.isFinite(num)) {
          setFormError(`"${field.label}" must be a valid number.`);
          return;
        }
        payload[field.key] = num;
      } else if (field.type === 'boolean') {
        payload[field.key] = Boolean(raw);
      } else {
        const strVal = String(raw ?? '').trim();
        if (field.required && strVal === '') {
          setFormError(`"${field.label}" is required.`);
          return;
        }
        payload[field.key] = strVal;
      }
    }

    await onAddRecord(entity.id, payload);
    setFormState(buildInitialFormState(entity.fields));
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  }

  return (
    <form className="cs-block-card cs-record-form" onSubmit={handleSubmit}>
      <div className="cs-block-header">
        <h4 className="cs-block-title">Add {entity.label}</h4>
        {justAdded && (
          <span className="cs-saved-pill">
            <CheckCircle2 size={13} /> Saved
          </span>
        )}
      </div>

      <div className="cs-form-grid">
        {entity.fields.map((field) => {
          const inputId = `cs-field-${entity.id}-${field.key}`;
          const val = formState[field.key];

          if (field.type === 'boolean') {
            return (
              <label key={field.key} className="cs-checkbox-field" htmlFor={inputId}>
                <input
                  id={inputId}
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      [field.key]: e.target.checked,
                    }))
                  }
                />
                <span>{field.label}</span>
              </label>
            );
          }

          return (
            <div key={field.key} className="cs-form-field">
              <label htmlFor={inputId} className="cs-field-label">
                {field.label}
                {field.required && <span className="cs-req">*</span>}
              </label>

              {field.type === 'select' && field.options ? (
                <select
                  id={inputId}
                  className="cs-input"
                  value={String(val ?? '')}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                >
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={inputId}
                  className="cs-input"
                  type={
                    field.type === 'number'
                      ? 'number'
                      : field.type === 'date'
                        ? 'date'
                        : 'text'
                  }
                  step={field.type === 'number' ? 'any' : undefined}
                  value={String(val ?? '')}
                  required={field.required}
                  placeholder={`Enter ${field.label.toLowerCase()}...`}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                />
              )}
            </div>
          );
        })}
      </div>

      {formError && (
        <div className="cs-form-error" role="alert">
          {formError}
        </div>
      )}

      <div className="cs-form-actions">
        <button type="submit" className="btn btn-primary cs-submit-btn">
          <Plus size={15} />
          <span>{block.submitLabel || `Add ${entity.label}`}</span>
        </button>
      </div>
    </form>
  );
}

export function RecordTableBlockView({
  block,
  entity,
  records,
  onDeleteRecord,
  onUpdateRecord,
}: {
  block: Extract<ViewBlock, { type: 'record_table' }>;
  entity: AppEntity | undefined;
  records: AppRecord[];
  onDeleteRecord: (recordId: string) => Promise<void> | void;
  onUpdateRecord?: (
    recordId: string,
    entityId: string,
    data: Record<string, string | number | boolean>
  ) => Promise<void> | void;
}) {
  const [search, setSearch] = useState('');
  const [filterVal, setFilterVal] = useState('all');
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<
    Record<string, string | number | boolean>
  >({});
  const [editError, setEditError] = useState<string | null>(null);

  if (!entity) return null;

  const fieldsByKey = Object.fromEntries(entity.fields.map((f) => [f.key, f]));
  const visibleColumns = block.columns.filter((c) => c in fieldsByKey);
  const cols =
    visibleColumns.length > 0
      ? visibleColumns
      : entity.fields.map((f) => f.key);

  const filterFieldDef = block.filterField
    ? fieldsByKey[block.filterField]
    : undefined;
  const filterOptions =
    filterFieldDef?.options ??
    Array.from(
      new Set(
        records
          .map((r) => String(r.data[block.filterField ?? ''] ?? '').trim())
          .filter(Boolean)
      )
    );

  const filteredRecords = records.filter((rec) => {
    if (
      block.filterField &&
      filterVal !== 'all' &&
      String(rec.data[block.filterField] ?? '') !== filterVal
    ) {
      return false;
    }
    if (search.trim() !== '') {
      const q = search.toLowerCase();
      return cols.some((colKey) =>
        String(rec.data[colKey] ?? '')
          .toLowerCase()
          .includes(q)
      );
    }
    return true;
  });

  function startEditing(rec: AppRecord) {
    setEditingRecordId(rec.id);
    setEditDraft({ ...rec.data });
    setEditError(null);
  }

  function cancelEditing() {
    setEditingRecordId(null);
    setEditDraft({});
    setEditError(null);
  }

  async function saveEditing(rec: AppRecord) {
    if (!entity || !onUpdateRecord) return;
    setEditError(null);

    const payload: Record<string, string | number | boolean> = { ...rec.data };
    for (const colKey of cols) {
      const field = fieldsByKey[colKey];
      if (!field) continue;
      const raw = editDraft[colKey];

      if (field.type === 'number') {
        const strVal = String(raw ?? '').trim();
        if (field.required && strVal === '') {
          setEditError(`"${field.label}" is required.`);
          return;
        }
        const num = strVal === '' ? 0 : Number(strVal);
        if (!Number.isFinite(num)) {
          setEditError(`"${field.label}" must be a valid number.`);
          return;
        }
        payload[colKey] = num;
      } else if (field.type === 'boolean') {
        payload[colKey] = Boolean(raw);
      } else {
        const strVal = String(raw ?? '').trim();
        if (field.required && strVal === '') {
          setEditError(`"${field.label}" is required.`);
          return;
        }
        payload[colKey] = strVal;
      }
    }

    await onUpdateRecord(rec.id, rec.entityId, payload);
    setEditingRecordId(null);
    setEditDraft({});
  }

  return (
    <div className="cs-block-card cs-record-table-card">
      <div className="cs-block-header">
        <h4 className="cs-block-title">
          {entity.label} Records ({filteredRecords.length})
        </h4>
        <div className="cs-table-controls">
          {block.searchable && (
            <div className="cs-search-box">
              <Search size={14} className="cs-search-icon" />
              <input
                type="search"
                className="cs-search-input"
                placeholder="Search records..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label={`Search ${entity.label} records`}
              />
            </div>
          )}
          {block.filterField && filterOptions.length > 0 && (
            <select
              className="cs-filter-select"
              value={filterVal}
              onChange={(e) => setFilterVal(e.target.value)}
              aria-label={`Filter by ${filterFieldDef?.label ?? block.filterField}`}
            >
              <option value="all">
                All {filterFieldDef?.label ?? block.filterField}
              </option>
              {filterOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {editError && (
        <div className="cs-form-error" role="alert">
          {editError}
        </div>
      )}

      {filteredRecords.length === 0 ? (
        <div className="cs-empty-table">
          No {entity.label.toLowerCase()} records yet. Add one using the form.
        </div>
      ) : (
        <div className="cs-table-scroll">
          <table className="cs-table">
            <thead>
              <tr>
                {cols.map((colKey) => (
                  <th key={colKey}>{fieldsByKey[colKey]?.label ?? colKey}</th>
                ))}
                <th className="cs-col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((rec) => {
                const isEditing = editingRecordId === rec.id;
                return (
                  <tr key={rec.id} className={isEditing ? 'cs-row-editing' : ''}>
                    {cols.map((colKey) => {
                      const f = fieldsByKey[colKey];
                      if (isEditing && f) {
                        const draftVal = editDraft[colKey];
                        if (f.type === 'boolean') {
                          return (
                            <td key={colKey}>
                              <input
                                type="checkbox"
                                checked={Boolean(draftVal)}
                                aria-label={`Edit ${f.label}`}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({
                                    ...prev,
                                    [colKey]: e.target.checked,
                                  }))
                                }
                              />
                            </td>
                          );
                        }
                        if (f.type === 'select' && f.options) {
                          return (
                            <td key={colKey}>
                              <select
                                className="cs-inline-input"
                                value={String(draftVal ?? '')}
                                aria-label={`Edit ${f.label}`}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({
                                    ...prev,
                                    [colKey]: e.target.value,
                                  }))
                                }
                              >
                                {f.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        }
                        return (
                          <td key={colKey}>
                            <input
                              className="cs-inline-input"
                              type={
                                f.type === 'number'
                                  ? 'number'
                                  : f.type === 'date'
                                    ? 'date'
                                    : 'text'
                              }
                              step={f.type === 'number' ? 'any' : undefined}
                              value={String(draftVal ?? '')}
                              aria-label={`Edit ${f.label}`}
                              onChange={(e) =>
                                setEditDraft((prev) => ({
                                  ...prev,
                                  [colKey]: e.target.value,
                                }))
                              }
                            />
                          </td>
                        );
                      }

                      const raw = rec.data[colKey];
                      const display =
                        f?.type === 'boolean'
                          ? raw
                            ? 'Yes'
                            : 'No'
                          : String(raw ?? '—');
                      return <td key={colKey}>{display}</td>;
                    })}
                    <td className="cs-col-actions">
                      <div className="cs-row-actions">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              className="cs-row-btn save"
                              onClick={() => saveEditing(rec)}
                              title="Save changes"
                              aria-label="Save record changes"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              className="cs-row-btn cancel"
                              onClick={cancelEditing}
                              title="Cancel editing"
                              aria-label="Cancel editing record"
                            >
                              <X size={14} />
                            </button>
                          </>
                        ) : (
                          <>
                            {onUpdateRecord && (
                              <button
                                type="button"
                                className="cs-row-btn edit"
                                onClick={() => startEditing(rec)}
                                title="Edit record"
                                aria-label="Edit record"
                              >
                                <Pencil size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="cs-delete-row-btn"
                              onClick={() => onDeleteRecord(rec.id)}
                              title="Delete record"
                              aria-label="Delete record"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function BarChartBlockView({
  block,
  records,
}: {
  block: Extract<ViewBlock, { type: 'chart_bar' }>;
  records: AppRecord[];
}) {
  const totals = new Map<string, number>();

  for (const rec of records) {
    const groupKey = String(rec.data[block.groupByField] ?? 'Other').trim() || 'Other';
    const rawVal = Number(rec.data[block.valueField] ?? 0);
    const addVal = Number.isFinite(rawVal) ? rawVal : 0;
    totals.set(groupKey, (totals.get(groupKey) ?? 0) + addVal);
  }

  const entries = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  const maxVal = entries.reduce((m, [, v]) => Math.max(m, v), 0);

  return (
    <div className="cs-block-card cs-chart-card">
      <div className="cs-block-header">
        <h4 className="cs-block-title">
          <BarChart3 size={16} className="cs-inline-icon" />
          {block.title}
        </h4>
      </div>

      {entries.length === 0 ? (
        <div className="cs-empty-table">Add records to see breakdown chart.</div>
      ) : (
        <div className="cs-bars-list">
          {entries.map(([label, total]) => {
            const pct = maxVal > 0 ? Math.max(4, Math.round((total / maxVal) * 100)) : 0;
            return (
              <div key={label} className="cs-bar-row">
                <div className="cs-bar-meta">
                  <span className="cs-bar-label">{label}</span>
                  <span className="cs-bar-value">
                    {Math.round(total * 100) / 100}
                  </span>
                </div>
                <div className="cs-bar-track">
                  <div className="cs-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CalculatorBlockView({
  block,
}: {
  block: Extract<ViewBlock, { type: 'calculator' }>;
}) {
  const [inputs, setInputs] = useState<Record<string, number>>(() =>
    Object.fromEntries(block.inputs.map((inp) => [inp.key, inp.defaultValue ?? 0]))
  );

  const orderedValues = block.inputs.map((inp) => inputs[inp.key] ?? 0);
  const result = computeCalculator(orderedValues, block.formulaOp);

  return (
    <div className="cs-block-card cs-calculator-card">
      <div className="cs-block-header">
        <h4 className="cs-block-title">
          <Calculator size={16} className="cs-inline-icon" />
          {block.title}
        </h4>
      </div>

      <div className="cs-calc-inputs">
        {block.inputs.map((inp) => {
          const id = `cs-calc-${inp.key}`;
          return (
            <div key={inp.key} className="cs-form-field">
              <label htmlFor={id} className="cs-field-label">
                {inp.label}
              </label>
              <input
                id={id}
                type="number"
                step="any"
                className="cs-input"
                value={inputs[inp.key] ?? 0}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  setInputs((prev) => ({
                    ...prev,
                    [inp.key]: Number.isFinite(num) ? num : 0,
                  }));
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="cs-calc-result-box">
        <span className="cs-calc-result-label">{block.resultLabel}</span>
        <span className="cs-calc-result-value">
          {Math.round(result * 100) / 100}
        </span>
      </div>
    </div>
  );
}

