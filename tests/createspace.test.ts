import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CURATED_CATALOG } from '../src/lib/curatedCatalog';
import { runAppTests } from '../src/lib/testRunner';
import {
  computeCalculator,
  computeMetric,
  evaluateRules,
} from '../src/lib/rulesEngine';
import {
  exportAppPackageJson,
  parseImportedAppPackage,
} from '../src/lib/appStorage';
import { CreateSpaceAppSpecSchema } from '../src/types/appSpec';
import { CopilotProposalSchema } from '../src/types/copilotSpec';
import {
  GeneratedExperienceSchema,
  ReflectionFeedbackSchema,
  StoryChapterSchema,
} from '../src/types/schemas';
import {
  retrieveRelevantChunks,
  verifyAndBuildGroundedAnswer,
} from '../src/lib/knowledgeRetriever';
import { WordExplanationSchema } from '../src/types/knowledgeSpec';
import { PlayForgeGameSpecSchema } from '../src/types/playforgeSpec';
import {
  CURATED_PLAYFORGE_GAMES,
  safeEvaluateFormula,
} from '../src/lib/playforgeFormula';
import {
  alignSpokenTranscript,
  computeReadingReport,
  tokenizeReadingText,
} from '../src/lib/readingEvaluator';
import {
  EMPTY_MASTERY,
  computeUpdatedMastery,
} from '../src/lib/masteryStorage';

test('Curated catalog templates validate against Zod and pass all deterministic tests', () => {
  assert.equal(CURATED_CATALOG.length, 5);
  for (const spec of CURATED_CATALOG) {
    const parsed = CreateSpaceAppSpecSchema.safeParse(spec);
    assert.equal(parsed.success, true, `Schema failed for ${spec.meta.name}`);

    const report = runAppTests(spec);
    assert.ok(report.totalTests >= 1, `${spec.meta.name} must have >=1 test`);
    assert.equal(
      report.allPassed,
      true,
      `Deterministic tests failed for ${spec.meta.name}`
    );
  }
});

test('Rules engine computes metrics, rules, and safe calculator operations', () => {
  const records = [
    { item: 'A', cost: 100, status: 'Done' },
    { item: 'B', cost: 250, status: 'Open' },
    { item: 'C', cost: 50, status: 'Done' },
  ];

  assert.equal(
    computeMetric(
      { id: 's', label: 'Sum', entityId: 'e', operation: 'sum', fieldKey: 'cost', format: 'number' },
      records
    ),
    400
  );
  assert.equal(
    computeMetric(
      {
        id: 'cw',
        label: 'Done',
        entityId: 'e',
        operation: 'count_where',
        filter: { fieldKey: 'status', operator: 'eq', value: 'Done' },
        format: 'number',
      },
      records
    ),
    2
  );

  const alerts = evaluateRules(
    [
      {
        id: 'r1',
        name: 'High Cost',
        entityId: 'e',
        condition: { metricId: 'total', operator: 'gt', threshold: 300 },
        action: { type: 'show_alert', severity: 'warning', message: 'Over 300' },
      },
    ],
    { e: records },
    { total: 400 }
  );
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].ruleId, 'r1');

  assert.equal(computeCalculator([10, 0], 'div'), 0);
  assert.equal(computeCalculator([20, 150], 'percent_of'), 30);
});

test('App package export/import validates schema and rejects malformed packages', () => {
  const sample = CURATED_CATALOG[0];
  const exported = exportAppPackageJson(sample);
  const imported = parseImportedAppPackage(exported);

  assert.notEqual(imported.id, sample.id);
  assert.equal(imported.meta.name, sample.meta.name);

  assert.throws(() => parseImportedAppPackage('{not valid json'), SyntaxError);
  assert.throws(() =>
    parseImportedAppPackage(JSON.stringify({ spec: { specVersion: '1.0', meta: {} } }))
  );
});

