import type { PlayForgeGameSpec } from '../types/playforgeSpec';

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' }
  | { type: 'paren'; value: '(' | ')' };

function tokenizeFormula(formula: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < formula.length) {
    const ch = formula[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < formula.length && /[0-9.]/.test(formula[i])) {
        numStr += formula[i++];
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) {
        throw new Error(`Invalid number in formula: ${numStr}`);
      }
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < formula.length && /[a-zA-Z0-9_]/.test(formula[i])) {
        ident += formula[i++];
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }
    throw new Error(`Unsafe or unsupported token "${ch}" in formula.`);
  }

  return tokens;
}

/**
 * Safe recursive-descent arithmetic evaluator (zero eval / Function).
 * Supports +, -, *, /, parentheses, numbers, and variable lookups.
 */
export function safeEvaluateFormula(
  formula: string,
  vars: Record<string, number>
): number {
  const tokens = tokenizeFormula(formula);
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    return tokens[pos++];
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        left = t.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.value === '*' || t.value === '/')) {
        consume();
        const right = parseFactor();
        left = t.value === '*' ? left * right : right === 0 ? 0 : left / right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseFactor(): number {
    const t = peek();
    if (!t) throw new Error('Unexpected end of formula.');

    if (t.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const val = parseFactor();
      return t.value === '-' ? -val : val;
    }
    if (t.type === 'num') {
      consume();
      return t.value;
    }
    if (t.type === 'ident') {
      consume();
      if (!(t.value in vars)) {
        throw new Error(`Unknown variable "${t.value}" in formula.`);
      }
      return vars[t.value];
    }
    if (t.type === 'paren' && t.value === '(') {
      consume();
      const val = parseExpression();
      const close = peek();
      if (close?.type !== 'paren' || close.value !== ')') {
        throw new Error('Missing closing parenthesis in formula.');
      }
      consume();
      return val;
    }
    throw new Error('Invalid syntax in formula.');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing tokens in formula.');
  }
  return Math.round(result * 100) / 100;
}

