import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appThresholds,
  attempts,
  facultyReviews,
  gapReports,
  handoffEvents,
  learners,
  masteryStates,
  outboundSyncEvents,
  tutorMessages,
  users,
} from './schema.ts';
import { createSeedDatabase, type PersistedDatabase } from '../../server/seedData.ts';
import { DEFAULT_THRESHOLDS } from '../lib/learningEngine.ts';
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
} from '../types/contracts.ts';

const OWNER_EMAIL = 'dheshini0724@gmail.com';
const THRESHOLDS_ROW_ID = 'default';

let seedPromise: Promise<void> | null = null;
let seededChecked = false;

function wrapDbError(context: string, error: unknown): Error {
  console.error(`[repository] ${context}:`, error);
  return new Error(`Unable to complete database operation (${context}).`, { cause: error });
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName: string;
}) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          email: params.email || existing[0].email,
          displayName: params.displayName || existing[0].displayName,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid))
        .returning();
      return updated;
    }

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users);

    const isFaculty =
      params.email.toLowerCase() === OWNER_EMAIL || Number(count) === 0;

    const [created] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName,
        role: isFaculty ? 'faculty' : 'faculty', // Cohort reviewers & owner default to faculty; student role enforceable via DB update.
        linkedStudentId: 'S-014',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          displayName: params.displayName,
          updatedAt: new Date(),
        },
      })
      .returning();

    return created;
  } catch (error) {
    throw wrapDbError('getOrCreateUser', error);
  }
}

