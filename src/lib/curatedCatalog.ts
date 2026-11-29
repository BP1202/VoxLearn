import type { CreateSpaceAppSpec } from '../types/appSpec';

/**
 * CreateSpace AI — Curated Starter Catalog
 *
 * Original, offline-ready starter specifications validated against CreateSpaceAppSpec v1.0.
 * Users can preview any template live, run its verification tests, or clone it into My Apps.
 */

export const CURATED_CATALOG: CreateSpaceAppSpec[] = [
  {
    specVersion: '1.0',
    id: 'catalog-expense-budget',
    meta: {
      name: 'Personal Expense & Budget Manager',
      description:
        'Track daily expenses by category, monitor total spending against a budget threshold, and split bills quickly.',
      category: 'finance',
      icon: 'wallet',
      themeAccent: 'emerald',
      createdAt: 1732600000000,
      updatedAt: 1732600000000,
    },
    entities: [
      {
        id: 'expenses',
        label: 'Expense',
        fields: [
          { key: 'title', label: 'Item / Description', type: 'text', required: true },
          { key: 'amount', label: 'Amount ($)', type: 'number', required: true },
          {
            key: 'category',
            label: 'Category',
            type: 'select',
            required: true,
            options: ['Food', 'Transport', 'Utilities', 'Supplies', 'Other'],
          },
          { key: 'date', label: 'Date', type: 'date', required: true },
        ],
      },
    ],
    computedMetrics: [
      {
        id: 'total_spend',
        label: 'Total Spend',
        entityId: 'expenses',
        operation: 'sum',
        fieldKey: 'amount',
        format: 'currency',
      },
      {
        id: 'avg_expense',
        label: 'Average Entry',
        entityId: 'expenses',
        operation: 'avg',
        fieldKey: 'amount',
        format: 'currency',
      },
      {
        id: 'expense_count',
        label: 'Entries',
        entityId: 'expenses',
        operation: 'count',
        format: 'number',
      },
    ],
    rules: [
      {
        id: 'budget_limit',
        name: 'Monthly Budget Warning',
        entityId: 'expenses',
        condition: {
          metricId: 'total_spend',
          operator: 'gt',
          threshold: 500,
        },
        action: {
          type: 'show_alert',
          severity: 'warning',
          message: 'Total spending has exceeded the $500 target budget.',
        },
      },
    ],
    views: [
      {
        id: 'overview',
        title: 'Budget Overview',
        layout: 'two-column',
        blocks: [
          { type: 'alert_banner', ruleIds: ['budget_limit'] },
          {
            type: 'kpi_strip',
            metricIds: ['total_spend', 'avg_expense', 'expense_count'],
          },
          {
            type: 'record_form',
            entityId: 'expenses',
            submitLabel: 'Log Expense',
          },
          {
            type: 'chart_bar',
            entityId: 'expenses',
            groupByField: 'category',
            valueField: 'amount',
            title: 'Spending by Category',
          },
          {
            type: 'record_table',
            entityId: 'expenses',
            columns: ['title', 'category', 'amount', 'date'],
            searchable: true,
            filterField: 'category',
          },
          {
            type: 'calculator',
            title: 'Bill Split Calculator',
            inputs: [
              { key: 'bill', label: 'Total Bill ($)', defaultValue: 120 },
              { key: 'people', label: 'People', defaultValue: 3 },
            ],
            formulaOp: 'div',
            resultLabel: 'Per Person',
          },
        ],
      },
    ],
    testCases: [
      {
        id: 'tc_exp_1',
        name: 'Under budget aggregation',
        entityId: 'expenses',
        seedRecords: [
          { title: 'Groceries', amount: 120, category: 'Food', date: '2026-11-01' },
          { title: 'Bus Pass', amount: 80, category: 'Transport', date: '2026-11-02' },
        ],
        expectedMetrics: { total_spend: 200, avg_expense: 100, expense_count: 2 },
        expectedAlerts: [],
      },
      {
        id: 'tc_exp_2',
        name: 'Triggers budget alert over $500',
        entityId: 'expenses',
        seedRecords: [
          { title: 'Rent Share', amount: 450, category: 'Utilities', date: '2026-11-03' },
          { title: 'Dinner', amount: 75, category: 'Food', date: '2026-11-04' },
        ],
        expectedMetrics: { total_spend: 525, expense_count: 2 },
        expectedAlerts: ['budget_limit'],
      },
    ],
  },
  {
    specVersion: '1.0',
    id: 'catalog-school-attendance',
    meta: {
      name: 'Classroom Attendance Tracker',
      description:
        'Record student attendance by date and status, monitor absences, and flag follow-up thresholds offline.',
      category: 'education',
      icon: 'users',
      themeAccent: 'indigo',
      createdAt: 1732600000000,
      updatedAt: 1732600000000,
    },
    entities: [
      {
        id: 'attendance',
        label: 'Attendance Entry',
        fields: [
          { key: 'student_name', label: 'Student Name', type: 'text', required: true },
          { key: 'session_date', label: 'Date', type: 'date', required: true },
          {
            key: 'status',
            label: 'Status',
            type: 'select',
            required: true,
            options: ['Present', 'Absent', 'Late'],
          },
          { key: 'notes', label: 'Notes', type: 'text', required: false },
        ],
      },
    ],
    computedMetrics: [
      {
        id: 'total_logs',
        label: 'Total Logs',
        entityId: 'attendance',
        operation: 'count',
        format: 'number',
      },
      {
        id: 'absent_count',
        label: 'Absences',
        entityId: 'attendance',
        operation: 'count_where',
        filter: { fieldKey: 'status', operator: 'eq', value: 'Absent' },
        format: 'number',
      },
      {
        id: 'present_count',
        label: 'Present',
        entityId: 'attendance',
        operation: 'count_where',
        filter: { fieldKey: 'status', operator: 'eq', value: 'Present' },
        format: 'number',
      },
    ],
    rules: [
      {
        id: 'absence_threshold',
        name: 'High Absence Alert',
        entityId: 'attendance',
        condition: {
          metricId: 'absent_count',
          operator: 'gt',
          threshold: 2,
        },
        action: {
          type: 'show_alert',
          severity: 'danger',
          message: 'More than 2 absences recorded. Consider scheduling a check-in.',
        },
      },
    ],
    views: [
      {
        id: 'main',
        title: 'Attendance Roll',
        layout: 'two-column',
        blocks: [
          { type: 'alert_banner', ruleIds: ['absence_threshold'] },
          {
            type: 'kpi_strip',
            metricIds: ['total_logs', 'present_count', 'absent_count'],
          },
          {
            type: 'record_form',
            entityId: 'attendance',
            submitLabel: 'Save Attendance',
          },
          {
            type: 'record_table',
            entityId: 'attendance',
            columns: ['student_name', 'session_date', 'status', 'notes'],
            searchable: true,
            filterField: 'status',
          },
        ],
      },
    ],
    testCases: [
      {
        id: 'tc_att_1',
        name: 'Counts present vs absent accurately',
        entityId: 'attendance',
        seedRecords: [
          { student_name: 'Maya', session_date: '2026-11-10', status: 'Present', notes: '' },
          { student_name: 'Liam', session_date: '2026-11-10', status: 'Absent', notes: 'Sick' },
          { student_name: 'Noah', session_date: '2026-11-10', status: 'Present', notes: '' },
        ],
        expectedMetrics: { total_logs: 3, present_count: 2, absent_count: 1 },
        expectedAlerts: [],
      },
      {
        id: 'tc_att_2',
        name: 'Triggers alert when absences exceed 2',
        entityId: 'attendance',
        seedRecords: [
          { student_name: 'A', session_date: '2026-11-10', status: 'Absent', notes: '' },
          { student_name: 'B', session_date: '2026-11-11', status: 'Absent', notes: '' },
          { student_name: 'C', session_date: '2026-11-12', status: 'Absent', notes: '' },
        ],
        expectedMetrics: { total_logs: 3, absent_count: 3 },
        expectedAlerts: ['absence_threshold'],
      },
    ],
  },
  {
    specVersion: '1.0',
    id: 'catalog-inventory-stock',
    meta: {
      name: 'Small Business Inventory & Margin',
      description:
        'Manage SKU quantities, catch low-stock items early, and calculate markup or discount margins.',
      category: 'inventory',
      icon: 'package',
      themeAccent: 'amber',
      createdAt: 1732600000000,
      updatedAt: 1732600000000,
    },
    entities: [
      {
        id: 'items',
        label: 'Inventory Item',
        fields: [
          { key: 'item_name', label: 'Item Name', type: 'text', required: true },
          { key: 'sku', label: 'SKU', type: 'text', required: true },
          { key: 'quantity', label: 'Qty in Stock', type: 'number', required: true },
          { key: 'unit_price', label: 'Unit Price ($)', type: 'number', required: true },
          {
            key: 'category',
            label: 'Category',
            type: 'select',
            required: true,
            options: ['Hardware', 'Packaging', 'Consumables', 'Finished Goods'],
          },
        ],
      },
    ],
    computedMetrics: [
      {
        id: 'total_units',
        label: 'Total Units',
        entityId: 'items',
        operation: 'sum',
        fieldKey: 'quantity',
        format: 'number',
      },
      {
        id: 'low_stock_items',
        label: 'Low-Stock SKUs (<5)',
        entityId: 'items',
        operation: 'count_where',
        filter: { fieldKey: 'quantity', operator: 'lt', value: 5 },
        format: 'number',
      },
      {
        id: 'sku_count',
        label: 'Active SKUs',
        entityId: 'items',
        operation: 'count',
        format: 'number',
      },
    ],
    rules: [
      {
        id: 'low_stock_alert',
        name: 'Reorder Needed',
        entityId: 'items',
        condition: {
          fieldKey: 'quantity',
          operator: 'lt',
          threshold: 5,
        },
        action: {
          type: 'show_alert',
          severity: 'warning',
          message: 'One or more SKUs have fewer than 5 units in stock.',
        },
      },
    ],
    views: [
      {
        id: 'inventory_main',
        title: 'Stock Control',
        layout: 'two-column',
        blocks: [
          { type: 'alert_banner', ruleIds: ['low_stock_alert'] },
          {
            type: 'kpi_strip',
            metricIds: ['sku_count', 'total_units', 'low_stock_items'],
          },
          {
            type: 'record_form',
            entityId: 'items',
            submitLabel: 'Add SKU',
          },
          {
            type: 'calculator',
            title: 'Markup / Discount Calculator',
            inputs: [
              { key: 'percent', label: 'Margin (%)', defaultValue: 25 },
              { key: 'base', label: 'Unit Cost ($)', defaultValue: 40 },
            ],
            formulaOp: 'percent_of',
            resultLabel: 'Markup Amount ($)',
          },
          {
            type: 'record_table',
            entityId: 'items',
            columns: ['item_name', 'sku', 'category', 'quantity', 'unit_price'],
            searchable: true,
            filterField: 'category',
          },
        ],
      },
    ],
    testCases: [
      {
        id: 'tc_inv_1',
        name: 'Healthy stock counts',
        entityId: 'items',
        seedRecords: [
          { item_name: 'Box', sku: 'BX-1', quantity: 20, unit_price: 2, category: 'Packaging' },
          { item_name: 'Tape', sku: 'TP-2', quantity: 10, unit_price: 5, category: 'Packaging' },
        ],
        expectedMetrics: { sku_count: 2, total_units: 30, low_stock_items: 0 },
        expectedAlerts: [],
      },
      {
        id: 'tc_inv_2',
        name: 'Detects low stock below 5',
        entityId: 'items',
        seedRecords: [
          { item_name: 'Sensor', sku: 'SN-9', quantity: 3, unit_price: 45, category: 'Hardware' },
        ],
        expectedMetrics: { sku_count: 1, total_units: 3, low_stock_items: 1 },
        expectedAlerts: ['low_stock_alert'],
      },
    ],
  },
  {
    specVersion: '1.0',
    id: 'catalog-equipment-maintenance',
    meta: {
      name: 'Equipment Maintenance & Service Log',
      description:
        'Log inspections, repairs, and calibrations with cost tracking and high-cost service alerts.',
      category: 'maintenance',
      icon: 'wrench',
      themeAccent: 'rose',
      createdAt: 1732600000000,
      updatedAt: 1732600000000,
    },
    entities: [
      {
        id: 'service_logs',
        label: 'Service Log',
        fields: [
          { key: 'equipment', label: 'Equipment / Asset', type: 'text', required: true },
          {
            key: 'service_type',
            label: 'Service Type',
            type: 'select',
            required: true,
            options: ['Inspection', 'Repair', 'Calibration', 'Replacement'],
          },
          { key: 'cost', label: 'Cost ($)', type: 'number', required: true },
          { key: 'service_date', label: 'Service Date', type: 'date', required: true },
          { key: 'completed', label: 'Completed', type: 'boolean', required: false },
        ],
      },
    ],
    computedMetrics: [
      {
        id: 'total_service_cost',
        label: 'Total Maintenance Cost',
        entityId: 'service_logs',
        operation: 'sum',
        fieldKey: 'cost',
        format: 'currency',
      },
      {
        id: 'log_count',
        label: 'Service Events',
        entityId: 'service_logs',
        operation: 'count',
        format: 'number',
      },
    ],
    rules: [
      {
        id: 'high_cost_alert',
        name: 'Maintenance Cost Threshold',
        entityId: 'service_logs',
        condition: {
          metricId: 'total_service_cost',
          operator: 'gt',
          threshold: 1000,
        },
        action: {
          type: 'show_alert',
          severity: 'danger',
          message: 'Cumulative maintenance cost exceeded $1,000.',
        },
      },
    ],
    views: [
      {
        id: 'service_main',
        title: 'Maintenance Log',
        layout: 'two-column',
        blocks: [
          { type: 'alert_banner', ruleIds: ['high_cost_alert'] },
          {
            type: 'kpi_strip',
            metricIds: ['total_service_cost', 'log_count'],
          },
          {
            type: 'record_form',
            entityId: 'service_logs',
            submitLabel: 'Record Service',
          },
          {
            type: 'chart_bar',
            entityId: 'service_logs',
            groupByField: 'service_type',
            valueField: 'cost',
            title: 'Cost by Service Type',
          },
          {
            type: 'record_table',
            entityId: 'service_logs',
            columns: ['equipment', 'service_type', 'cost', 'service_date', 'completed'],
            searchable: true,
            filterField: 'service_type',
          },
        ],
      },
    ],
    testCases: [
      {
        id: 'tc_mnt_1',
        name: 'Tracks maintenance cost under threshold',
        entityId: 'service_logs',
        seedRecords: [
          { equipment: 'CNC Mill', service_type: 'Inspection', cost: 250, service_date: '2026-11-01', completed: true },
        ],
        expectedMetrics: { total_service_cost: 250, log_count: 1 },
        expectedAlerts: [],
      },
    ],
  },
  {
    specVersion: '1.0',
    id: 'catalog-revision-planner',
    meta: {
      name: 'Study & Revision Planner',
      description:
        'Plan revision blocks across subjects, track study hours, and review completion progress offline.',
      category: 'education',
      icon: 'book',
      themeAccent: 'violet',
      createdAt: 1732600000000,
      updatedAt: 1732600000000,
    },
    entities: [
      {
        id: 'sessions',
        label: 'Study Session',
        fields: [
          { key: 'topic', label: 'Topic', type: 'text', required: true },
          {
            key: 'subject',
            label: 'Subject',
            type: 'select',
            required: true,
            options: ['Mathematics', 'Science', 'Computing', 'History', 'Languages'],
          },
          { key: 'hours', label: 'Hours', type: 'number', required: true },
          { key: 'target_date', label: 'Target Date', type: 'date', required: true },
          { key: 'done', label: 'Completed', type: 'boolean', required: false },
        ],
      },
    ],
    computedMetrics: [
      {
        id: 'total_hours',
        label: 'Planned Hours',
        entityId: 'sessions',
        operation: 'sum',
        fieldKey: 'hours',
        format: 'number',
      },
      {
        id: 'completed_sessions',
        label: 'Completed Blocks',
        entityId: 'sessions',
        operation: 'count_where',
        filter: { fieldKey: 'done', operator: 'eq', value: true },
        format: 'number',
      },
    ],
    rules: [],
    views: [
      {
        id: 'planner_main',
        title: 'Study Schedule',
        layout: 'two-column',
        blocks: [
          {
            type: 'kpi_strip',
            metricIds: ['total_hours', 'completed_sessions'],
          },
          {
            type: 'record_form',
            entityId: 'sessions',
            submitLabel: 'Add Session',
          },
          {
            type: 'chart_bar',
            entityId: 'sessions',
            groupByField: 'subject',
            valueField: 'hours',
            title: 'Hours by Subject',
          },
          {
            type: 'record_table',
            entityId: 'sessions',
            columns: ['topic', 'subject', 'hours', 'target_date', 'done'],
            searchable: true,
            filterField: 'subject',
          },
        ],
      },
    ],
    testCases: [
      {
        id: 'tc_rev_1',
        name: 'Sums planned hours and completed blocks',
        entityId: 'sessions',
        seedRecords: [
          { topic: 'Linear Algebra', subject: 'Mathematics', hours: 2.5, target_date: '2026-11-15', done: true },
          { topic: 'Cell Biology', subject: 'Science', hours: 1.5, target_date: '2026-11-16', done: false },
        ],
        expectedMetrics: { total_hours: 4, completed_sessions: 1 },
      },
    ],
  },
];