test('PWA manifest and Service Worker enforce offline shell and origin safety', () => {
  const manifestRaw = fs.readFileSync(
    path.resolve('public/manifest.webmanifest'),
    'utf8'
  );
  const manifest = JSON.parse(manifestRaw);
  assert.equal(manifest.name, 'VoxLearn');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');

  const swSource = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.match(swSource, /url\.origin !== self\.location\.origin/);
  assert.match(swSource, /request\.method !== 'GET'/);
});

test('CopilotProposalSchema validates safe actions and rejects arbitrary actions', () => {
  const validAdd = CopilotProposalSchema.safeParse({
    action: 'add_record',
    entityId: 'items',
    proposedData: { item_name: 'A4 Paper', quantity: 20, unit_price: 5 },
    summary: 'Add 20 units of A4 Paper at $5 each',
    spokenReply: 'Ready to add 20 units of A4 Paper. Please confirm.',
  });
  assert.equal(validAdd.success, true);

  const validQuery = CopilotProposalSchema.safeParse({
    action: 'answer_query',
    answerText: 'You have 30 total units in stock.',
    spokenReply: 'You have 30 total units in stock.',
  });
  assert.equal(validQuery.success, true);

  const invalidExec = CopilotProposalSchema.safeParse({
    action: 'execute_js',
    code: 'alert(1)',
  });
  assert.equal(invalidExec.success, false);
});

test('GeneratedExperienceSchema supports optional visualShortcut and legacy packs', () => {
  const baseStory = {
    title: 'Ohm Law',
    introduction: 'Understanding voltage, current, and resistance in circuits.',
    learningObjectives: ['Relate V, I, and R', 'Apply Ohm law safely'],
    mode: 'story',
    keyTakeaways: ['V = I * R', 'Higher resistance reduces current'],
    story: {
      characters: [{ name: 'Maya', role: 'Engineer' }],
      setting: 'Electronics lab',
      chapters: [
        { chapterNumber: 1, title: 'Water Pipe Analogy', content: 'Voltage is pressure pushing electrons through a wire.' },
        { chapterNumber: 2, title: 'Balancing Load', content: 'Adding resistors limits current to protect LEDs.' },
      ],
    },
  };

  assert.equal(GeneratedExperienceSchema.safeParse(baseStory).success, true);

  const withShortcut = {
    ...baseStory,
    visualShortcut: {
      hook: 'Voltage pushes, Resistance squeezes, Current flows.',
      diagramSteps: [
        { stepNumber: 1, label: 'Voltage (V)', description: 'Electrical pressure' },
        { stepNumber: 2, label: 'Resistance (R)', description: 'Limits flow' },
        { stepNumber: 3, label: 'Current (I)', description: 'Resulting flow' },
      ],
      realWorldExample: 'Like squeezing a garden hose nozzle to reduce water flow.',
      tipsAndTricks: ['Cover the variable you want in the V-I-R triangle.'],
    },
  };

  assert.equal(GeneratedExperienceSchema.safeParse(withShortcut).success, true);
});

test('Local retriever ranks multi-document chunks and citation verifier drops hallucinated IDs', () => {
  const chunks = [
    { chunkId: 'docA_p1_c1', sourceId: 'docA', sourceName: 'Bio.pdf', pageNumber: 1, text: 'Photosynthesis converts light energy into chemical energy in chloroplasts.' },
    { chunkId: 'docA_p2_c1', sourceId: 'docA', sourceName: 'Bio.pdf', pageNumber: 2, text: 'Photolysis splits water molecules using light during the light-dependent reactions.' },
    { chunkId: 'docB_p4_c1', sourceId: 'docB', sourceName: 'Notes.txt', pageNumber: 4, text: 'The Calvin cycle fixes carbon dioxide into glucose in the stroma.' },
  ];

  const retrieved = retrieveRelevantChunks('Explain photolysis water light', chunks, 2);
  assert.equal(retrieved.length, 2);
  assert.equal(retrieved[0].chunkId, 'docA_p2_c1');

  const verified = verifyAndBuildGroundedAnswer(
    {
      answerSegments: [
        {
          statement: 'Photolysis splits water molecules using light.',
          citationChunkIds: ['docA_p2_c1', 'hallucinated_p99_c1'],
        },
      ],
      notFoundInSources: ['Exact enzyme kinetics'],
      suggestedLearningTopic: 'Photolysis in Photosynthesis',
      suggestedMiniAppPrompt: 'Build a photosynthesis revision quiz',
    },
    retrieved,
    false
  );

  assert.equal(verified.segments[0].citations.length, 1);
  assert.equal(verified.segments[0].citations[0].chunkId, 'docA_p2_c1');
  assert.equal(verified.segments[0].citations[0].pageNumber, 2);
  assert.equal(verified.segments[0].citations[0].verified, true);
});

