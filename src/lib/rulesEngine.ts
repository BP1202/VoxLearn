import type {
  AppRule,
  ComputedMetric,
  MetricFilter,
} from '../types/appSpec';

export type RecordDataMap = Record<string, unknown>;

export interface TriggeredAlert {
  ruleId: string;
  ruleName: string;
  severity: 'info' | 'warning' | 'danger';
  message: string;
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof val === 'boolean') {
    return val ? 1 : 0;
  }
  return null;
}

function matchesFilter(record: RecordDataMap, filter: MetricFilter): boolean {
  const raw = record[filter.fieldKey];
  if (raw === undefined || raw === null) return false;

  switch (filter.operator) {
    case 'eq':
      return String(raw).toLowerCase() === String(filter.value).toLowerCase();
    case 'neq':
      return String(raw).toLowerCase() !== String(filter.value).toLowerCase();
    case 'gt': {
      const a = toFiniteNumber(raw);
      const b = toFiniteNumber(filter.value);
      return a !== null && b !== null && a > b;
    }
    case 'lt': {
      const a = toFiniteNumber(raw);
      const b = toFiniteNumber(filter.value);
      return a !== null && b !== null && a < b;
    }
    default:
      return false;
  }
}

/**
 * Deterministically computes a single metric from an array of entity records.
 */
export function computeMetric(
  metric: ComputedMetric,
  entityRecords: RecordDataMap[]
): number {
  const filtered = metric.filter
    ? entityRecords.filter((rec) => matchesFilter(rec, metric.filter!))
    : entityRecords;

  if (metric.operation === 'count' || metric.operation === 'count_where') {
    return filtered.length;
  }

  const fieldKey = metric.fieldKey;
  if (!fieldKey) return 0;

  const numbers: number[] = [];
  for (const rec of filtered) {
    const num = toFiniteNumber(rec[fieldKey]);
    if (num !== null) {
      numbers.push(num);
    }
  }

  if (numbers.length === 0) return 0;

  switch (metric.operation) {
    case 'sum':
      return numbers.reduce((acc, n) => acc + n, 0);
    case 'avg':
      return numbers.reduce((acc, n) => acc + n, 0) / numbers.length;
    case 'min':
      return Math.min(...numbers);
    case 'max':
      return Math.max(...numbers);
    default:
      return 0;
  }
}

/**
 * Computes all metrics for an app given a map of entityId -> record data array.
 */
export function computeAllMetrics(
  metrics: ComputedMetric[],
  recordsByEntity: Record<string, RecordDataMap[]>
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const metric of metrics) {
    const recs = recordsByEntity[metric.entityId] ?? [];
    result[metric.id] = computeMetric(metric, recs);
  }
  return result;
}

function compareCondition(
  actual: unknown,
  operator: 'gt' | 'lt' | 'eq',
  threshold: number | string
): boolean {
  if (operator === 'eq') {
    if (typeof threshold === 'number') {
      const num = toFiniteNumber(actual);
      return num !== null && num === threshold;
    }
    return String(actual ?? '').toLowerCase() === String(threshold).toLowerCase();
  }

  const actualNum = toFiniteNumber(actual);
  const thresholdNum = toFiniteNumber(threshold);
  if (actualNum === null || thresholdNum === null) return false;

  if (operator === 'gt') return actualNum > thresholdNum;
  if (operator === 'lt') return actualNum < thresholdNum;
  return false;
}

/**
 * Deterministically evaluates all rules against computed metrics and entity records.
 */
export function evaluateRules(
  rules: AppRule[],
  recordsByEntity: Record<string, RecordDataMap[]>,
  metricsMap: Record<string, number>
): TriggeredAlert[] {
  const alerts: TriggeredAlert[] = [];

  for (const rule of rules) {
    const { condition, action } = rule;
    let triggered = false;

    if (condition.metricId && condition.metricId in metricsMap) {
      triggered = compareCondition(
        metricsMap[condition.metricId],
        condition.operator,
        condition.threshold
      );
    } else if (condition.fieldKey) {
      const recs = recordsByEntity[rule.entityId] ?? [];
      triggered = recs.some((rec) =>
        compareCondition(
          rec[condition.fieldKey!],
          condition.operator,
          condition.threshold
        )
      );
    }

    if (triggered) {
      alerts.push({
        ruleId: rule.id,
        ruleName: rule.name,
        severity: action.severity,
        message: action.message,
      });
    }
  }

  return alerts;
}

/**
 * Evaluates a safe calculator block operation.
 */
export function computeCalculator(
  values: number[],
  formulaOp: 'add' | 'sub' | 'mul' | 'div' | 'percent_of'
): number {
  if (values.length === 0) return 0;

  switch (formulaOp) {
    case 'add':
      return values.reduce((acc, n) => acc + n, 0);
    case 'sub':
      return values.slice(1).reduce((acc, n) => acc - n, values[0]);
    case 'mul':
      return values.reduce((acc, n) => acc * n, 1);
    case 'div': {
      return values.slice(1).reduce((acc, n) => (n === 0 ? 0 : acc / n), values[0]);
    }
    case 'percent_of': {
      // Interprets values[0] as percentage and values[1] as base (or 0 if missing)
      const pct = values[0] ?? 0;
      const base = values[1] ?? 0;
      return (pct / 100) * base;
    }
    default:
      return 0;
  }
}

export function formatMetricValue(
  value: number,
  format: 'currency' | 'number' | 'percent' = 'number'
): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 100) / 100;

  switch (format) {
    case 'currency':
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }).format(rounded);
    case 'percent':
      return `${rounded}%`;
    case 'number':
    default:
      return new Intl.NumberFormat(undefined, {
        maximumFractionDigits: 2,
      }).format(rounded);
  }
}