export const CURATED_PLAYFORGE_GAMES: PlayForgeGameSpec[] = [
  {
    id: 'curated-dns-escape',
    title: 'DNS Outage Escape Room',
    topic: 'How DNS & HTTPS Load a Website',
    mode: 'adventure',
    language: 'English',
    description:
      'A production site just went blank. Follow the network clues and fix the failing layer before your team loses uptime.',
    createdAt: 1700000000000,
    adventure: {
      setting: 'Mission Control — Night Shift Network Outage',
      startingHp: 3,
      startNodeId: 'node-1',
      nodes: [
        {
          id: 'node-1',
          title: 'Stage 1: The Blank Browser Tab',
          narrative:
            'You type app.school.org and immediately see "DNS_PROBE_FINISHED_NXDOMAIN". Your coworker wants to replace the database server.',
          clueUnlocked: 'Clue #1: NXDOMAIN means Name-to-IP lookup failed.',
          choices: [
            {
              id: 'c1',
              label: 'Inspect DNS records instead of restarting the database',
              nextNodeId: 'node-2',
              hpDelta: 0,
              conceptExplanation:
                'Correct! NXDOMAIN happens before any TCP or database connection—the browser could not resolve the domain name into an IP address.',
              isGoal: false,
            },
            {
              id: 'c2',
              label: 'Reboot the SQL database immediately',
              nextNodeId: 'node-1',
              hpDelta: -1,
              conceptExplanation:
                'Rebooting the database does not fix DNS resolution because the browser never reached the server IP.',
              isGoal: false,
            },
          ],
        },
        {
          id: 'node-2',
          title: 'Stage 2: The Expired Certificate',
          narrative:
            'DNS now returns 203.0.113.42, and TCP connects—but Chrome blocks the page with a padlock warning.',
          clueUnlocked: 'Clue #2: TLS Handshake verifies server identity.',
          choices: [
            {
              id: 'c3',
              label: 'Renew the TLS/SSL certificate on the web gateway',
              nextNodeId: 'node-win',
              hpDelta: 0,
              conceptExplanation:
                'Spot on! After DNS finds the IP and TCP connects, TLS verifies the certificate to encrypt traffic.',
              isGoal: true,
            },
            {
              id: 'c4',
              label: 'Delete all CSS files from the server',
              nextNodeId: 'node-2',
              hpDelta: -1,
              conceptExplanation:
                'CSS controls styling, not HTTPS encryption or certificate trust.',
              isGoal: false,
            },
          ],
        },
        {
          id: 'node-win',
          title: 'Site Restored!',
          narrative:
            'DNS resolves cleanly, TLS handshake succeeds, and users can log in again.',
          choices: [],
        },
      ],
    },
  },
  {
    id: 'curated-ohms-lab',
    title: "Ohm's Law Interactive Lab",
    topic: "Ohm's Law (V = I × R)",
    mode: 'sandbox',
    language: 'English',
    description:
      'Adjust Voltage and Resistance sliders to observe live Current and Power changes and complete all circuit missions.',
    createdAt: 1700000000001,
    sandbox: {
      labTitle: 'DC Circuit Variable Lab',
      variables: [
        {
          key: 'voltage',
          label: 'Voltage (V)',
          min: 1,
          max: 24,
          step: 1,
          unit: 'V',
          defaultValue: 6,
        },
        {
          key: 'resistance',
          label: 'Resistance (R)',
          min: 1,
          max: 20,
          step: 1,
          unit: 'Ω',
          defaultValue: 3,
        },
      ],
      outputs: [
        {
          key: 'current',
          label: 'Current (I = V / R)',
          unit: 'A',
          formula: 'voltage / resistance',
          maxExpected: 10,
        },
        {
          key: 'power',
          label: 'Power (P = V × I)',
          unit: 'W',
          formula: 'voltage * (voltage / resistance)',
          maxExpected: 120,
        },
      ],
      missions: [
        {
          id: 'm1',
          goalText: 'Set Current (I) to at least 4 A without exceeding 12 V.',
          targetOutputKey: 'current',
          operator: 'gte',
          targetMin: 4,
          hint: 'Lower Resistance or raise Voltage up to 12 V so V / R ≥ 4.',
        },
        {
          id: 'm2',
          goalText: 'Keep Power (P) safely between 15 W and 30 W.',
          targetOutputKey: 'power',
          operator: 'between',
          targetMin: 15,
          targetMax: 30,
          hint: 'Try Voltage = 12 V and Resistance = 6 Ω (P = 24 W).',
        },
      ],
    },
  },
  {
    id: 'curated-photosynthesis-boss',
    title: 'Photosynthesis Boss Battle',
    topic: 'Photosynthesis Light & Calvin Cycle',
    mode: 'boss_duel',
    language: 'English',
    description:
      'Defeat the Misconception Boss by spotting false biology claims—tap or speak your answer!',
    createdAt: 1700000000002,
    boss_duel: {
      bossName: 'Dr. Shade',
      bossTitle: 'Master of Plant Misconceptions',
      bossHp: 3,
      playerHearts: 3,
      rounds: [
        {
          clue: 'Light-dependent reactions take place in the thylakoid membranes inside chloroplasts.',
          misconceptionStatement:
            'Plants get their food mass mainly by sucking up soil through their roots.',
          options: [
            'False — most plant dry mass comes from carbon dioxide (CO₂) fixed in the Calvin cycle',
            'True — soil minerals turn directly into glucose in the roots',
            'False — plants absorb ready-made glucose from rainwater',
          ],
          correctIndex: 0,
          explanation:
            'The Calvin cycle fixes carbon from atmospheric CO₂ into glucose, which builds most of a plant’s biomass.',
          voiceKeywords: ['carbon', 'co2', 'calvin', 'false'],
        },
        {
          clue: 'Water molecules are split (photolysis) during the light-dependent stage.',
          misconceptionStatement:
            'The oxygen gas (O₂) plants release comes from splitting carbon dioxide (CO₂).',
          options: [
            'True — CO₂ splits into carbon and O₂ gas',
            'False — released O₂ comes from splitting water (H₂O) molecules',
            'False — O₂ is absorbed, never released',
          ],
          correctIndex: 1,
          explanation:
            'Photolysis uses light energy to split H₂O, releasing O₂ gas as a byproduct while energizing electrons.',
          voiceKeywords: ['water', 'h2o', 'photolysis', 'false'],
        },
        {
          clue: 'Chlorophyll reflects green wavelengths and absorbs red and blue light.',
          misconceptionStatement:
            'Green light is the most effective color for driving photosynthesis.',
          options: [
            'True — green leaves absorb 100% of green light',
            'False — chlorophyll reflects green light and absorbs red/blue wavelengths best',
            'True — only green light reaches the stroma',
          ],
          correctIndex: 1,
          explanation:
            'Leaves appear green precisely because chlorophyll reflects green light rather than absorbing it.',
          voiceKeywords: ['reflect', 'red', 'blue', 'false'],
        },
      ],
    },
  },
];