test('WordExplanationSchema validates contextual definition and example', () => {
  const valid = WordExplanationSchema.safeParse({
    word: 'photolysis',
    pronunciation: 'foh-TOL-uh-sis',
    definition: 'Splitting water molecules using energy from sunlight.',
    realWorldExample: 'Like solar panels using sunlight to split water into hydrogen fuel.',
  });
  assert.equal(valid.success, true);
});

test('StoryChapterSchema supports legacy and enriched chapters, and ReflectionFeedbackSchema validates mentor feedback', () => {
  const legacyChapter = StoryChapterSchema.safeParse({
    chapterNumber: 1,
    title: 'Legacy Chapter',
    content: 'A detailed educational chapter that works without new optional fields.',
    conceptsExplained: ['DNS'],
  });
  assert.equal(legacyChapter.success, true);

  const enrichedChapter = StoryChapterSchema.safeParse({
    chapterNumber: 1,
    title: 'Enriched Chapter',
    content: 'A detailed educational chapter with real-world connections and spotlights.',
    conceptsExplained: ['DNS'],
    realWorldBridge: {
      analogy: 'Like looking up a contact name on your phone to dial their number.',
      whyItMatters: 'Without DNS, users would need to memorize IP addresses for every website.',
      quickTip: 'Flush your DNS cache if a newly moved site still loads the old page.',
    },
    conceptSpotlights: [
      {
        name: 'DNS',
        explanation: 'Domain Name System translates human-friendly names into IP addresses.',
      },
    ],
  });
  assert.equal(enrichedChapter.success, true);

  const validFeedback = ReflectionFeedbackSchema.safeParse({
    strength: 'Great job connecting step-by-step isolation to finding whether DNS or Wi-Fi failed.',
    missingPiece: 'Also consider checking browser cache or trying a second device to confirm.',
    suggestedActionPrompt: 'Build a 5-step website troubleshooting checklist app.',
  });
  assert.equal(validFeedback.success, true);

  const invalidFeedback = ReflectionFeedbackSchema.safeParse({
    strength: 'ok',
    missingPiece: '',
    suggestedActionPrompt: '',
  });
  assert.equal(invalidFeedback.success, false);
});

test('PlayForge curated games validate against PlayForgeGameSpecSchema and safeEvaluateFormula blocks unsafe expressions', () => {
  assert.equal(CURATED_PLAYFORGE_GAMES.length >= 3, true);
  for (const game of CURATED_PLAYFORGE_GAMES) {
    assert.equal(PlayForgeGameSpecSchema.safeParse(game).success, true);
  }

  assert.equal(
    safeEvaluateFormula('voltage * (voltage / resistance)', {
      voltage: 12,
      resistance: 6,
    }),
    24
  );

  assert.throws(() =>
    safeEvaluateFormula('process.exit(1)', { voltage: 12 })
  );
  assert.throws(() =>
    safeEvaluateFormula('voltage + unknownVar', { voltage: 12 })
  );
});

