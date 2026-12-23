import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTeam2Handoff,
  classifyDiagnosis,
  computeAttentionFlagsForLearner,
  computeOutcomeScore,
  isOffTopicQuery,
  selectScaffoldingLevel,
  updateBKT,
  updateExponentialMastery,
  validateTutorResponse,
} from './learningEngine';
import { CONCEPTS, EXERCISES, MODULES } from './curriculum';
import { DIAGNOSTIC_RULES, evaluateExerciseCode, RULE_AREA_COUNTS } from './diagnostics';
import { validateTeam1ProfilePayload, validateTeam2DiagnosisPayload } from './contractsValidator';
import type { ConceptMasteryState, GapReportItem, LearnerProfile, TutorMessage } from '../types/contracts';

test('curriculum integrity: 12 modules, 18 concepts, 7+ coding exercises', () => {
  assert.equal(MODULES.length, 12);
  assert.equal(CONCEPTS.length, 18);
  assert.ok(EXERCISES.length >= 7);
});

test('diagnostic rules count matches Tandem exact distribution (47 total)', () => {
  assert.equal(DIAGNOSTIC_RULES.length, 47);
  for (const bucket of RULE_AREA_COUNTS) {
    const actual = DIAGNOSTIC_RULES.filter((r) => r.area === bucket.area).length;
    assert.equal(actual, bucket.count, `Mismatch in area ${bucket.area}`);
  }
});

test('BKT update matches Tandem worked example (start 0.20, correct -> 0.60 posterior, 0.66 mastery)', () => {
  const res = updateBKT(0.2, true);
  assert.equal(res.posterior, 0.6);
  assert.equal(res.nextMastery, 0.66);
});

test('BKT incorrect response lowers belief appropriately', () => {
  const res = updateBKT(0.66, false);
  assert.ok(res.posterior < 0.66);
  assert.ok(res.nextMastery < 0.66);
});

test('LensCode exponential mastery applies hint penalty correctly', () => {
  assert.equal(computeOutcomeScore(true, 0), 1.0);
  assert.equal(computeOutcomeScore(true, 1), 0.7);
  assert.equal(computeOutcomeScore(true, 2), 0.4);
  assert.equal(computeOutcomeScore(true, 3), 0.1);
  assert.equal(computeOutcomeScore(false, 0), 0);
  assert.equal(computeOutcomeScore(true, 0, true), 0);
  assert.equal(updateExponentialMastery(0.5, 1.0, 0.3), 0.65);
});

test('diagnosis states: assisted wins cannot earn STRONG label', () => {
  // High BKT mastery, 0 independent attempts -> DEVELOPING, never STRONG
  const assistedOnly = classifyDiagnosis({
    bktMastery: 0.92,
    totalAttempts: 4,
    independentAttempts: 0,
    independentCorrect: 0,
    errorCounts: {},
    errorTasks: {},
  });
  assert.equal(assistedOnly, 'DEVELOPING');

  // High mastery + 2+ independent attempts + >= 75% accuracy + no repeats -> STRONG
  const strong = classifyDiagnosis({
    bktMastery: 0.91,
    totalAttempts: 4,
    independentAttempts: 3,
    independentCorrect: 3,
    errorCounts: {},
    errorTasks: {},
  });
  assert.equal(strong, 'STRONG');

  // Same error across 2 tasks -> POSSIBLE_MISCONCEPTION
  const misconception = classifyDiagnosis({
    bktMastery: 0.35,
    totalAttempts: 3,
    independentAttempts: 1,
    independentCorrect: 0,
    errorCounts: { 'R-FRM-01': 2 },
    errorTasks: { 'R-FRM-01': ['ex-form-val', 'ex-form-phone-transfer'] },
  });
  assert.equal(misconception, 'POSSIBLE_MISCONCEPTION');

  // Fewer than 2 attempts -> NOT_ENOUGH_EVIDENCE
  const early = classifyDiagnosis({
    bktMastery: 0.66,
    totalAttempts: 1,
    independentAttempts: 1,
    independentCorrect: 1,
    errorCounts: {},
    errorTasks: {},
  });
  assert.equal(early, 'NOT_ENOUGH_EVIDENCE');
});

