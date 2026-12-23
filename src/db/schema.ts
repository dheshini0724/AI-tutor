import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type {
  ConceptMasteryState,
  DiagnosisState,
  GapPattern,
  LensCodeTier,
  OutboundTutorUpdate,
  PracticeAttempt,
  ScaffoldingLevel,
  TutorContextBlock,
  TutorMessage,
  TutorThresholds,
} from '../types/contracts.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('faculty'), // 'faculty' | 'student'
  linkedStudentId: text('linked_student_id').notNull().default('S-014'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learners = pgTable('learners', {
  studentId: text('student_id').primaryKey(),
  pseudonym: text('pseudonym').notNull(),
  displayName: text('display_name').notNull(),
  cohort: text('cohort').notNull().default('WMAD-2026-A'),
  proficiencyLevel: text('proficiency_level').notNull(), // beginner | developing | proficient
  preferredStyle: text('preferred_style').notNull(), // visual-analogies | step-by-step | concise-examples
  pace: text('pace').notNull(), // steady | needs-review | accelerated
  activeConceptId: text('active_concept_id').notNull().default('form_validation'),
  daysSinceActive: integer('days_since_active').notNull().default(0),
  regularUse: boolean('regular_use').notNull().default(true),
  personaSummary: text('persona_summary').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masteryStates = pgTable(
  'mastery_states',
  {
    id: serial('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => learners.studentId, { onDelete: 'cascade' }),
    conceptId: text('concept_id').notNull(),
    bktMastery: doublePrecision('bkt_mastery').notNull().default(0.2),
    independentMastery: doublePrecision('independent_mastery').notNull().default(0.2),
    expMastery: doublePrecision('exp_mastery').notNull().default(0.2),
    isCalibrated: boolean('is_calibrated').notNull().default(false),
    totalAttempts: integer('total_attempts').notNull().default(0),
    independentAttempts: integer('independent_attempts').notNull().default(0),
    independentCorrect: integer('independent_correct').notNull().default(0),
    assistedAttempts: integer('assisted_attempts').notNull().default(0),
    assistedCorrect: integer('assisted_correct').notNull().default(0),
    consecutiveFailures: integer('consecutive_failures').notNull().default(0),
    consecutiveIndependentWins: integer('consecutive_independent_wins').notNull().default(0),
    recentHintsUsed: integer('recent_hints_used').notNull().default(0),
    diagnosisState: text('diagnosis_state').$type<DiagnosisState>().notNull().default('NOT_ENOUGH_EVIDENCE'),
    scaffoldingLevel: text('scaffolding_level').$type<ScaffoldingLevel>().notNull().default('L0'),
    errorCounts: jsonb('error_counts').$type<Record<string, number>>().notNull().default({}),
    errorTasks: jsonb('error_tasks').$type<Record<string, string[]>>().notNull().default({}),
    history: jsonb('history').$type<ConceptMasteryState['history']>().notNull().default([]),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('mastery_student_concept_uidx').on(table.studentId, table.conceptId)]
);

export const gapReports = pgTable(
  'gap_reports',
  {
    id: serial('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => learners.studentId, { onDelete: 'cascade' }),
    conceptId: text('concept_id').notNull(),
    status: text('status').notNull().default('open'), // open | monitoring | resolved
    pattern: text('pattern').$type<GapPattern>().notNull().default('one-off'),
    diagnosisState: text('diagnosis_state').$type<DiagnosisState>().notNull().default('KNOWLEDGE_GAP'),
    misconceptionIndicator: text('misconception_indicator').notNull().default('none'), // none | possible | confirmed
    ruleIds: jsonb('rule_ids').$type<string[]>().notNull().default([]),
    evidence: jsonb('evidence').$type<string[]>().notNull().default([]),
    priority: integer('priority').notNull().default(2),
    trend: text('trend').notNull().default('flat'), // up | down | flat
    confidence: text('confidence').notNull().default('low'), // low | moderate
    sessionsOpen: integer('sessions_open').notNull().default(1),
    hypothesisNote: text('hypothesis_note').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('gap_student_concept_uidx').on(table.studentId, table.conceptId)]
);

export const attempts = pgTable('attempts', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => learners.studentId, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id').notNull(),
  conceptId: text('concept_id').notNull(),
  code: text('code').notNull(),
  passed: boolean('passed').notNull(),
  assisted: boolean('assisted').notNull(),
  hintsUsed: integer('hints_used').notNull().default(0),
  outcomeScore: doublePrecision('outcome_score').notNull(),
  matchedRules: jsonb('matched_rules').$type<string[]>().notNull().default([]),
  failedChecks: jsonb('failed_checks').$type<PracticeAttempt['failed_checks']>().notNull().default([]),
  graderName: text('grader_name').notNull(),
  feedbackSummary: text('feedback_summary').notNull(),
  bktBefore: doublePrecision('bkt_before').notNull(),
  bktAfter: doublePrecision('bkt_after').notNull(),
  diagnosisAfter: text('diagnosis_after').$type<DiagnosisState>().notNull(),
  scaffoldingAfter: text('scaffolding_after').$type<ScaffoldingLevel>().notNull(),
  createdAt: text('created_at').notNull(),
});

export const tutorMessages = pgTable('tutor_messages', {
  id: text('id').primaryKey(),
  sessionId: text('session_id').notNull(),
  studentId: text('student_id')
    .notNull()
    .references(() => learners.studentId, { onDelete: 'cascade' }),
  conceptId: text('concept_id').notNull(),
  role: text('role').notNull(), // student | tutor
  intent: text('intent').$type<TutorMessage['intent']>().notNull(),
  content: text('content').notNull(),
  scaffoldingLevel: text('scaffolding_level').$type<ScaffoldingLevel>().notNull(),
  lenscodeTier: text('lenscode_tier').$type<LensCodeTier>().notNull(),
  sourceMode: text('source_mode').notNull(), // gemini | template_fallback
  groundedPassageIds: jsonb('grounded_passage_ids').$type<string[]>().notNull().default([]),
  guardTriggered: boolean('guard_triggered').notNull().default(false),
  guardNote: text('guard_note'),
  understandingCheck: jsonb('understanding_check').$type<TutorMessage['understanding_check'] | null>(),
  rating: text('rating'), // helpful | unhelpful | null
  offTopicRedirect: boolean('off_topic_redirect').notNull().default(false),
  contextSnapshot: jsonb('context_snapshot').$type<TutorContextBlock | null>(),
  createdAt: text('created_at').notNull(),
});

export const facultyReviews = pgTable('faculty_reviews', {
  flagId: text('flag_id').primaryKey(),
  status: text('status').notNull(), // confirmed | dismissed
  note: text('note').notNull().default(''),
  reviewedByUid: text('reviewed_by_uid').notNull().default(''),
  reviewedAt: text('reviewed_at').notNull(),
});

export const appThresholds = pgTable('app_thresholds', {
  id: text('id').primaryKey(),
  config: jsonb('config').$type<TutorThresholds>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const handoffEvents = pgTable('handoff_events', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => learners.studentId, { onDelete: 'cascade' }),
  conceptId: text('concept_id').notNull(),
  ruleIds: jsonb('rule_ids').$type<string[]>().notNull().default([]),
  diagnosisState: text('diagnosis_state').$type<DiagnosisState>().notNull(),
  misconceptionIndicator: text('misconception_indicator').notNull(),
  previousLevel: text('previous_level').$type<ScaffoldingLevel>().notNull(),
  nextLevel: text('next_level').$type<ScaffoldingLevel>().notNull(),
  escalationReason: text('escalation_reason').notNull(),
  hypothesisNote: text('hypothesis_note').notNull(),
  evidenceRefs: jsonb('evidence_refs').$type<string[]>().notNull().default([]),
  createdAt: text('created_at').notNull(),
});

export const outboundSyncEvents = pgTable('outbound_sync_events', {
  id: text('id').primaryKey(),
  target: text('target').notNull(), // team1 | team2
  studentId: text('student_id').notNull(),
  conceptId: text('concept_id').notNull(),
  mode: text('mode').notNull(), // mock | live
  status: text('status').notNull(), // queued_mock | delivered | failed
  httpStatus: integer('http_status'),
  detail: text('detail').notNull(),
  payload: jsonb('payload').$type<OutboundTutorUpdate>().notNull(),
  createdAt: text('created_at').notNull(),
});
