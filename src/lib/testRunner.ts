import type {
  CreateSpaceAppSpec,
  TestCaseAssertionResult,
  TestCaseResult,
  TestRunReport,
} from '../types/appSpec';
import {
  computeAllMetrics,
  evaluateRules,
  type RecordDataMap,
} from './rulesEngine';

const FLOAT_TOLERANCE = 0.01;

/**
 * Deterministically executes every test case declared in a CreateSpaceAppSpec
 * against the safe rulesEngine (zero eval, zero AI calls at test runtime).
 */
export function runAppTests(spec: CreateSpaceAppSpec): TestRunReport {
  const defaultEntityId = spec.entities[0]?.id ?? 'default';
  const results: TestCaseResult[] = [];

  for (const tc of spec.testCases) {
    const targetEntityId = tc.entityId || defaultEntityId;
    const recordsByEntity: Record<string, RecordDataMap[]> = {};
    for (const ent of spec.entities) {
      recordsByEntity[ent.id] = [];
    }
    recordsByEntity[targetEntityId] = tc.seedRecords as RecordDataMap[];

    const metricsMap = computeAllMetrics(spec.computedMetrics, recordsByEntity);
    const triggeredAlerts = evaluateRules(spec.rules, recordsByEntity, metricsMap);
    const triggeredRuleIds = new Set(triggeredAlerts.map((a) => a.ruleId));

    const assertions: TestCaseAssertionResult[] = [];

    for (const [metricId, expectedVal] of Object.entries(tc.expectedMetrics)) {
      const actualVal = metricsMap[metricId];
      const exists = actualVal !== undefined;
      const passed =
        exists && Math.abs(actualVal - expectedVal) <= FLOAT_TOLERANCE;

      assertions.push({
        label: `Metric "${metricId}"`,
        passed,
        expected: String(expectedVal),
        actual: exists ? String(Math.round(actualVal * 100) / 100) : 'missing',
      });
    }

    if (tc.expectedAlerts && tc.expectedAlerts.length > 0) {
      for (const expectedRuleId of tc.expectedAlerts) {
        const fired = triggeredRuleIds.has(expectedRuleId);
        assertions.push({
          label: `Alert "${expectedRuleId}"`,
          passed: fired,
          expected: 'triggered',
          actual: fired ? 'triggered' : 'not triggered',
        });
      }
    }

    const tcPassed =
      assertions.length > 0 && assertions.every((a) => a.passed);

    results.push({
      testId: tc.id,
      name: tc.name,
      passed: tcPassed,
      assertions,
    });
  }

  const passedTests = results.filter((r) => r.passed).length;

  return {
    appId: spec.id,
    ranAt: Date.now(),
    totalTests: results.length,
    passedTests,
    allPassed: results.length > 0 && passedTests === results.length,
    results,
  };
}