test('Tandem scaffolding selector L0–L5 transitions cleanly', () => {
  assert.equal(
    selectScaffoldingLevel({ bktMastery: 0.2, attemptCount: 1, consecutiveFailures: 0, hasSyntaxOrValidationError: false, hasMisconception: false, isFirstTry: true }),
    'L0'
  );
  assert.equal(
    selectScaffoldingLevel({ bktMastery: 0.45, attemptCount: 1, consecutiveFailures: 1, hasSyntaxOrValidationError: true, hasMisconception: false }),
    'L2'
  );
  assert.equal(
    selectScaffoldingLevel({ bktMastery: 0.35, attemptCount: 2, consecutiveFailures: 2, hasSyntaxOrValidationError: false, hasMisconception: true }),
    'L3'
  );
  assert.equal(
    selectScaffoldingLevel({ bktMastery: 0.35, attemptCount: 3, consecutiveFailures: 3, hasSyntaxOrValidationError: false, hasMisconception: true }),
    'L4'
  );
  assert.equal(
    selectScaffoldingLevel({ bktMastery: 0.28, attemptCount: 5, consecutiveFailures: 4, hasSyntaxOrValidationError: true, hasMisconception: false }),
    'L5'
  );
  assert.equal(
    selectScaffoldingLevel({ bktMastery: 0.78, attemptCount: 3, consecutiveFailures: 1, hasSyntaxOrValidationError: false, hasMisconception: false }),
    'L1'
  );
});

test('guardrail blocks complete code solutions below L5', () => {
  const fullSolution = `Here is the answer:\n\`\`\`js\nform.addEventListener('submit', (e) => {\n  e.preventDefault();\n  const email = input.value.trim();\n  if (!email) {\n    errorBox.textContent = 'Required';\n    return;\n  }\n  errorBox.textContent = 'OK';\n});\n\`\`\``;
  const blocked = validateTutorResponse(fullSolution, 'L2', 'Just give me the full code');
  assert.equal(blocked.guardTriggered, true);
  assert.ok(!blocked.safeText.includes('e.preventDefault()'));

  const allowed = validateTutorResponse(fullSolution, 'L5', 'Show worked solution');
  assert.equal(allowed.guardTriggered, false);
  assert.ok(allowed.safeText.includes('e.preventDefault()'));
});

test('off-topic detector redirects unrelated trivia without blocking course queries', () => {
  assert.equal(isOffTopicQuery('Who won the cricket world cup and best biryani recipe?'), true);
  assert.equal(isOffTopicQuery('Why does my signup form accept empty email spaces?'), false);
});

test('form validation evaluator catches starter bugs and passes clean solution', () => {
  const ex = EXERCISES.find((e) => e.id === 'ex-form-val')!;
  const starterRes = evaluateExerciseCode(ex, ex.starterCode);
  assert.equal(starterRes.passed, false);
  assert.ok(starterRes.matchedRules.includes('R-DOM-01'));
  assert.ok(starterRes.matchedRules.includes('R-FRM-01'));
  assert.ok(starterRes.matchedRules.includes('R-DOM-02'));

  const solutionRes = evaluateExerciseCode(ex, ex.solutionCode);
  assert.equal(solutionRes.passed, true);
  assert.equal(solutionRes.matchedRules.length, 0);
});

test('attention flags fire accurately for stuck, hint dependence, misconception, disengagement & negative feedback', () => {
  const profile: LearnerProfile = {
    student_id: 'S-999',
    pseudonym: 'L-999',
    display_name: 'Test Learner',
    cohort: 'CS-2026',
    proficiency_level: 'beginner',
    preferred_style: 'step-by-step',
    pace: 'needs-review',
    active_concept_id: 'form_validation',
    days_since_active: 9,
    regular_use: true,
    persona_summary: 'Test',
  };

  const ms: ConceptMasteryState = {
    concept_id: 'form_validation',
    bkt_mastery: 0.25,
    independent_mastery: 0.2,
    exp_mastery: 0.22,
    is_calibrated: false,
    total_attempts: 5,
    independent_attempts: 1,
    independent_correct: 0,
    assisted_attempts: 4,
    assisted_correct: 1,
    consecutive_failures: 4,
    consecutive_independent_wins: 0,
    recent_hints_used: 9,
    diagnosis_state: 'POSSIBLE_MISCONCEPTION',
    scaffolding_level: 'L5',
    error_counts: { 'R-FRM-01': 3 },
    error_tasks: { 'R-FRM-01': ['ex-form-val', 'ex-form-phone-transfer'] },
    history: [
      { attempt_id: 'a1', timestamp: '2026-12-01T10:00:00Z', bkt_after: 0.2, exp_after: 0.1, correct: false, assisted: true, hints_used: 2, label: 'A1' },
      { attempt_id: 'a2', timestamp: '2026-12-02T10:00:00Z', bkt_after: 0.22, exp_after: 0.15, correct: false, assisted: true, hints_used: 3, label: 'A2' },
      { attempt_id: 'a3', timestamp: '2026-12-03T10:00:00Z', bkt_after: 0.25, exp_after: 0.22, correct: false, assisted: true, hints_used: 2, label: 'A3' },
    ],
  };

  const gaps: GapReportItem[] = [
    {
      student_id: 'S-999',
      concept_id: 'form_validation',
      status: 'open',
      pattern: 'misconception',
      diagnosis_state: 'POSSIBLE_MISCONCEPTION',
      misconception_indicator: 'confirmed',
      rule_ids: ['R-FRM-01'],
      evidence: ['a1', 'a2'],
      priority: 1,
      trend: 'down',
      confidence: 'moderate',
      sessions_open: 3,
      hypothesis_note: 'Whitespace bypasses naive emptiness checks',
    },
  ];

  const messages: TutorMessage[] = [
    { id: 'm1', session_id: 's1', student_id: 'S-999', concept_id: 'form_validation', role: 'tutor', intent: 'explain', content: 'x', scaffolding_level: 'L3', lenscode_tier: 'S3', source_mode: 'gemini', grounded_passage_ids: [], guard_triggered: false, guard_note: null, rating: 'unhelpful', timestamp: '2026-12-01T10:00:00Z' },
    { id: 'm2', session_id: 's1', student_id: 'S-999', concept_id: 'form_validation', role: 'tutor', intent: 'explain', content: 'y', scaffolding_level: 'L3', lenscode_tier: 'S3', source_mode: 'gemini', grounded_passage_ids: [], guard_triggered: false, guard_note: null, rating: 'unhelpful', timestamp: '2026-12-02T10:00:00Z' },
  ];

  const flags = computeAttentionFlagsForLearner({
    profile,
    masteryMap: { form_validation: ms },
    gaps,
    messages,
    existingReviews: {},
  });

  const types = flags.map((f) => f.type);
  assert.ok(types.includes('STUCK_ON_CONCEPT'));
  assert.ok(types.includes('HEAVY_HINT_DEPENDENCE'));
  assert.ok(types.includes('REPEATED_MISCONCEPTION'));
  assert.ok(types.includes('DISENGAGEMENT'));
  assert.ok(types.includes('NEGATIVE_FEEDBACK'));
});

