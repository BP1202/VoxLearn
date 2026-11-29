import { z } from 'zod';

/**
 * CreateSpace AI — Versioned Application Specification (v1.0)
 *
 * Declarative, sandboxed schema for offline-first mini-applications.
 * AI generates or patches this spec; the controlled runtime renders it
 * using approved components and a deterministic rules engine (no eval).
 */

export const AppCategorySchema = z.enum([
  'finance',
  'education',
  'inventory',
  'maintenance',
  'productivity',
  'custom',
]);

export type AppCategory = z.infer<typeof AppCategorySchema>;

export const AppFieldTypeSchema = z.enum([
  'text',
  'number',
  'date',
  'select',
  'boolean',
]);

export type AppFieldType = z.infer<typeof AppFieldTypeSchema>;

export const AppFieldSchema = z.object({
  key: z.string().min(1).max(60),
  label: z.string().min(1).max(80),
  type: AppFieldTypeSchema,
  required: z.boolean().default(false),
  options: z.array(z.string()).optional(),
  defaultValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
});

export type AppField = z.infer<typeof AppFieldSchema>;

export const AppEntitySchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(80),
  fields: z.array(AppFieldSchema).min(1).max(20),
});

export type AppEntity = z.infer<typeof AppEntitySchema>;

export const MetricFilterSchema = z.object({
  fieldKey: z.string().min(1),
  operator: z.enum(['eq', 'neq', 'gt', 'lt']),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export type MetricFilter = z.infer<typeof MetricFilterSchema>;

export const ComputedMetricSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(80),
  entityId: z.string().min(1),
  operation: z.enum(['sum', 'count', 'avg', 'min', 'max', 'count_where']),
  fieldKey: z.string().optional(),
  filter: MetricFilterSchema.optional(),
  format: z.enum(['currency', 'number', 'percent']).default('number'),
});

export type ComputedMetric = z.infer<typeof ComputedMetricSchema>;

export const AppRuleSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().min(1).max(100),
  entityId: z.string().min(1),
  condition: z.object({
    metricId: z.string().optional(),
    fieldKey: z.string().optional(),
    operator: z.enum(['gt', 'lt', 'eq']),
    threshold: z.union([z.number(), z.string()]),
  }),
  action: z.object({
    type: z.literal('show_alert'),
    severity: z.enum(['info', 'warning', 'danger']).default('warning'),
    message: z.string().min(1).max(300),
  }),
});

export type AppRule = z.infer<typeof AppRuleSchema>;

export const KpiStripBlockSchema = z.object({
  type: z.literal('kpi_strip'),
  metricIds: z.array(z.string()).min(1).max(6),
});

export const RecordFormBlockSchema = z.object({
  type: z.literal('record_form'),
  entityId: z.string().min(1),
  submitLabel: z.string().default('Add Record'),
});

export const RecordTableBlockSchema = z.object({
  type: z.literal('record_table'),
  entityId: z.string().min(1),
  columns: z.array(z.string()).min(1).max(12),
  searchable: z.boolean().default(true),
  filterField: z.string().optional(),
});

export const BarChartBlockSchema = z.object({
  type: z.literal('chart_bar'),
  entityId: z.string().min(1),
  groupByField: z.string().min(1),
  valueField: z.string().min(1),
  title: z.string().min(1).max(100),
});

export const CalculatorBlockSchema = z.object({
  type: z.literal('calculator'),
  title: z.string().min(1).max(100),
  inputs: z
    .array(
      z.object({
        key: z.string().min(1),
        label: z.string().min(1),
        defaultValue: z.number().default(0),
      })
    )
    .min(1)
    .max(6),
  formulaOp: z.enum(['add', 'sub', 'mul', 'div', 'percent_of']),
  resultLabel: z.string().min(1).max(80),
});

export const AlertBannerBlockSchema = z.object({
  type: z.literal('alert_banner'),
  ruleIds: z.array(z.string()).min(1),
});

export const ViewBlockSchema = z.discriminatedUnion('type', [
  KpiStripBlockSchema,
  RecordFormBlockSchema,
  RecordTableBlockSchema,
  BarChartBlockSchema,
  CalculatorBlockSchema,
  AlertBannerBlockSchema,
]);

export type ViewBlock = z.infer<typeof ViewBlockSchema>;

export const AppViewSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(80),
  layout: z.enum(['single', 'two-column']).default('single'),
  blocks: z.array(ViewBlockSchema).min(1).max(12),
});

export type AppView = z.infer<typeof AppViewSchema>;

export const AppTestCaseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  entityId: z.string().optional(),
  seedRecords: z.array(z.record(z.string(), z.unknown())).default([]),
  expectedMetrics: z.record(z.string(), z.number()).default({}),
  expectedAlerts: z.array(z.string()).optional(),
});

export type AppTestCase = z.infer<typeof AppTestCaseSchema>;

export const THEME_ACCENTS = [
  'indigo',
  'emerald',
  'amber',
  'rose',
  'sky',
  'violet',
] as const;

export type ThemeAccent = (typeof THEME_ACCENTS)[number];

export const CreateSpaceAppSpecSchema = z.object({
  specVersion: z.literal('1.0').default('1.0'),
  id: z.string().min(1),
  meta: z.object({
    name: z.string().min(2).max(100),
    description: z.string().min(5).max(400),
    category: AppCategorySchema.default('custom'),
    icon: z.string().default('sparkles'),
    themeAccent: z.string().default('indigo'),
    createdAt: z.number().default(() => Date.now()),
    updatedAt: z.number().default(() => Date.now()),
  }),
  entities: z.array(AppEntitySchema).min(1).max(5),
  computedMetrics: z.array(ComputedMetricSchema).default([]),
  rules: z.array(AppRuleSchema).default([]),
  views: z.array(AppViewSchema).min(1).max(5),
  testCases: z.array(AppTestCaseSchema).default([]),
});

export type CreateSpaceAppSpec = z.infer<typeof CreateSpaceAppSpecSchema>;

export interface AppRecord {
  id: string;
  appId: string;
  entityId: string;
  data: Record<string, string | number | boolean>;
  createdAt: number;
  updatedAt: number;
}

export interface SavedAppRecord {
  id: string;
  spec: CreateSpaceAppSpec;
  actualSource: 'on_device' | 'in_cloud' | 'curated';
  prompt?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TestCaseAssertionResult {
  label: string;
  passed: boolean;
  expected: string;
  actual: string;
}

export interface TestCaseResult {
  testId: string;
  name: string;
  passed: boolean;
  assertions: TestCaseAssertionResult[];
}

export interface TestRunReport {
  appId: string;
  ranAt: number;
  totalTests: number;
  passedTests: number;
  allPassed: boolean;
  results: TestCaseResult[];
}

