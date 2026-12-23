import { CONCEPTS } from '../src/lib/curriculum';
import { BKT_DEFAULTS, classifyDiagnosis, DEFAULT_THRESHOLDS, selectScaffoldingLevel } from '../src/lib/learningEngine';
import type {
  ConceptMasteryState,
  FacultyReviewRecord,
  GapReportItem,
  LearnerProfile,
  OutboundSyncEvent,
  PipelineHandoffEvent,
  PracticeAttempt,
  TutorMessage,
  TutorThresholds,
} from '../src/types/contracts';

export interface PersistedDatabase {
  learners: LearnerProfile[];
  mastery: Record<string, Record<string, ConceptMasteryState>>;
  gaps: Record<string, GapReportItem[]>;
  attempts: PracticeAttempt[];
  messages: TutorMessage[];
  facultyReviews: Record<string, FacultyReviewRecord>;
  thresholds: TutorThresholds;
  handoffEvents: PipelineHandoffEvent[];
  outboundSyncEvents: OutboundSyncEvent[];
}

function emptyMastery(conceptId: string): ConceptMasteryState {
  return {
    concept_id: conceptId,
    bkt_mastery: BKT_DEFAULTS.pInit,
    independent_mastery: BKT_DEFAULTS.pInit,
    exp_mastery: BKT_DEFAULTS.pInit,
    is_calibrated: false,
    total_attempts: 0,
    independent_attempts: 0,
    independent_correct: 0,
    assisted_attempts: 0,
    assisted_correct: 0,
    consecutive_failures: 0,
    consecutive_independent_wins: 0,
    recent_hints_used: 0,
    diagnosis_state: 'NOT_ENOUGH_EVIDENCE',
    scaffolding_level: 'L0',
    error_counts: {},
    error_tasks: {},
    history: [],
  };
}

function buildMasteryMap(): Record<string, ConceptMasteryState> {
  const map: Record<string, ConceptMasteryState> = {};
  for (const c of CONCEPTS) {
    map[c.id] = emptyMastery(c.id);
  }
  return map;
}