test('Speak & Master readingEvaluator aligns recognized, missed, uncertain, and pending words', () => {
  const original = 'Photosynthesis converts sunlight into chemical energy.';
  const tokens = tokenizeReadingText(original);
  assert.equal(tokens.length, 6);
  assert.equal(tokens[5].raw, 'energy.');

  // User skips "sunlight" and reads the rest with high confidence
  const aligned = alignSpokenTranscript(
    tokens,
    'photosynthesis converts into chemical energy',
    0.92
  );
  assert.equal(aligned[0].status, 'recognized');
  assert.equal(aligned[1].status, 'recognized');
  assert.equal(aligned[2].status, 'missed'); // sunlight skipped
  assert.equal(aligned[3].status, 'recognized');
  assert.equal(aligned[4].status, 'recognized');
  assert.equal(aligned[5].status, 'recognized');

  // Low confidence marks matched words as uncertain (amber)
  const lowConf = alignSpokenTranscript(tokens, 'photosynthesis', 0.4);
  assert.equal(lowConf[0].status, 'uncertain');
  assert.equal(lowConf[1].status, 'pending');

  const report = computeReadingReport(aligned);
  assert.equal(report.totalWords, 6);
  assert.equal(report.recognizedCount, 5);
  assert.equal(report.missedCount, 1);
  assert.deepEqual(report.missedWords, ['sunlight']);
  assert.equal(report.completionPct, 83);
});

test('GeneratedExperienceSchema validates combined dual-section unified experiences', () => {
  const combinedStoryCinema = GeneratedExperienceSchema.safeParse({
    title: 'How DNS Works',
    introduction: 'DNS translates friendly website names into numerical IP addresses.',
    learningObjectives: ['Understand DNS lookup', 'See how browsers find servers'],
    keyTakeaways: [
      'DNS acts as an internet phonebook',
      'Browsers use the returned IP to connect to servers',
    ],
    mode: 'story',
    audience: 'student',
    difficulty: 'beginner',
    language: 'English',
    story: {
      characters: [{ name: 'Aria', role: 'Guide' }],
      setting: 'Digital City',
      chapters: [
        {
          chapterNumber: 1,
          title: 'Finding the Address',
          content: 'Aria showed Finn how DNS maps domain names to IP addresses quickly.',
          conceptsExplained: ['DNS'],
        },
        {
          chapterNumber: 2,
          title: 'Connecting to the Server',
          content: 'Once the IP address is known, the browser initiates a TCP/TLS connection.',
          conceptsExplained: ['TCP/TLS'],
        },
      ],
      reflectionQuestions: ['Why would browsing be harder without DNS?'],
    },
    storyboard: {
      scenes: [
        {
          sceneNumber: 1,
          title: 'Typing the URL',
          visualDescription: 'Close-up of a browser address bar glowing as the user types.',
          narration: 'Every web visit begins with a human-friendly domain name.',
          learningConcept: 'Domain Name',
        },
        {
          sceneNumber: 2,
          title: 'Phonebook Lookup',
          visualDescription: 'Animated beam connecting a laptop to a DNS resolver tower.',
          narration: 'The DNS resolver returns the exact server IP address.',
          learningConcept: 'DNS Resolution',
        },
      ],
    },
  });
  assert.equal(combinedStoryCinema.success, true);
});

test('masteryStorage tracks weak concepts and promotes them to mastered at >= 80%', () => {
  const afterWeak = computeUpdatedMastery(EMPTY_MASTERY, {
    topic: 'Photosynthesis',
    scorePct: 60,
    kind: 'reading',
    missedWords: ['photolysis'],
  });
  assert.deepEqual(afterWeak.weakConcepts, ['Photosynthesis']);
  assert.deepEqual(afterWeak.masteredConcepts, []);
  assert.equal(afterWeak.readingSessions.length, 1);

  const afterMastered = computeUpdatedMastery(afterWeak, {
    topic: 'Photosynthesis',
    scorePct: 90,
    kind: 'practice',
  });
  assert.deepEqual(afterMastered.weakConcepts, []);
  assert.deepEqual(afterMastered.masteredConcepts, ['Photosynthesis']);
  assert.equal(afterMastered.completedScenarios, 1);
});