test('applyTeam2Handoff escalates scaffolding on newly reported gap and confirmed misconception', () => {
  const base: ConceptMasteryState = {
    concept_id: 'event_handling',
    bkt_mastery: 0.55,
    independent_mastery: 0.55,
    exp_mastery: 0.5,
    is_calibrated: false,
    total_attempts: 2,
    independent_attempts: 2,
    independent_correct: 1,
    assisted_attempts: 0,
    assisted_correct: 0,
    consecutive_failures: 1,
    consecutive_independent_wins: 0,
    recent_hints_used: 0,
    diagnosis_state: 'DEVELOPING',
    scaffolding_level: 'L1',
    error_counts: {},
    error_tasks: {},
    history: [],
  };

  // Possible gap moves L1 -> L2
  const gapRes = applyTeam2Handoff(base, {
    concept_id: 'event_handling',
    rule_ids: ['R-DOM-01'],
    diagnosis_state: 'KNOWLEDGE_GAP',
    misconception_indicator: 'possible',
    bkt_mastery: 0.42,
    hypothesis_note: 'Forgets preventDefault on form submit.',
  });
  assert.equal(gapRes.previousLevel, 'L1');
  assert.equal(gapRes.nextLevel, 'L2');
  assert.equal(gapRes.nextMastery.bkt_mastery, 0.42);

  // Confirmed misconception escalates straight to at least L3
  const miscRes = applyTeam2Handoff(base, {
    concept_id: 'event_handling',
    rule_ids: ['R-DOM-04'],
    diagnosis_state: 'POSSIBLE_MISCONCEPTION',
    misconception_indicator: 'confirmed',
    bkt_mastery: 0.34,
    hypothesis_note: 'Invokes callback immediately in addEventListener.',
  });
  assert.equal(miscRes.nextLevel, 'L3');
  assert.ok(miscRes.nextMastery.error_counts['R-DOM-04'] === 1);
});

test('validateTeam1ProfilePayload accepts valid Team 1 profile and rejects bad values', () => {
  const okRes = validateTeam1ProfilePayload({
    student_id: 'S-105',
    display_name: 'Meera K.',
    proficiency_level: 'beginner',
    preferred_style: 'visual-analogies',
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.value?.student_id, 'S-105');

  const badRes = validateTeam1ProfilePayload({
    student_id: '',
    display_name: 'X',
    proficiency_level: 'expert',
  });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.errors.length >= 2);
});

test('validateTeam2DiagnosisPayload accepts valid Team 2 payload and rejects invalid BKT/state', () => {
  const okRes = validateTeam2DiagnosisPayload({
    student_id: 'S-014',
    concept_id: 'form_validation',
    rule_ids: ['R-FRM-01'],
    diagnosis_state: 'POSSIBLE_MISCONCEPTION',
    misconception_indicator: 'confirmed',
    bkt_mastery: 0.29,
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.value?.misconception_indicator, 'confirmed');

  const badRes = validateTeam2DiagnosisPayload({
    student_id: 'S-014',
    concept_id: 'form_validation',
    diagnosis_state: 'UNKNOWN',
    bkt_mastery: 1.5,
  });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.errors.length >= 2);
});