export function createSeedDatabase(): PersistedDatabase {
  const learners: LearnerProfile[] = [
    {
      student_id: 'S-014',
      pseudonym: 'L-014',
      display_name: 'Ananya R.',
      cohort: 'WMAD-2026-A',
      proficiency_level: 'beginner',
      preferred_style: 'step-by-step',
      pace: 'needs-review',
      active_concept_id: 'form_validation',
      days_since_active: 0,
      regular_use: true,
      persona_summary: 'Struggles with whitespace trimming & preventDefault in JS form validation; open misconception hypothesis.',
    },
    {
      student_id: 'S-007',
      pseudonym: 'L-007',
      display_name: 'Karthik M.',
      cohort: 'WMAD-2026-A',
      proficiency_level: 'developing',
      preferred_style: 'concise-examples',
      pace: 'steady',
      active_concept_id: 'form_validation',
      days_since_active: 1,
      regular_use: true,
      persona_summary: 'Developing across events and forms; occasionally asks for the final answer early.',
    },
    {
      student_id: 'S-022',
      pseudonym: 'L-022',
      display_name: 'Priya S.',
      cohort: 'WMAD-2026-A',
      proficiency_level: 'proficient',
      preferred_style: 'concise-examples',
      pace: 'accelerated',
      active_concept_id: 'form_validation',
      days_since_active: 0,
      regular_use: true,
      persona_summary: 'Strong independent performer; ready for L0 transfer challenges and edge-case reviews.',
    },
    {
      student_id: 'S-031',
      pseudonym: 'L-031',
      display_name: 'Vikram N.',
      cohort: 'WMAD-2026-A',
      proficiency_level: 'developing',
      preferred_style: 'visual-analogies',
      pace: 'needs-review',
      active_concept_id: 'form_validation',
      days_since_active: 9,
      regular_use: true,
      persona_summary: 'Returning after 9 days away; completes tasks only with hints (assisted wins cannot earn STRONG).',
    },
  ];

  // S-014 Ananya R.
  const m014 = buildMasteryMap();
  m014.html_forms = {
    ...emptyMastery('html_forms'),
    bkt_mastery: 0.74,
    independent_mastery: 0.71,
    exp_mastery: 0.68,
    total_attempts: 3,
    independent_attempts: 2,
    independent_correct: 2,
    assisted_attempts: 1,
    assisted_correct: 1,
    recent_hints_used: 1,
    diagnosis_state: 'DEVELOPING',
    scaffolding_level: 'L1',
    history: [
      { attempt_id: 'A-101', timestamp: '2026-12-10T09:15:00Z', bkt_after: 0.41, exp_after: 0.35, correct: true, assisted: true, hints_used: 1, label: 'HTML form #1' },
      { attempt_id: 'A-102', timestamp: '2026-12-12T10:20:00Z', bkt_after: 0.61, exp_after: 0.55, correct: true, assisted: false, hints_used: 0, label: 'HTML form #2' },
      { attempt_id: 'A-103', timestamp: '2026-12-14T11:00:00Z', bkt_after: 0.74, exp_after: 0.68, correct: true, assisted: false, hints_used: 0, label: 'HTML form #3' },
    ],
  };
  m014.css_flexbox = {
    ...emptyMastery('css_flexbox'),
    bkt_mastery: 0.62,
    independent_mastery: 0.58,
    exp_mastery: 0.52,
    total_attempts: 3,
    independent_attempts: 2,
    independent_correct: 1,
    assisted_attempts: 1,
    assisted_correct: 1,
    recent_hints_used: 2,
    diagnosis_state: 'DEVELOPING',
    scaffolding_level: 'L2',
    history: [
      { attempt_id: 'A-104', timestamp: '2026-12-13T14:00:00Z', bkt_after: 0.28, exp_after: 0.14, correct: false, assisted: false, hints_used: 0, label: 'Flex nav #1' },
      { attempt_id: 'A-105', timestamp: '2026-12-15T14:10:00Z', bkt_after: 0.48, exp_after: 0.34, correct: true, assisted: true, hints_used: 2, label: 'Flex nav #2' },
      { attempt_id: 'A-106', timestamp: '2026-12-16T15:30:00Z', bkt_after: 0.62, exp_after: 0.52, correct: true, assisted: false, hints_used: 0, label: 'Flex nav #3' },
    ],
  };
  m014.form_validation = {
    ...emptyMastery('form_validation'),
    bkt_mastery: 0.29,
    independent_mastery: 0.18,
    exp_mastery: 0.22,
    total_attempts: 5,
    independent_attempts: 2,
    independent_correct: 0,
    assisted_attempts: 3,
    assisted_correct: 1,
    consecutive_failures: 3,
    recent_hints_used: 6,
    error_counts: { 'R-FRM-01': 3, 'R-DOM-01': 2 },
    error_tasks: { 'R-FRM-01': ['ex-form-val', 'ex-form-phone-transfer'], 'R-DOM-01': ['ex-form-val'] },
    diagnosis_state: 'POSSIBLE_MISCONCEPTION',
    scaffolding_level: 'L4',
    history: [
      { attempt_id: 'A-201', timestamp: '2026-12-17T09:00:00Z', bkt_after: 0.2, exp_after: 0.14, correct: false, assisted: false, hints_used: 0, label: 'Email val #1' },
      { attempt_id: 'A-202', timestamp: '2026-12-18T10:15:00Z', bkt_after: 0.18, exp_after: 0.1, correct: false, assisted: true, hints_used: 2, label: 'Email val #2' },
      { attempt_id: 'A-203', timestamp: '2026-12-19T11:30:00Z', bkt_after: 0.34, exp_after: 0.26, correct: true, assisted: true, hints_used: 2, label: 'Email val #3' },
      { attempt_id: 'A-204', timestamp: '2026-12-20T15:00:00Z', bkt_after: 0.31, exp_after: 0.19, correct: false, assisted: false, hints_used: 0, label: 'Phone transfer' },
      { attempt_id: 'A-205', timestamp: '2026-12-21T16:40:00Z', bkt_after: 0.29, exp_after: 0.22, correct: false, assisted: true, hints_used: 2, label: 'Email val #4' },
    ],
  };

  // S-007 Karthik M.
  const m007 = buildMasteryMap();
  m007.js_variables_funcs = {
    ...emptyMastery('js_variables_funcs'),
    bkt_mastery: 0.88,
    independent_mastery: 0.88,
    exp_mastery: 0.84,
    total_attempts: 4,
    independent_attempts: 4,
    independent_correct: 4,
    diagnosis_state: 'STRONG',
    scaffolding_level: 'L0',
    history: [
      { attempt_id: 'A-301', timestamp: '2026-12-12T10:00:00Z', bkt_after: 0.66, exp_after: 0.44, correct: true, assisted: false, hints_used: 0, label: 'Cart #1' },
      { attempt_id: 'A-302', timestamp: '2026-12-13T10:00:00Z', bkt_after: 0.81, exp_after: 0.61, correct: true, assisted: false, hints_used: 0, label: 'Cart #2' },
      { attempt_id: 'A-303', timestamp: '2026-12-14T10:00:00Z', bkt_after: 0.86, exp_after: 0.73, correct: true, assisted: false, hints_used: 0, label: 'Cart #3' },
      { attempt_id: 'A-304', timestamp: '2026-12-15T10:00:00Z', bkt_after: 0.88, exp_after: 0.84, correct: true, assisted: false, hints_used: 0, label: 'Cart #4' },
    ],
  };
  m007.event_handling = {
    ...emptyMastery('event_handling'),
    bkt_mastery: 0.66,
    independent_mastery: 0.66,
    exp_mastery: 0.6,
    total_attempts: 2,
    independent_attempts: 2,
    independent_correct: 1,
    diagnosis_state: 'DEVELOPING',
    scaffolding_level: 'L2',
    history: [
      { attempt_id: 'A-305', timestamp: '2026-12-16T09:00:00Z', bkt_after: 0.34, exp_after: 0.28, correct: false, assisted: false, hints_used: 0, label: 'Events #1' },
      { attempt_id: 'A-306', timestamp: '2026-12-17T09:00:00Z', bkt_after: 0.66, exp_after: 0.6, correct: true, assisted: false, hints_used: 0, label: 'Events #2' },
    ],
  };
  m007.form_validation = {
    ...emptyMastery('form_validation'),
    bkt_mastery: 0.58,
    independent_mastery: 0.54,
    exp_mastery: 0.52,
    total_attempts: 2,
    independent_attempts: 1,
    independent_correct: 1,
    assisted_attempts: 1,
    assisted_correct: 0,
    recent_hints_used: 1,
    diagnosis_state: 'DEVELOPING',
    scaffolding_level: 'L2',
    history: [
      { attempt_id: 'A-307', timestamp: '2026-12-19T12:00:00Z', bkt_after: 0.38, exp_after: 0.24, correct: false, assisted: true, hints_used: 1, label: 'Email val #1' },
      { attempt_id: 'A-308', timestamp: '2026-12-20T12:00:00Z', bkt_after: 0.58, exp_after: 0.52, correct: true, assisted: false, hints_used: 0, label: 'Email val #2' },
    ],
  };

  // S-022 Priya S.
  const m022 = buildMasteryMap();
  for (const id of ['html_forms', 'css_flexbox', 'js_variables_funcs', 'dom_manipulation', 'event_handling']) {
    m022[id] = {
      ...emptyMastery(id),
      bkt_mastery: 0.9,
      independent_mastery: 0.9,
      exp_mastery: 0.87,
      total_attempts: 3,
      independent_attempts: 3,
      independent_correct: 3,
      diagnosis_state: 'STRONG',
      scaffolding_level: 'L0',
      history: [
        { attempt_id: `A-P-${id}-1`, timestamp: '2026-12-10T10:00:00Z', bkt_after: 0.66, exp_after: 0.44, correct: true, assisted: false, hints_used: 0, label: 'Attempt 1' },
        { attempt_id: `A-P-${id}-2`, timestamp: '2026-12-12T10:00:00Z', bkt_after: 0.85, exp_after: 0.72, correct: true, assisted: false, hints_used: 0, label: 'Attempt 2' },
        { attempt_id: `A-P-${id}-3`, timestamp: '2026-12-14T10:00:00Z', bkt_after: 0.9, exp_after: 0.87, correct: true, assisted: false, hints_used: 0, label: 'Attempt 3' },
      ],
    };
  }
  m022.form_validation = {
    ...emptyMastery('form_validation'),
    bkt_mastery: 0.91,
    independent_mastery: 0.91,
    exp_mastery: 0.88,
    total_attempts: 3,
    independent_attempts: 3,
    independent_correct: 3,
    consecutive_independent_wins: 3,
    diagnosis_state: 'STRONG',
    scaffolding_level: 'L0',
    history: [
      { attempt_id: 'A-401', timestamp: '2026-12-16T10:00:00Z', bkt_after: 0.66, exp_after: 0.44, correct: true, assisted: false, hints_used: 0, label: 'Email val #1' },
      { attempt_id: 'A-402', timestamp: '2026-12-18T10:00:00Z', bkt_after: 0.86, exp_after: 0.71, correct: true, assisted: false, hints_used: 0, label: 'Phone transfer' },
      { attempt_id: 'A-403', timestamp: '2026-12-20T10:00:00Z', bkt_after: 0.91, exp_after: 0.88, correct: true, assisted: false, hints_used: 0, label: 'Edge cases' },
    ],
  };

  // S-031 Vikram N. (assisted wins only -> DEVELOPING, never STRONG; 9 days inactive!)
  const m031 = buildMasteryMap();
  m031.form_validation = {
    ...emptyMastery('form_validation'),
    bkt_mastery: 0.86,
    independent_mastery: 0.25,
    exp_mastery: 0.42,
    total_attempts: 4,
    independent_attempts: 0,
    independent_correct: 0,
    assisted_attempts: 4,
    assisted_correct: 3,
    recent_hints_used: 8,
    diagnosis_state: classifyDiagnosis({
      bktMastery: 0.86,
      totalAttempts: 4,
      independentAttempts: 0,
      independentCorrect: 0,
      errorCounts: {},
      errorTasks: {},
    }), // Guaranteed DEVELOPING!
    scaffolding_level: selectScaffoldingLevel({
      bktMastery: 0.86,
      attemptCount: 4,
      consecutiveFailures: 0,
      hasSyntaxOrValidationError: false,
      hasMisconception: false,
    }),
    history: [
      { attempt_id: 'A-501', timestamp: '2026-12-10T10:00:00Z', bkt_after: 0.35, exp_after: 0.14, correct: false, assisted: true, hints_used: 2, label: 'Email val #1' },
      { attempt_id: 'A-502', timestamp: '2026-12-11T10:00:00Z', bkt_after: 0.62, exp_after: 0.25, correct: true, assisted: true, hints_used: 2, label: 'Email val #2' },
      { attempt_id: 'A-503', timestamp: '2026-12-12T10:00:00Z', bkt_after: 0.77, exp_after: 0.33, correct: true, assisted: true, hints_used: 2, label: 'Email val #3' },
      { attempt_id: 'A-504', timestamp: '2026-12-13T10:00:00Z', bkt_after: 0.86, exp_after: 0.42, correct: true, assisted: true, hints_used: 2, label: 'Email val #4' },
    ],
  };

  const gaps: Record<string, GapReportItem[]> = {
    'S-014': [
      {
        student_id: 'S-014',
        concept_id: 'form_validation',
        status: 'open',
        pattern: 'misconception',
        diagnosis_state: 'POSSIBLE_MISCONCEPTION',
        misconception_indicator: 'confirmed',
        rule_ids: ['R-FRM-01', 'R-DOM-01'],
        evidence: ['A-201', 'A-202', 'A-204', 'A-205'],
        priority: 1,
        trend: 'down',
        confidence: 'moderate',
        sessions_open: 3,
        hypothesis_note: 'May assume whitespace strings evaluate as empty without .trim(), and forgets preventDefault() on submit.',
      },
      {
        student_id: 'S-014',
        concept_id: 'dom_manipulation',
        status: 'monitoring',
        pattern: 'one-off',
        diagnosis_state: 'KNOWLEDGE_GAP',
        misconception_indicator: 'possible',
        rule_ids: ['R-DOM-02'],
        evidence: ['A-202'],
        priority: 2,
        trend: 'flat',
        confidence: 'low',
        sessions_open: 1,
        hypothesis_note: 'Used innerHTML for plain validation feedback text instead of textContent.',
      },
    ],
    'S-007': [
      {
        student_id: 'S-007',
        concept_id: 'form_validation',
        status: 'monitoring',
        pattern: 'one-off',
        diagnosis_state: 'DEVELOPING',
        misconception_indicator: 'none',
        rule_ids: ['R-FRM-02'],
        evidence: ['A-307'],
        priority: 2,
        trend: 'up',
        confidence: 'low',
        sessions_open: 1,
        hypothesis_note: 'Regex anchors (^ and $) missed on one earlier attempt; improving.',
      },
    ],
    'S-022': [],
    'S-031': [
      {
        student_id: 'S-031',
        concept_id: 'form_validation',
        status: 'open',
        pattern: 'recurring',
        diagnosis_state: 'DEVELOPING',
        misconception_indicator: 'possible',
        rule_ids: ['R-FRM-01'],
        evidence: ['A-501', 'A-502', 'A-503', 'A-504'],
        priority: 2,
        trend: 'flat',
        confidence: 'moderate',
        sessions_open: 2,
        hypothesis_note: 'Passes only with 2+ hints each attempt; needs an unassisted transfer check after returning.',
      },
    ],
  };

  const attempts: PracticeAttempt[] = [
    {
      id: 'A-205',
      student_id: 'S-014',
      exercise_id: 'ex-form-val',
      concept_id: 'form_validation',
      code: `form.addEventListener('submit', (e) => {\n  const email = emailInput.value;\n  if (email == '') errorBox.innerHTML = 'Required';\n});`,
      passed: false,
      assisted: true,
      hints_used: 2,
      outcome_score: 0,
      matched_rules: ['R-DOM-01', 'R-FRM-01', 'R-JS-02', 'R-DOM-02'],
      failed_checks: [
        { id: 'c-fv-1', label: 'Cancels default form submission with event.preventDefault()', ruleId: 'R-DOM-01', feedback: 'Missing event.preventDefault().' },
        { id: 'c-fv-2', label: 'Strips surrounding spaces with .trim()', ruleId: 'R-FRM-01', feedback: 'Call .trim() before checking emptiness.' },
      ],
      grader_name: 'Static + DOM rules',
      feedback_summary: '4 checks need attention (R-DOM-01, R-FRM-01, R-JS-02, R-DOM-02). Focus on event.preventDefault() and .trim().',
      bkt_before: 0.31,
      bkt_after: 0.29,
      diagnosis_after: 'POSSIBLE_MISCONCEPTION',
      scaffolding_after: 'L4',
      timestamp: '2026-12-21T16:40:00Z',
    },
    {
      id: 'A-403',
      student_id: 'S-022',
      exercise_id: 'ex-form-val',
      concept_id: 'form_validation',
      code: `form.addEventListener('submit', (e) => {\n  e.preventDefault();\n  const email = emailInput.value.trim();\n  errorBox.textContent = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) ? 'OK' : 'Invalid';\n});`,
      passed: true,
      assisted: false,
      hints_used: 0,
      outcome_score: 1,
      matched_rules: [],
      failed_checks: [],
      grader_name: 'Static + DOM rules',
      feedback_summary: 'All 6 checks passed independently with zero hints.',
      bkt_before: 0.86,
      bkt_after: 0.91,
      diagnosis_after: 'STRONG',
      scaffolding_after: 'L0',
      timestamp: '2026-12-20T10:00:00Z',
    },
  ];

  const messages: TutorMessage[] = [
    {
      id: 'M-1001',
      session_id: 'sess-S-014',
      student_id: 'S-014',
      concept_id: 'form_validation',
      role: 'student',
      intent: 'question',
      content: 'Why does my signup form still submit and wipe the screen when I type only spaces?',
      scaffolding_level: 'L4',
      lenscode_tier: 'S4',
      source_mode: 'template_fallback',
      grounded_passage_ids: ['p-val-1', 'p-evt-1'],
      guard_triggered: false,
      guard_note: null,
      timestamp: '2026-12-21T16:42:00Z',
    },
    {
      id: 'M-1002',
      session_id: 'sess-S-014',
      student_id: 'S-014',
      concept_id: 'form_validation',
      role: 'tutor',
      intent: 'explain',
      content:
        'Two separate browser behaviors team up here.\n\n1. **Spaces count as characters:** `"   "` has length 3, so checking `email === ""` treats it as filled in. Always normalize with `emailInput.value.trim()` before validating.\n2. **Default form reload:** Unless your `submit` listener calls `event.preventDefault()`, the browser immediately reloads the page and clears your message.\n\nLet’s work at L4 (partial code) so you finish the critical lines yourself:\n```js\nform.addEventListener("submit", (event) => {\n  event.preventDefault();\n  const email = emailInput.value.trim();\n  // TODO: if email === "", write to errorBox.textContent and return\n});\n```',
      scaffolding_level: 'L4',
      lenscode_tier: 'S4',
      source_mode: 'template_fallback',
      grounded_passage_ids: ['p-val-1', 'p-evt-1'],
      guard_triggered: false,
      guard_note: null,
      understanding_check: {
        prompt: 'What does `"   ".trim().length` evaluate to, and why does that help your `if` check?',
        kind: 'predict',
      },
      rating: null,
      timestamp: '2026-12-21T16:42:12Z',
    },
  ];

  return {
    learners,
    mastery: {
      'S-014': m014,
      'S-007': m007,
      'S-022': m022,
      'S-031': m031,
    },
    gaps,
    attempts,
    messages,
    facultyReviews: {},
    thresholds: { ...DEFAULT_THRESHOLDS },
    handoffEvents: [
      {
        id: 'HO-1001',
        student_id: 'S-014',
        concept_id: 'form_validation',
        rule_ids: ['R-FRM-01', 'R-DOM-01'],
        diagnosis_state: 'POSSIBLE_MISCONCEPTION',
        misconception_indicator: 'confirmed',
        previous_level: 'L2',
        next_level: 'L4',
        escalation_reason: 'Confirmed Team 2 misconception (R-FRM-01, R-DOM-01) escalated support from L2 to L4.',
        hypothesis_note: 'May assume whitespace strings evaluate as empty without .trim(), and forgets preventDefault() on submit.',
        evidence_refs: ['A-201', 'A-202', 'A-204', 'A-205'],
        timestamp: '2026-12-21T16:40:30Z',
      },
      {
        id: 'HO-1002',
        student_id: 'S-031',
        concept_id: 'form_validation',
        rule_ids: ['R-FRM-01'],
        diagnosis_state: 'DEVELOPING',
        misconception_indicator: 'possible',
        previous_level: 'L0',
        next_level: 'L1',
        escalation_reason: 'Assisted-only wins kept Vikram at DEVELOPING; scheduled mixed review after 9 days away.',
        hypothesis_note: 'Passes only with 2+ hints each attempt; needs an unassisted transfer check after returning.',
        evidence_refs: ['A-501', 'A-502', 'A-503', 'A-504'],
        timestamp: '2026-12-13T11:00:00Z',
      },
    ],
    outboundSyncEvents: [],
  };
}