async function seedFromSnapshot(seed: PersistedDatabase): Promise<void> {
  await db.transaction(async (tx) => {
    for (const l of seed.learners) {
      await tx
        .insert(learners)
        .values({
          studentId: l.student_id,
          pseudonym: l.pseudonym,
          displayName: l.display_name,
          cohort: l.cohort,
          proficiencyLevel: l.proficiency_level,
          preferredStyle: l.preferred_style,
          pace: l.pace,
          activeConceptId: l.active_concept_id,
          daysSinceActive: l.days_since_active,
          regularUse: l.regular_use,
          personaSummary: l.persona_summary,
          updatedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    const masteryRows: Array<typeof masteryStates.$inferInsert> = [];
    for (const [studentId, conceptMap] of Object.entries(seed.mastery)) {
      for (const state of Object.values(conceptMap)) {
        masteryRows.push(toMasteryInsertRow(studentId, state));
      }
    }
    if (masteryRows.length > 0) {
      await tx.insert(masteryStates).values(masteryRows).onConflictDoNothing();
    }

    const gapRows: Array<typeof gapReports.$inferInsert> = [];
    for (const [studentId, list] of Object.entries(seed.gaps)) {
      for (const g of list) {
        gapRows.push(toGapInsertRow(studentId, g));
      }
    }
    if (gapRows.length > 0) {
      await tx.insert(gapReports).values(gapRows).onConflictDoNothing();
    }

    if (seed.attempts.length > 0) {
      await tx
        .insert(attempts)
        .values(seed.attempts.map(toAttemptInsertRow))
        .onConflictDoNothing();
    }

    if (seed.messages.length > 0) {
      await tx
        .insert(tutorMessages)
        .values(seed.messages.map(toMessageInsertRow))
        .onConflictDoNothing();
    }

    if (seed.handoffEvents.length > 0) {
      await tx
        .insert(handoffEvents)
        .values(seed.handoffEvents.map(toHandoffInsertRow))
        .onConflictDoNothing();
    }

    await tx
      .insert(appThresholds)
      .values({
        id: THRESHOLDS_ROW_ID,
        config: seed.thresholds,
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  });
}

function toMasteryInsertRow(
  studentId: string,
  s: ConceptMasteryState
): typeof masteryStates.$inferInsert {
  return {
    studentId,
    conceptId: s.concept_id,
    bktMastery: s.bkt_mastery,
    independentMastery: s.independent_mastery,
    expMastery: s.exp_mastery,
    isCalibrated: s.is_calibrated,
    totalAttempts: s.total_attempts,
    independentAttempts: s.independent_attempts,
    independentCorrect: s.independent_correct,
    assistedAttempts: s.assisted_attempts,
    assistedCorrect: s.assisted_correct,
    consecutiveFailures: s.consecutive_failures,
    consecutiveIndependentWins: s.consecutive_independent_wins,
    recentHintsUsed: s.recent_hints_used,
    diagnosisState: s.diagnosis_state,
    scaffoldingLevel: s.scaffolding_level,
    errorCounts: s.error_counts,
    errorTasks: s.error_tasks,
    history: s.history,
    updatedAt: new Date(),
  };
}

function toGapInsertRow(
  studentId: string,
  g: GapReportItem
): typeof gapReports.$inferInsert {
  return {
    studentId,
    conceptId: g.concept_id,
    status: g.status,
    pattern: g.pattern,
    diagnosisState: g.diagnosis_state,
    misconceptionIndicator: g.misconception_indicator,
    ruleIds: g.rule_ids,
    evidence: g.evidence,
    priority: g.priority,
    trend: g.trend,
    confidence: g.confidence,
    sessionsOpen: g.sessions_open,
    hypothesisNote: g.hypothesis_note,
    updatedAt: new Date(),
  };
}

function toAttemptInsertRow(a: PracticeAttempt): typeof attempts.$inferInsert {
  return {
    id: a.id,
    studentId: a.student_id,
    exerciseId: a.exercise_id,
    conceptId: a.concept_id,
    code: a.code,
    passed: a.passed,
    assisted: a.assisted,
    hintsUsed: a.hints_used,
    outcomeScore: a.outcome_score,
    matchedRules: a.matched_rules,
    failedChecks: a.failed_checks,
    graderName: a.grader_name,
    feedbackSummary: a.feedback_summary,
    bktBefore: a.bkt_before,
    bktAfter: a.bkt_after,
    diagnosisAfter: a.diagnosis_after,
    scaffoldingAfter: a.scaffolding_after,
    createdAt: a.timestamp,
  };
}

function toMessageInsertRow(m: TutorMessage): typeof tutorMessages.$inferInsert {
  return {
    id: m.id,
    sessionId: m.session_id,
    studentId: m.student_id,
    conceptId: m.concept_id,
    role: m.role,
    intent: m.intent,
    content: m.content,
    scaffoldingLevel: m.scaffolding_level,
    lenscodeTier: m.lenscode_tier,
    sourceMode: m.source_mode,
    groundedPassageIds: m.grounded_passage_ids,
    guardTriggered: m.guard_triggered,
    guardNote: m.guard_note ?? null,
    understandingCheck: m.understanding_check ?? null,
    rating: m.rating ?? null,
    offTopicRedirect: Boolean(m.off_topic_redirect),
    contextSnapshot: m.context_snapshot ?? null,
    createdAt: m.timestamp,
  };
}

function toHandoffInsertRow(h: PipelineHandoffEvent): typeof handoffEvents.$inferInsert {
  return {
    id: h.id,
    studentId: h.student_id,
    conceptId: h.concept_id,
    ruleIds: h.rule_ids,
    diagnosisState: h.diagnosis_state,
    misconceptionIndicator: h.misconception_indicator,
    previousLevel: h.previous_level,
    nextLevel: h.next_level,
    escalationReason: h.escalation_reason,
    hypothesisNote: h.hypothesis_note,
    evidenceRefs: h.evidence_refs,
    createdAt: h.timestamp,
  };
}

/** Lazy first-request idempotent seeding (never runs at server startup). */
export async function ensureDatabaseSeeded(): Promise<void> {
  if (seededChecked) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existing = await db
          .select({ studentId: learners.studentId })
          .from(learners)
          .limit(1);
        if (existing.length === 0) {
          await seedFromSnapshot(createSeedDatabase());
        }
        seededChecked = true;
      } catch (error) {
        seedPromise = null;
        throw wrapDbError('ensureDatabaseSeeded', error);
      }
    })();
  }
  await seedPromise;
}

export async function loadAllState(): Promise<PersistedDatabase> {
  await ensureDatabaseSeeded();
  try {
    const [
      learnerRows,
      masteryRows,
      gapRows,
      attemptRows,
      messageRows,
      reviewRows,
      thresholdRows,
      handoffRows,
      outboundRows,
    ] = await Promise.all([
      db.select().from(learners).orderBy(asc(learners.studentId)),
      db.select().from(masteryStates),
      db.select().from(gapReports),
      db.select().from(attempts).orderBy(desc(attempts.createdAt)),
      db.select().from(tutorMessages).orderBy(asc(tutorMessages.createdAt)),
      db.select().from(facultyReviews),
      db.select().from(appThresholds).where(eq(appThresholds.id, THRESHOLDS_ROW_ID)).limit(1),
      db.select().from(handoffEvents).orderBy(desc(handoffEvents.createdAt)),
      db.select().from(outboundSyncEvents).orderBy(desc(outboundSyncEvents.createdAt)).limit(40),
    ]);

    const mappedLearners: LearnerProfile[] = learnerRows.map((l) => ({
      student_id: l.studentId,
      pseudonym: l.pseudonym,
      display_name: l.displayName,
      cohort: l.cohort,
      proficiency_level: l.proficiencyLevel as LearnerProfile['proficiency_level'],
      preferred_style: l.preferredStyle as LearnerProfile['preferred_style'],
      pace: l.pace as LearnerProfile['pace'],
      active_concept_id: l.activeConceptId,
      days_since_active: l.daysSinceActive,
      regular_use: l.regularUse,
      persona_summary: l.personaSummary,
    }));

    const mastery: Record<string, Record<string, ConceptMasteryState>> = {};
    for (const l of mappedLearners) mastery[l.student_id] = {};
    for (const m of masteryRows) {
      if (!mastery[m.studentId]) mastery[m.studentId] = {};
      mastery[m.studentId][m.conceptId] = {
        concept_id: m.conceptId,
        bkt_mastery: m.bktMastery,
        independent_mastery: m.independentMastery,
        exp_mastery: m.expMastery,
        is_calibrated: m.isCalibrated,
        total_attempts: m.totalAttempts,
        independent_attempts: m.independentAttempts,
        independent_correct: m.independentCorrect,
        assisted_attempts: m.assistedAttempts,
        assisted_correct: m.assistedCorrect,
        consecutive_failures: m.consecutiveFailures,
        consecutive_independent_wins: m.consecutiveIndependentWins,
        recent_hints_used: m.recentHintsUsed,
        diagnosis_state: m.diagnosisState,
        scaffolding_level: m.scaffoldingLevel,
        error_counts: m.errorCounts ?? {},
        error_tasks: m.errorTasks ?? {},
        history: m.history ?? [],
      };
    }

    const gaps: Record<string, GapReportItem[]> = {};
    for (const l of mappedLearners) gaps[l.student_id] = [];
    for (const g of gapRows) {
      if (!gaps[g.studentId]) gaps[g.studentId] = [];
      gaps[g.studentId].push({
        student_id: g.studentId,
        concept_id: g.conceptId,
        status: g.status as GapReportItem['status'],
        pattern: g.pattern,
        diagnosis_state: g.diagnosisState,
        misconception_indicator: g.misconceptionIndicator as GapReportItem['misconception_indicator'],
        rule_ids: g.ruleIds ?? [],
        evidence: g.evidence ?? [],
        priority: (g.priority === 1 || g.priority === 2 || g.priority === 3 ? g.priority : 2),
        trend: g.trend as GapReportItem['trend'],
        confidence: g.confidence as GapReportItem['confidence'],
        sessions_open: g.sessionsOpen,
        hypothesis_note: g.hypothesisNote,
      });
    }

    const mappedAttempts: PracticeAttempt[] = attemptRows.map((a) => ({
      id: a.id,
      student_id: a.studentId,
      exercise_id: a.exerciseId,
      concept_id: a.conceptId,
      code: a.code,
      passed: a.passed,
      assisted: a.assisted,
      hints_used: a.hintsUsed,
      outcome_score: a.outcomeScore,
      matched_rules: a.matchedRules ?? [],
      failed_checks: a.failedChecks ?? [],
      grader_name: a.graderName,
      feedback_summary: a.feedbackSummary,
      bkt_before: a.bktBefore,
      bkt_after: a.bktAfter,
      diagnosis_after: a.diagnosisAfter,
      scaffolding_after: a.scaffoldingAfter,
      timestamp: a.createdAt,
    }));

    const mappedMessages: TutorMessage[] = messageRows.map((m) => ({
      id: m.id,
      session_id: m.sessionId,
      student_id: m.studentId,
      concept_id: m.conceptId,
      role: m.role as TutorMessage['role'],
      intent: m.intent,
      content: m.content,
      scaffolding_level: m.scaffoldingLevel,
      lenscode_tier: m.lenscodeTier,
      source_mode: m.sourceMode as TutorMessage['source_mode'],
      grounded_passage_ids: m.groundedPassageIds ?? [],
      guard_triggered: m.guardTriggered,
      guard_note: m.guardNote,
      understanding_check: m.understandingCheck ?? undefined,
      rating: (m.rating as TutorMessage['rating']) ?? null,
      off_topic_redirect: m.offTopicRedirect,
      context_snapshot: m.contextSnapshot ?? undefined,
      timestamp: m.createdAt,
    }));

    const mappedReviews: Record<string, FacultyReviewRecord> = {};
    for (const r of reviewRows) {
      mappedReviews[r.flagId] = {
        flag_id: r.flagId,
        status: r.status as FacultyReviewRecord['status'],
        note: r.note,
        reviewed_at: r.reviewedAt,
      };
    }

    const mappedHandoffs: PipelineHandoffEvent[] = handoffRows.map((h) => ({
      id: h.id,
      student_id: h.studentId,
      concept_id: h.conceptId,
      rule_ids: h.ruleIds ?? [],
      diagnosis_state: h.diagnosisState,
      misconception_indicator: h.misconceptionIndicator as PipelineHandoffEvent['misconception_indicator'],
      previous_level: h.previousLevel,
      next_level: h.nextLevel,
      escalation_reason: h.escalationReason,
      hypothesis_note: h.hypothesisNote,
      evidence_refs: h.evidenceRefs ?? [],
      timestamp: h.createdAt,
    }));

    const mappedOutbound: OutboundSyncEvent[] = outboundRows.map((o) => ({
      id: o.id,
      target: o.target as OutboundSyncEvent['target'],
      student_id: o.studentId,
      concept_id: o.conceptId,
      mode: o.mode as OutboundSyncEvent['mode'],
      status: o.status as OutboundSyncEvent['status'],
      http_status: o.httpStatus,
      detail: o.detail,
      payload: o.payload,
      timestamp: o.createdAt,
    }));

    return {
      learners: mappedLearners,
      mastery,
      gaps,
      attempts: mappedAttempts,
      messages: mappedMessages,
      facultyReviews: mappedReviews,
      thresholds: thresholdRows[0]?.config ?? { ...DEFAULT_THRESHOLDS },
      handoffEvents: mappedHandoffs,
      outboundSyncEvents: mappedOutbound,
    };
  } catch (error) {
    throw wrapDbError('loadAllState', error);
  }
}

export async function upsertLearner(profile: LearnerProfile): Promise<void> {
  try {
    await db
      .insert(learners)
      .values({
        studentId: profile.student_id,
        pseudonym: profile.pseudonym,
        displayName: profile.display_name,
        cohort: profile.cohort,
        proficiencyLevel: profile.proficiency_level,
        preferredStyle: profile.preferred_style,
        pace: profile.pace,
        activeConceptId: profile.active_concept_id,
        daysSinceActive: profile.days_since_active,
        regularUse: profile.regular_use,
        personaSummary: profile.persona_summary,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: learners.studentId,
        set: {
          pseudonym: profile.pseudonym,
          displayName: profile.display_name,
          cohort: profile.cohort,
          proficiencyLevel: profile.proficiency_level,
          preferredStyle: profile.preferred_style,
          pace: profile.pace,
          activeConceptId: profile.active_concept_id,
          daysSinceActive: profile.days_since_active,
          regularUse: profile.regular_use,
          personaSummary: profile.persona_summary,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    throw wrapDbError('upsertLearner', error);
  }
}

export async function initLearnerMastery(
  studentId: string,
  conceptMap: Record<string, ConceptMasteryState>
): Promise<void> {
  try {
    const rows = Object.values(conceptMap).map((s) => toMasteryInsertRow(studentId, s));
    if (rows.length > 0) {
      await db.insert(masteryStates).values(rows).onConflictDoNothing();
    }
  } catch (error) {
    throw wrapDbError('initLearnerMastery', error);
  }
}

export async function saveMasteryState(
  studentId: string,
  state: ConceptMasteryState
): Promise<void> {
  try {
    const row = toMasteryInsertRow(studentId, state);
    await db
      .insert(masteryStates)
      .values(row)
      .onConflictDoUpdate({
        target: [masteryStates.studentId, masteryStates.conceptId],
        set: {
          bktMastery: row.bktMastery,
          independentMastery: row.independentMastery,
          expMastery: row.expMastery,
          isCalibrated: row.isCalibrated,
          totalAttempts: row.totalAttempts,
          independentAttempts: row.independentAttempts,
          independentCorrect: row.independentCorrect,
          assistedAttempts: row.assistedAttempts,
          assistedCorrect: row.assistedCorrect,
          consecutiveFailures: row.consecutiveFailures,
          consecutiveIndependentWins: row.consecutiveIndependentWins,
          recentHintsUsed: row.recentHintsUsed,
          diagnosisState: row.diagnosisState,
          scaffoldingLevel: row.scaffoldingLevel,
          errorCounts: row.errorCounts,
          errorTasks: row.errorTasks,
          history: row.history,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    throw wrapDbError('saveMasteryState', error);
  }
}

export async function upsertGap(studentId: string, gap: GapReportItem): Promise<void> {
  try {
    const row = toGapInsertRow(studentId, gap);
    await db
      .insert(gapReports)
      .values(row)
      .onConflictDoUpdate({
        target: [gapReports.studentId, gapReports.conceptId],
        set: {
          status: row.status,
          pattern: row.pattern,
          diagnosisState: row.diagnosisState,
          misconceptionIndicator: row.misconceptionIndicator,
          ruleIds: row.ruleIds,
          evidence: row.evidence,
          priority: row.priority,
          trend: row.trend,
          confidence: row.confidence,
          sessionsOpen: row.sessionsOpen,
          hypothesisNote: row.hypothesisNote,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    throw wrapDbError('upsertGap', error);
  }
}

export async function insertAttempt(attempt: PracticeAttempt): Promise<void> {
  try {
    await db.insert(attempts).values(toAttemptInsertRow(attempt));
  } catch (error) {
    throw wrapDbError('insertAttempt', error);
  }
}

export async function insertMessages(list: TutorMessage[]): Promise<void> {
  try {
    if (list.length === 0) return;
    await db.insert(tutorMessages).values(list.map(toMessageInsertRow));
  } catch (error) {
    throw wrapDbError('insertMessages', error);
  }
}

export async function getMessageById(messageId: string): Promise<TutorMessage | null> {
  try {
    const rows = await db
      .select()
      .from(tutorMessages)
      .where(eq(tutorMessages.id, messageId))
      .limit(1);
    if (rows.length === 0) return null;
    const m = rows[0];
    return {
      id: m.id,
      session_id: m.sessionId,
      student_id: m.studentId,
      concept_id: m.conceptId,
      role: m.role as TutorMessage['role'],
      intent: m.intent,
      content: m.content,
      scaffolding_level: m.scaffoldingLevel,
      lenscode_tier: m.lenscodeTier,
      source_mode: m.sourceMode as TutorMessage['source_mode'],
      grounded_passage_ids: m.groundedPassageIds ?? [],
      guard_triggered: m.guardTriggered,
      guard_note: m.guardNote,
      understanding_check: m.understandingCheck ?? undefined,
      rating: (m.rating as TutorMessage['rating']) ?? null,
      off_topic_redirect: m.offTopicRedirect,
      context_snapshot: m.contextSnapshot ?? undefined,
      timestamp: m.createdAt,
    };
  } catch (error) {
    throw wrapDbError('getMessageById', error);
  }
}

export async function updateMessageRating(
  messageId: string,
  rating: 'helpful' | 'unhelpful'
): Promise<void> {
  try {
    await db
      .update(tutorMessages)
      .set({ rating })
      .where(eq(tutorMessages.id, messageId));
  } catch (error) {
    throw wrapDbError('updateMessageRating', error);
  }
}

export async function updateMessageUnderstandingCheck(
  messageId: string,
  understandingCheck: NonNullable<TutorMessage['understanding_check']>
): Promise<void> {
  try {
    await db
      .update(tutorMessages)
      .set({ understandingCheck })
      .where(eq(tutorMessages.id, messageId));
  } catch (error) {
    throw wrapDbError('updateMessageUnderstandingCheck', error);
  }
}

export async function upsertFacultyReview(
  review: FacultyReviewRecord,
  reviewedByUid: string
): Promise<void> {
  try {
    await db
      .insert(facultyReviews)
      .values({
        flagId: review.flag_id,
        status: review.status,
        note: review.note,
        reviewedByUid,
        reviewedAt: review.reviewed_at,
      })
      .onConflictDoUpdate({
        target: facultyReviews.flagId,
        set: {
          status: review.status,
          note: review.note,
          reviewedByUid,
          reviewedAt: review.reviewed_at,
        },
      });
  } catch (error) {
    throw wrapDbError('upsertFacultyReview', error);
  }
}

export async function saveThresholds(thresholds: TutorThresholds): Promise<void> {
  try {
    await db
      .insert(appThresholds)
      .values({
        id: THRESHOLDS_ROW_ID,
        config: thresholds,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: appThresholds.id,
        set: {
          config: thresholds,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    throw wrapDbError('saveThresholds', error);
  }
}

export async function insertHandoffEvent(event: PipelineHandoffEvent): Promise<void> {
  try {
    await db.insert(handoffEvents).values(toHandoffInsertRow(event));
  } catch (error) {
    throw wrapDbError('insertHandoffEvent', error);
  }
}

export async function insertOutboundSyncEvents(events: OutboundSyncEvent[]): Promise<void> {
  try {
    if (events.length === 0) return;
    await db
      .insert(outboundSyncEvents)
      .values(
        events.map((o) => ({
          id: o.id,
          target: o.target,
          studentId: o.student_id,
          conceptId: o.concept_id,
          mode: o.mode,
          status: o.status,
          httpStatus: o.http_status,
          detail: o.detail,
          payload: o.payload,
          createdAt: o.timestamp,
        }))
      )
      .onConflictDoNothing();
  } catch (error) {
    throw wrapDbError('insertOutboundSyncEvents', error);
  }
}

export async function resetDatabaseToSeed(): Promise<PersistedDatabase> {
  const seed = createSeedDatabase();
  try {
    await db.transaction(async (tx) => {
      await tx.delete(outboundSyncEvents);
      await tx.delete(handoffEvents);
      await tx.delete(facultyReviews);
      await tx.delete(tutorMessages);
      await tx.delete(attempts);
      await tx.delete(gapReports);
      await tx.delete(masteryStates);
      await tx.delete(learners);
      await tx.delete(appThresholds);
    });
    await seedFromSnapshot(seed);
    seededChecked = true;
    seedPromise = null;
    return seed;
  } catch (error) {
    throw wrapDbError('resetDatabaseToSeed', error);
  }
}
