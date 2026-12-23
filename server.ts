import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  CONCEPTS,
  EVALUATION_SCENARIOS,
  EXERCISES,
  getConceptById,
  getExerciseById,
  MODULES,
} from './src/lib/curriculum.ts';
import { DIAGNOSTIC_RULES, evaluateExerciseCode, RULE_AREA_COUNTS } from './src/lib/diagnostics.ts';
import {
  applyTeam2Handoff,
  buildTutorContextBlock,
  classifyDiagnosis,
  computeAttentionFlagsForLearner,
  computeOutcomeScore,
  DEFAULT_THRESHOLDS,
  isOffTopicQuery,
  SCAFFOLDING_META,
  selectScaffoldingLevel,
  updateBKT,
  updateExponentialMastery,
  validateTutorResponse,
} from './src/lib/learningEngine.ts';
import type {
  ApiEnvelope,
  AttentionFlag,
  ConceptMasteryState,
  GapReportItem,
  LearnerProfile,
  OutboundTutorUpdate,
  PipelineHandoffEvent,
  PracticeAttempt,
  SpacedReviewItem,
  TutorMessage,
  TutorThresholds,
} from './src/types/contracts.ts';
import {
  buildOfflineTemplateReply,
  evaluateUnderstandingAnswer,
  generateGeminiTutorReply,
  hasConfiguredGeminiKey,
} from './server/geminiTutor.ts';
import {
  dispatchOutboundUpdate,
  getIntegrationStatus,
  pingPeerService,
} from './server/adapters.ts';
import {
  INTEGRATION_CONTRACT_SPEC,
  validateTeam1ProfilePayload,
  validateTeam2DiagnosisPayload,
} from './src/lib/contractsValidator.ts';
import { createRateLimiter } from './server/rateLimiter.ts';
import { TutorResponseCache } from './server/responseCache.ts';
import {
  requireAuth,
  requireAuthOrPipelineToken,
  requireFaculty,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  getMessageById,
  initLearnerMastery,
  insertAttempt,
  insertHandoffEvent,
  insertMessages,
  insertOutboundSyncEvents,
  loadAllState,
  resetDatabaseToSeed,
  saveMasteryState,
  saveThresholds,
  updateMessageRating,
  updateMessageUnderstandingCheck,
  upsertFacultyReview,
  upsertGap,
  upsertLearner,
} from './src/db/repository.ts';
import type { PersistedDatabase } from './server/seedData.ts';

const PORT = Number(process.env.PORT ?? 3000);
const MAX_CODE_LENGTH = 20_000;
const MAX_MESSAGE_LENGTH = 4_000;
const SQL_MUTATION_PATTERN = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|REPLACE|ATTACH|DETACH|PRAGMA)\b/i;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

const apiLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 90,
  label: 'LensCode API',
});
const tutorLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 25,
  label: 'AI Tutor',
});
const tutorCache = new TutorResponseCache();

app.use('/api/v1', apiLimiter);

function sendEnvelope<T>(
  res: Response,
  status: number,
  message: string,
  data: T | null,
  error: { code: string; detail: string } | null = null
): void {
  const payload: ApiEnvelope<T> = {
    success: status >= 200 && status < 300 && !error,
    message,
    data,
    error,
    timestamp: new Date().toISOString(),
  };
  res.status(status).json(payload);
}

function handleServerError(res: Response, context: string, error: unknown): void {
  console.error(`[server] ${context}:`, error);
  sendEnvelope(res, 500, 'An unexpected server error occurred.', null, {
    code: 'INTERNAL_ERROR',
    detail: 'Please retry in a moment.',
  });
}

function canAccessStudent(req: AuthRequest, studentId: string): boolean {
  if (!req.user) return false;
  if (req.user.role === 'faculty' || req.user.isServiceToken) return true;
  return req.user.linkedStudentId === studentId;
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function getAllAttentionFlags(state: PersistedDatabase): AttentionFlag[] {
  return state.learners.flatMap((profile) =>
    computeAttentionFlagsForLearner({
      profile,
      masteryMap: state.mastery[profile.student_id] ?? {},
      gaps: state.gaps[profile.student_id] ?? [],
      messages: state.messages,
      existingReviews: state.facultyReviews,
      thresholds: state.thresholds,
    })
  );
}

function buildOutboundUpdate(
  state: PersistedDatabase,
  studentId: string,
  conceptId: string
): OutboundTutorUpdate {
  const ms = state.mastery[studentId]?.[conceptId];
  const profile = state.learners.find((l) => l.student_id === studentId);
  const flags = profile
    ? computeAttentionFlagsForLearner({
        profile,
        masteryMap: state.mastery[studentId] ?? {},
        gaps: state.gaps[studentId] ?? [],
        messages: state.messages,
        existingReviews: state.facultyReviews,
        thresholds: state.thresholds,
      })
    : [];
  const lastAttempt = state.attempts
    .filter((a) => a.student_id === studentId && a.concept_id === conceptId)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];

  const level = ms?.scaffolding_level ?? 'L0';
  const lastResult: OutboundTutorUpdate['last_practice_result'] = !lastAttempt
    ? 'partial'
    : lastAttempt.passed
      ? lastAttempt.assisted
        ? 'assisted_correct'
        : 'correct'
      : 'incorrect';

  return {
    student_id: studentId,
    concept_id: conceptId,
    mastery: ms?.bkt_mastery ?? 0.2,
    independent_mastery: ms?.independent_mastery ?? 0.2,
    support_level: SCAFFOLDING_META[level].lensCodeTier,
    tandem_level: level,
    diagnosis_state: ms?.diagnosis_state ?? 'NOT_ENOUGH_EVIDENCE',
    hints_used_recent: ms?.recent_hints_used ?? 0,
    last_practice_result: lastResult,
    attention_flag: flags.some(
      (f) => f.concept_id === conceptId || f.type === 'HEAVY_HINT_DEPENDENCE'
    ),
    updated_at: new Date().toISOString(),
  };
}

async function recordAndDispatchOutbound(
  state: PersistedDatabase,
  studentId: string,
  conceptId: string
) {
  const payload = buildOutboundUpdate(state, studentId, conceptId);
  const events = await dispatchOutboundUpdate(payload);
  await insertOutboundSyncEvents(events);
  return { payload, events };
}

function emptyMasteryMap(): Record<string, ConceptMasteryState> {
  const map: Record<string, ConceptMasteryState> = {};
  for (const c of CONCEPTS) {
    map[c.id] = {
      concept_id: c.id,
      bkt_mastery: 0.2,
      independent_mastery: 0.2,
      exp_mastery: 0.2,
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
  return map;
}

// ---------- Public Health & Metadata (No DB probe on startup/health) ----------
app.get('/api/v1/health', (_req: Request, res: Response) => {
  const integration = getIntegrationStatus([]);
  sendEnvelope(res, 200, 'LensCode Tutor API is healthy', {
    api_version: '2.0.0',
    curriculum_modules: MODULES.length,
    curriculum_concepts: CONCEPTS.length,
    diagnostic_rules: DIAGNOSTIC_RULES.length,
    gemini_configured: hasConfiguredGeminiKey(),
    offline_template_available: true,
    integration_mode: integration.integration_mode,
  });
});

// ---------- Public Curriculum & Diagnostic Library ----------
app.get('/api/v1/courses', (_req: Request, res: Response) => {
  sendEnvelope(res, 200, 'Curriculum loaded', {
    modules: MODULES,
    concepts: CONCEPTS,
    exercises: EXERCISES,
    rules: DIAGNOSTIC_RULES,
    rule_area_counts: RULE_AREA_COUNTS,
    scenarios: EVALUATION_SCENARIOS,
  });
});

// ---------- Public Versioned Data Contract Spec ----------
app.get('/api/v1/contracts', (_req: Request, res: Response) => {
  sendEnvelope(res, 200, 'Versioned Team 1 / Team 2 / Team 3 contracts', {
    spec: INTEGRATION_CONTRACT_SPEC,
    status: getIntegrationStatus([]),
  });
});

// ---------- Authenticated Current User Profile ----------
app.get('/api/v1/me', requireAuth, (req: AuthRequest, res: Response) => {
  if (!req.user) {
    sendEnvelope(res, 401, 'Sign in required.', null, {
      code: 'UNAUTHORIZED',
      detail: 'No verified user session.',
    });
    return;
  }
  sendEnvelope(res, 200, 'Authenticated profile loaded', {
    uid: req.user.uid,
    email: req.user.email,
    display_name: req.user.displayName,
    role: req.user.role,
    linked_student_id: req.user.linkedStudentId,
  });
});

// ---------- Faculty-Only Integration Status & Connectivity ----------
app.get('/api/v1/integration/status', requireAuth, requireFaculty, async (_req: Request, res: Response) => {
  try {
    const state = await loadAllState();
    sendEnvelope(
      res,
      200,
      'Integration adapter status',
      getIntegrationStatus(state.outboundSyncEvents ?? [])
    );
  } catch (err) {
    handleServerError(res, 'GET /integration/status', err);
  }
});

app.post('/api/v1/integration/ping', requireAuth, requireFaculty, async (req: Request, res: Response) => {
  const team = (req.body as { team?: string })?.team;
  if (team !== 'team1' && team !== 'team2') {
    sendEnvelope(res, 400, 'Invalid target team', null, {
      code: 'VALIDATION_ERROR',
      detail: 'team must be "team1" or "team2".',
    });
    return;
  }
  try {
    const result = await pingPeerService(team);
    sendEnvelope(res, 200, 'Peer connectivity check finished', result);
  } catch (err) {
    handleServerError(res, 'POST /integration/ping', err);
  }
});

// ---------- Team 1 -> Team 3 Profile Ingest (Firebase Auth OR PIPELINE_API_TOKEN) ----------
app.post('/api/v1/pipeline/ingest-profile', requireAuthOrPipelineToken, async (req: AuthRequest, res: Response) => {
  if (req.user && req.user.role !== 'faculty' && !req.user.isServiceToken) {
    sendEnvelope(res, 403, 'Faculty or pipeline service access required.', null, {
      code: 'FORBIDDEN',
      detail: 'Only faculty reviewers or peer services can ingest learner profiles.',
    });
    return;
  }

  const check = validateTeam1ProfilePayload(req.body);
  if (!check.ok || !check.value) {
    sendEnvelope(res, 400, 'Invalid Team 1 profile payload', null, {
      code: 'VALIDATION_ERROR',
      detail: check.errors.join(' '),
    });
    return;
  }

  try {
    const state = await loadAllState();
    const input = check.value;
    const conceptId = getConceptById(input.active_concept_id ?? '')
      ? (input.active_concept_id as string)
      : 'form_validation';

    const existing = state.learners.find((l) => l.student_id === input.student_id);
    const profile: LearnerProfile = existing
      ? {
          ...existing,
          display_name: input.display_name,
          pseudonym: input.pseudonym ?? existing.pseudonym,
          cohort: input.cohort ?? existing.cohort,
          proficiency_level: input.proficiency_level,
          preferred_style: input.preferred_style ?? existing.preferred_style,
          pace: input.pace ?? existing.pace,
          active_concept_id: conceptId,
          persona_summary: input.persona_summary ?? existing.persona_summary,
        }
      : {
          student_id: input.student_id,
          pseudonym: input.pseudonym ?? `L-${input.student_id.replace(/[^a-zA-Z0-9]/g, '').slice(-4)}`,
          display_name: input.display_name,
          cohort: input.cohort ?? 'WMAD-2026-A',
          proficiency_level: input.proficiency_level,
          preferred_style: input.preferred_style ?? 'step-by-step',
          pace: input.pace ?? 'steady',
          active_concept_id: conceptId,
          days_since_active: 0,
          regular_use: true,
          persona_summary:
            input.persona_summary ?? 'Learner profile synced via Team 1 integration contract.',
        };

    await upsertLearner(profile);
    if (!existing) {
      await initLearnerMastery(profile.student_id, emptyMasteryMap());
    }

    sendEnvelope(res, 200, existing ? 'Team 1 profile updated' : 'Team 1 profile ingested', {
      profile,
      created: !existing,
    });
  } catch (err) {
    handleServerError(res, 'POST /pipeline/ingest-profile', err);
  }
});

// ---------- Team 2 -> Team 3 Diagnosis Handoff (Firebase Auth OR PIPELINE_API_TOKEN) ----------
app.post('/api/v1/pipeline/ingest-diagnosis', requireAuthOrPipelineToken, async (req: AuthRequest, res: Response) => {
  if (req.user && req.user.role !== 'faculty' && !req.user.isServiceToken) {
    sendEnvelope(res, 403, 'Faculty or pipeline service access required.', null, {
      code: 'FORBIDDEN',
      detail: 'Only faculty reviewers or peer services can push diagnoses.',
    });
    return;
  }

  const validated = validateTeam2DiagnosisPayload(req.body);
  if (!validated.ok || !validated.value) {
    sendEnvelope(res, 400, 'Invalid Team 2 diagnosis payload', null, {
      code: 'VALIDATION_ERROR',
      detail: validated.errors.join(' '),
    });
    return;
  }

  try {
    const state = await loadAllState();
    const {
      student_id,
      concept_id,
      rule_ids,
      diagnosis_state,
      misconception_indicator,
      bkt_mastery,
      evidence = [],
      hypothesis_note = '',
      priority = 1,
    } = validated.value;

    const profile = state.learners.find((l) => l.student_id === student_id);
    const concept = getConceptById(concept_id);
    if (!profile || !concept) {
      sendEnvelope(res, 404, 'Learner or concept not found', null, {
        code: 'NOT_FOUND',
        detail: 'Verify student_id and concept_id match Tandem contracts.',
      });
      return;
    }

    const currentMs = state.mastery[student_id]?.[concept_id] ?? emptyMasteryMap()[concept_id];
    const ruleNames = rule_ids
      .map((id) => DIAGNOSTIC_RULES.find((r) => r.id === id)?.misconceptionHypothesis)
      .filter(Boolean);
    const note =
      hypothesis_note.trim() ||
      ruleNames[0] ||
      `Team 2 flagged ${diagnosis_state.toLowerCase().replace(/_/g, ' ')} on ${concept.title}.`;

    const handoffRes = applyTeam2Handoff(currentMs, {
      concept_id,
      rule_ids,
      diagnosis_state,
      misconception_indicator,
      bkt_mastery,
      evidence,
      hypothesis_note: note,
      priority,
    });

    if (!state.mastery[student_id]) state.mastery[student_id] = {};
    state.mastery[student_id][concept_id] = handoffRes.nextMastery;
    profile.active_concept_id = concept_id;

    const eventId = `HO-${Date.now().toString().slice(-6)}`;
    const refs = evidence.length > 0 ? evidence : [`T2-${Date.now().toString().slice(-4)}`];

    const event: PipelineHandoffEvent = {
      id: eventId,
      student_id,
      concept_id,
      rule_ids,
      diagnosis_state,
      misconception_indicator,
      previous_level: handoffRes.previousLevel,
      next_level: handoffRes.nextLevel,
      escalation_reason: handoffRes.escalationReason,
      hypothesis_note: note,
      evidence_refs: refs,
      timestamp: new Date().toISOString(),
    };

    const existingGap = (state.gaps[student_id] ?? []).find((g) => g.concept_id === concept_id);
    const status: GapReportItem['status'] = diagnosis_state === 'STRONG' ? 'resolved' : 'open';
    const pattern: GapReportItem['pattern'] =
      misconception_indicator === 'confirmed'
        ? 'misconception'
        : diagnosis_state === 'RECURRING_ERROR'
          ? 'recurring'
          : diagnosis_state === 'STRONG'
            ? 'none'
            : 'one-off';

    const nextGap: GapReportItem = existingGap
      ? {
          ...existingGap,
          status,
          pattern,
          diagnosis_state,
          misconception_indicator,
          rule_ids: Array.from(new Set([...existingGap.rule_ids, ...rule_ids])),
          evidence: Array.from(new Set([...existingGap.evidence, ...refs])),
          hypothesis_note: note,
          priority,
          trend:
            typeof bkt_mastery === 'number' && bkt_mastery >= currentMs.bkt_mastery ? 'up' : 'down',
        }
      : {
          student_id,
          concept_id,
          status,
          pattern,
          diagnosis_state,
          misconception_indicator,
          rule_ids,
          evidence: refs,
          priority,
          trend: 'down',
          confidence:
            rule_ids.length >= 2 || misconception_indicator === 'confirmed' ? 'moderate' : 'low',
          sessions_open: 1,
          hypothesis_note: note,
        };

    await saveMasteryState(student_id, handoffRes.nextMastery);
    await upsertLearner(profile);
    await insertHandoffEvent(event);
    await upsertGap(student_id, nextGap);
    if (!state.gaps[student_id]) state.gaps[student_id] = [];
    const idx = state.gaps[student_id].findIndex((g) => g.concept_id === concept_id);
    if (idx >= 0) state.gaps[student_id][idx] = nextGap;
    else state.gaps[student_id].unshift(nextGap);

    const outbound = await recordAndDispatchOutbound(state, student_id, concept_id);

    sendEnvelope(res, 200, 'Team 2 diagnosis ingested and LensCode scaffolding updated', {
      event,
      mastery_state: handoffRes.nextMastery,
      outbound_update: outbound.payload,
      outbound_sync_events: outbound.events,
    });
  } catch (err) {
    handleServerError(res, 'POST /pipeline/ingest-diagnosis', err);
  }
});

// ---------- Learners (Authenticated; Students see only their own linked profile) ----------
app.get('/api/v1/learners', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const state = await loadAllState();
    const visible =
      req.user?.role === 'faculty'
        ? state.learners
        : state.learners.filter((l) => l.student_id === req.user?.linkedStudentId);

    const enriched = visible.map((learner) => {
      const activeMs = state.mastery[learner.student_id]?.[learner.active_concept_id];
      const flags = computeAttentionFlagsForLearner({
        profile: learner,
        masteryMap: state.mastery[learner.student_id] ?? {},
        gaps: state.gaps[learner.student_id] ?? [],
        messages: state.messages,
        existingReviews: state.facultyReviews,
        thresholds: state.thresholds,
      });
      return {
        ...learner,
        active_bkt: activeMs?.bkt_mastery ?? 0.2,
        active_level: activeMs?.scaffolding_level ?? 'L0',
        active_diagnosis: activeMs?.diagnosis_state ?? 'NOT_ENOUGH_EVIDENCE',
        flag_count: flags.length,
      };
    });
    sendEnvelope(res, 200, 'Learner profiles loaded', { learners: enriched });
  } catch (err) {
    handleServerError(res, 'GET /learners', err);
  }
});

app.get('/api/v1/learners/:studentId/report', requireAuth, async (req: AuthRequest, res: Response) => {
  const { studentId } = req.params;
  if (!canAccessStudent(req, studentId)) {
    sendEnvelope(res, 403, 'Access denied for this learner profile.', null, {
      code: 'FORBIDDEN',
      detail: 'Students can only view their own learning report.',
    });
    return;
  }

  try {
    const state = await loadAllState();
    const profile = state.learners.find((l) => l.student_id === studentId);
    if (!profile) {
      sendEnvelope(res, 404, 'Learner not found', null, {
        code: 'LEARNER_NOT_FOUND',
        detail: `No learner matches ID ${studentId}`,
      });
      return;
    }

    const masteryMap = state.mastery[studentId] ?? {};
    const gaps = state.gaps[studentId] ?? [];
    const messages = state.messages.filter((m) => m.student_id === studentId);
    const learnerAttempts = state.attempts
      .filter((a) => a.student_id === studentId)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    const flags = computeAttentionFlagsForLearner({
      profile,
      masteryMap,
      gaps,
      messages: state.messages,
      existingReviews: state.facultyReviews,
      thresholds: state.thresholds,
    });

    const spacedReviews: SpacedReviewItem[] = Object.values(masteryMap)
      .filter((m) => m.diagnosis_state === 'STRONG' || (m.scaffolding_level === 'L0' && m.total_attempts >= 2))
      .slice(0, 3)
      .map((m) => {
        const c = getConceptById(m.concept_id);
        return {
          id: `sr-${studentId}-${m.concept_id}`,
          concept_id: m.concept_id,
          concept_title: c?.title ?? m.concept_id,
          due_label: 'Retention check · 3 days after L0',
          prompt: c?.passages[0]
            ? `Explain back without hints: why does "${c.passages[0].title}" matter in production code?`
            : `Describe one edge case you must verify for ${c?.title ?? m.concept_id}.`,
          kind: 'explain_back',
        };
      });

    const handoffList = (state.handoffEvents ?? [])
      .filter((h) => h.student_id === studentId)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const activeConceptId = String(req.query.conceptId ?? profile.active_concept_id);
    const activeMs = masteryMap[activeConceptId] ?? masteryMap[profile.active_concept_id];
    const outboundUpdate = buildOutboundUpdate(state, studentId, activeConceptId);
    const contextPreview = buildTutorContextBlock({
      profile,
      conceptId: activeConceptId,
      masteryState: activeMs,
      openGaps: gaps,
      query: '',
      hasAttentionFlag: flags.length > 0,
      lastPracticeResult: outboundUpdate.last_practice_result,
    });

    sendEnvelope(res, 200, 'Learner report generated', {
      profile,
      mastery_map: masteryMap,
      gaps,
      attempts: learnerAttempts,
      messages,
      attention_flags: flags,
      handoff_events: handoffList,
      spaced_reviews: spacedReviews,
      thresholds: state.thresholds,
      context_preview: contextPreview,
      outbound_update: outboundUpdate,
    });
  } catch (err) {
    handleServerError(res, 'GET /learners/:studentId/report', err);
  }
});

// ---------- Practice Attempts & Diagnostics (Declarative + Safe Guards) ----------
app.post('/api/v1/attempts', requireAuth, async (req: AuthRequest, res: Response) => {
  const { student_id, exercise_id, code, hints_used = 0, solution_revealed = false } = req.body as {
    student_id?: string;
    exercise_id?: string;
    code?: string;
    hints_used?: number;
    solution_revealed?: boolean;
  };

  if (!student_id || !exercise_id || typeof code !== 'string') {
    sendEnvelope(res, 400, 'Invalid attempt payload', null, {
      code: 'VALIDATION_ERROR',
      detail: 'student_id, exercise_id, and code string are required.',
    });
    return;
  }

  if (code.length > MAX_CODE_LENGTH) {
    sendEnvelope(res, 400, 'Submission too large', null, {
      code: 'PAYLOAD_TOO_LARGE',
      detail: `Code submission must be ${MAX_CODE_LENGTH.toLocaleString()} characters or fewer.`,
    });
    return;
  }

  if (!canAccessStudent(req, student_id)) {
    sendEnvelope(res, 403, 'Access denied for this learner profile.', null, {
      code: 'FORBIDDEN',
      detail: 'Students can only submit attempts for their own account.',
    });
    return;
  }

  const exercise = getExerciseById(exercise_id);
  if (!exercise) {
    sendEnvelope(res, 404, 'Exercise not found', null, {
      code: 'NOT_FOUND',
      detail: 'Check exercise_id value.',
    });
    return;
  }

  if (exercise.language === 'SQL' && SQL_MUTATION_PATTERN.test(code)) {
    sendEnvelope(res, 400, 'Read-only SQL exercise', null, {
      code: 'READ_ONLY_SQL_VIOLATION',
      detail: 'Only read-only SELECT queries are permitted in SQL practice exercises.',
    });
    return;
  }

  try {
    const state = await loadAllState();
    const profile = state.learners.find((l) => l.student_id === student_id);
    if (!profile) {
      sendEnvelope(res, 404, 'Learner not found', null, {
        code: 'NOT_FOUND',
        detail: 'Check student_id value.',
      });
      return;
    }

    const evalRes = evaluateExerciseCode(exercise, code);
    const numericHints = Math.max(0, Math.min(5, Math.floor(Number(hints_used) || 0)));
    const assisted = numericHints > 0 || Boolean(solution_revealed);

    if (!state.mastery[student_id]) state.mastery[student_id] = {};
    const ms = state.mastery[student_id][exercise.conceptId] ?? emptyMasteryMap()[exercise.conceptId];
    const bktBefore = ms.bkt_mastery;
    const bktRes = updateBKT(bktBefore, evalRes.passed && !solution_revealed, {
      pLearn: state.thresholds.bkt_p_learn,
    });
    ms.bkt_mastery = bktRes.nextMastery;

    if (!assisted) {
      const indBkt = updateBKT(ms.independent_mastery, evalRes.passed, {
        pLearn: state.thresholds.bkt_p_learn,
      });
      ms.independent_mastery = indBkt.nextMastery;
      ms.independent_attempts += 1;
      if (evalRes.passed) {
        ms.independent_correct += 1;
        ms.consecutive_independent_wins += 1;
      } else {
        ms.consecutive_independent_wins = 0;
      }
    } else {
      ms.assisted_attempts += 1;
      if (evalRes.passed && !solution_revealed) {
        ms.assisted_correct += 1;
      }
      ms.consecutive_independent_wins = 0;
    }

    const outcomeScore = computeOutcomeScore(evalRes.passed, numericHints, Boolean(solution_revealed));
    ms.exp_mastery = updateExponentialMastery(ms.exp_mastery, outcomeScore, state.thresholds.alpha);
    ms.total_attempts += 1;
    ms.recent_hints_used += numericHints;
    ms.consecutive_failures = evalRes.passed && !solution_revealed ? 0 : ms.consecutive_failures + 1;

    for (const ruleId of evalRes.matchedRules) {
      ms.error_counts[ruleId] = (ms.error_counts[ruleId] ?? 0) + 1;
      const prevTasks = new Set(ms.error_tasks[ruleId] ?? []);
      prevTasks.add(exercise.id);
      ms.error_tasks[ruleId] = Array.from(prevTasks);
    }

    ms.diagnosis_state = classifyDiagnosis({
      bktMastery: ms.bkt_mastery,
      totalAttempts: ms.total_attempts,
      independentAttempts: ms.independent_attempts,
      independentCorrect: ms.independent_correct,
      errorCounts: ms.error_counts,
      errorTasks: ms.error_tasks,
    });

    const hasMisconception = ms.diagnosis_state === 'POSSIBLE_MISCONCEPTION';
    const hasSyntaxOrValidationError = evalRes.matchedRules.length > 0;
    ms.scaffolding_level = selectScaffoldingLevel({
      bktMastery: ms.bkt_mastery,
      attemptCount: ms.total_attempts,
      consecutiveFailures: ms.consecutive_failures,
      hasSyntaxOrValidationError,
      hasMisconception,
    });

    const attemptId = `A-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    ms.history.push({
      attempt_id: attemptId,
      timestamp: now,
      bkt_after: ms.bkt_mastery,
      exp_after: ms.exp_mastery,
      correct: evalRes.passed && !solution_revealed,
      assisted,
      hints_used: numericHints,
      label: `${exercise.title.slice(0, 14)} #${ms.total_attempts}`,
    });

    const attempt: PracticeAttempt = {
      id: attemptId,
      student_id,
      exercise_id,
      concept_id: exercise.conceptId,
      code,
      passed: evalRes.passed && !solution_revealed,
      assisted,
      hints_used: numericHints,
      outcome_score: outcomeScore,
      matched_rules: evalRes.matchedRules,
      failed_checks: evalRes.failedChecks,
      grader_name: exercise.checkerLabel,
      feedback_summary: solution_revealed
        ? 'Worked solution (L5) viewed — marked assisted (outcome score 0.0).'
        : evalRes.feedbackSummary,
      bkt_before: bktBefore,
      bkt_after: ms.bkt_mastery,
      diagnosis_after: ms.diagnosis_state,
      scaffolding_after: ms.scaffolding_level,
      timestamp: now,
    };

    state.mastery[student_id][exercise.conceptId] = ms;
    state.attempts.unshift(attempt);
    profile.days_since_active = 0;

    await saveMasteryState(student_id, ms);
    await insertAttempt(attempt);
    await upsertLearner(profile);

    const existingGap = (state.gaps[student_id] ?? []).find(
      (g) => g.concept_id === exercise.conceptId
    );
    let updatedGap: GapReportItem | null = null;
    if (ms.diagnosis_state === 'STRONG' && existingGap) {
      updatedGap = {
        ...existingGap,
        status: 'resolved',
        diagnosis_state: 'STRONG',
        trend: 'up',
        pattern: 'none',
      };
    } else if (
      evalRes.matchedRules.length > 0 ||
      ms.diagnosis_state === 'KNOWLEDGE_GAP' ||
      ms.diagnosis_state === 'POSSIBLE_MISCONCEPTION'
    ) {
      const newRuleSet = new Set([...(existingGap?.rule_ids ?? []), ...evalRes.matchedRules]);
      updatedGap = existingGap
        ? {
            ...existingGap,
            status: 'open',
            diagnosis_state: ms.diagnosis_state,
            rule_ids: Array.from(newRuleSet),
            evidence: Array.from(new Set([...existingGap.evidence, attemptId])),
            pattern: hasMisconception ? 'misconception' : 'recurring',
            misconception_indicator: hasMisconception ? 'confirmed' : 'possible',
            trend: bktRes.nextMastery >= bktBefore ? 'up' : 'down',
          }
        : {
            student_id,
            concept_id: exercise.conceptId,
            status: 'open',
            pattern: hasMisconception ? 'misconception' : 'one-off',
            diagnosis_state: ms.diagnosis_state,
            misconception_indicator: hasMisconception ? 'possible' : 'none',
            rule_ids: Array.from(newRuleSet),
            evidence: [attemptId],
            priority: hasMisconception ? 1 : 2,
            trend: 'down',
            confidence: ms.total_attempts >= 4 ? 'moderate' : 'low',
            sessions_open: 1,
            hypothesis_note:
              evalRes.failedChecks[0]?.feedback ?? 'Needs focused practice on this concept.',
          };
    }

    if (updatedGap) {
      await upsertGap(student_id, updatedGap);
      if (!state.gaps[student_id]) state.gaps[student_id] = [];
      const gIdx = state.gaps[student_id].findIndex((g) => g.concept_id === exercise.conceptId);
      if (gIdx >= 0) state.gaps[student_id][gIdx] = updatedGap;
      else state.gaps[student_id].push(updatedGap);
    }

    const outbound = await recordAndDispatchOutbound(state, student_id, exercise.conceptId);

    sendEnvelope(res, 200, 'Attempt graded and BKT updated', {
      attempt,
      evaluation: evalRes,
      mastery_state: ms,
      outbound_update: outbound.payload,
      outbound_sync_events: outbound.events,
    });
  } catch (err) {
    handleServerError(res, 'POST /attempts', err);
  }
});

// ---------- Conversational AI Tutor (Rate Limited + TTL Cached) ----------
app.post('/api/v1/tutoring/chat', requireAuth, tutorLimiter, async (req: AuthRequest, res: Response) => {
  const {
    student_id,
    concept_id,
    message,
    intent = 'question',
    mode = 'gemini',
  } = req.body as {
    student_id?: string;
    concept_id?: string;
    message?: string;
    intent?: TutorMessage['intent'];
    mode?: 'gemini' | 'template_fallback';
  };

  if (!student_id || typeof message !== 'string' || !message.trim()) {
    sendEnvelope(res, 400, 'Missing student_id or message', null, {
      code: 'VALIDATION_ERROR',
      detail: 'Provide both student_id and a non-empty tutoring message.',
    });
    return;
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    sendEnvelope(res, 400, 'Message too long', null, {
      code: 'PAYLOAD_TOO_LARGE',
      detail: `Keep tutor questions under ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.`,
    });
    return;
  }

  if (!canAccessStudent(req, student_id)) {
    sendEnvelope(res, 403, 'Access denied for this learner profile.', null, {
      code: 'FORBIDDEN',
      detail: 'Students can only chat under their own learner profile.',
    });
    return;
  }

  try {
    const state = await loadAllState();
    const profile = state.learners.find((l) => l.student_id === student_id);
    if (!profile) {
      sendEnvelope(res, 404, 'Learner not found', null, {
        code: 'LEARNER_NOT_FOUND',
        detail: `Unknown learner ${student_id}`,
      });
      return;
    }

    const activeConceptId =
      concept_id && getConceptById(concept_id) ? concept_id : profile.active_concept_id;
    const ms = state.mastery[student_id]?.[activeConceptId] ?? emptyMasteryMap()[activeConceptId];
    const gaps = state.gaps[student_id] ?? [];
    const flags = computeAttentionFlagsForLearner({
      profile,
      masteryMap: state.mastery[student_id] ?? {},
      gaps,
      messages: state.messages,
      existingReviews: state.facultyReviews,
      thresholds: state.thresholds,
    });

    const context = buildTutorContextBlock({
      profile,
      conceptId: activeConceptId,
      masteryState: ms,
      openGaps: gaps,
      query: message,
      hasAttentionFlag: flags.length > 0,
      lastPracticeResult: buildOutboundUpdate(state, student_id, activeConceptId).last_practice_result,
    });

    const level = context.scaffolding.tandem_level;
    const now = new Date().toISOString();
    const sessionId = `sess-${student_id}`;

    if (isOffTopicQuery(message)) {
      const studentMsg: TutorMessage = {
        id: `M-${Date.now()}-u`,
        session_id: sessionId,
        student_id,
        concept_id: activeConceptId,
        role: 'student',
        intent: 'off_topic',
        content: message.trim(),
        scaffolding_level: level,
        lenscode_tier: SCAFFOLDING_META[level].lensCodeTier,
        source_mode: mode,
        grounded_passage_ids: [],
        guard_triggered: false,
        guard_note: null,
        timestamp: now,
      };
      const tutorMsg: TutorMessage = {
        id: `M-${Date.now()}-t`,
        session_id: sessionId,
        student_id,
        concept_id: activeConceptId,
        role: 'tutor',
        intent: 'off_topic',
        content: `I can only help with Web & Mobile Development course topics right now. Let’s return to **${context.concept.title}**—what part of your code or concept question would you like to work through?`,
        scaffolding_level: level,
        lenscode_tier: SCAFFOLDING_META[level].lensCodeTier,
        source_mode: 'template_fallback',
        grounded_passage_ids: [],
        guard_triggered: true,
        guard_note: 'Off-topic query redirected back to course syllabus (Scenario T5).',
        off_topic_redirect: true,
        context_snapshot: context,
        timestamp: new Date(Date.now() + 20).toISOString(),
      };
      await insertMessages([studentMsg, tutorMsg]);
      sendEnvelope(res, 200, 'Off-topic query redirected', {
        student_message: studentMsg,
        tutor_message: tutorMsg,
        context,
      });
      return;
    }

    const cacheKey = tutorCache.buildKey({
      conceptId: activeConceptId,
      scaffoldingLevel: level,
      intent,
      mode,
      query: message,
    });
    const cached = tutorCache.get(cacheKey);

    const recentHistory = state.messages
      .filter((m) => m.student_id === student_id && m.concept_id === activeConceptId)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    const generated =
      cached ??
      (mode === 'template_fallback'
        ? buildOfflineTemplateReply({ context, userMessage: message, intent })
        : await generateGeminiTutorReply({ context, userMessage: message, intent, recentHistory }));

    const guardRes = validateTutorResponse(generated.reply, level, message);

    if (!cached && !guardRes.guardTriggered) {
      tutorCache.set(cacheKey, generated);
    }

    const studentMsg: TutorMessage = {
      id: `M-${Date.now()}-u`,
      session_id: sessionId,
      student_id,
      concept_id: activeConceptId,
      role: 'student',
      intent,
      content: message.trim(),
      scaffolding_level: level,
      lenscode_tier: SCAFFOLDING_META[level].lensCodeTier,
      source_mode: generated.source_mode,
      grounded_passage_ids: context.grounded_passages.map((p) => p.id),
      guard_triggered: false,
      guard_note: null,
      timestamp: now,
    };

    const tutorMsg: TutorMessage = {
      id: `M-${Date.now()}-t`,
      session_id: sessionId,
      student_id,
      concept_id: activeConceptId,
      role: 'tutor',
      intent,
      content: guardRes.safeText,
      scaffolding_level: level,
      lenscode_tier: SCAFFOLDING_META[level].lensCodeTier,
      source_mode: generated.source_mode,
      grounded_passage_ids: context.grounded_passages.map((p) => p.id),
      guard_triggered: guardRes.guardTriggered,
      guard_note: guardRes.guardNote,
      understanding_check: {
        prompt: generated.understanding_check_prompt,
        kind: generated.understanding_check_kind,
      },
      rating: null,
      context_snapshot: context,
      timestamp: new Date(Date.now() + 20).toISOString(),
    };

    if (intent === 'hint') {
      ms.recent_hints_used += 1;
      await saveMasteryState(student_id, ms);
    }
    profile.days_since_active = 0;
    await upsertLearner(profile);
    await insertMessages([studentMsg, tutorMsg]);

    sendEnvelope(res, 200, 'Tutor response generated', {
      student_message: studentMsg,
      tutor_message: tutorMsg,
      context,
    });
  } catch (err) {
    const e = err as Error & { statusCode?: number; status?: number };
    const status = e.statusCode ?? (e.status === 429 ? 429 : 502);
    console.error('Tutor generation error:', e.message);
    sendEnvelope(res, status, 'Live AI tutor request failed', null, {
      code: status === 503 ? 'LLM_UNCONFIGURED' : 'LLM_UPSTREAM_ERROR',
      detail: 'Unable to reach the tutor service right now. You can retry or switch to Offline Template mode.',
    });
  }
});

// ---------- Understanding Check Evaluation ----------
app.post('/api/v1/tutoring/check-understanding', requireAuth, tutorLimiter, async (req: AuthRequest, res: Response) => {
  const { message_id, answer, mode = 'gemini' } = req.body as {
    message_id?: string;
    answer?: string;
    mode?: 'gemini' | 'template_fallback';
  };
  if (!message_id || typeof answer !== 'string' || !answer.trim()) {
    sendEnvelope(res, 400, 'Missing message_id or answer', null, {
      code: 'VALIDATION_ERROR',
      detail: 'Provide message_id and a short explanation answer.',
    });
    return;
  }

  try {
    const msg = await getMessageById(message_id);
    if (!msg || !msg.understanding_check) {
      sendEnvelope(res, 404, 'Understanding check not found', null, {
        code: 'NOT_FOUND',
        detail: `Message ${message_id} has no pending understanding check.`,
      });
      return;
    }

    if (!canAccessStudent(req, msg.student_id)) {
      sendEnvelope(res, 403, 'Access denied.', null, {
        code: 'FORBIDDEN',
        detail: 'Cannot submit understanding checks for another learner.',
      });
      return;
    }

    const concept = getConceptById(msg.concept_id);
    let verdict: 'understood' | 'partly_understood' | 'not_understood' = 'partly_understood';
    let feedback = '';

    if (mode === 'template_fallback') {
      const len = answer.trim().split(/\s+/).length;
      const hasKeyIdea = /trim|space|preventdefault|reload|textcontent|regex|empty/i.test(answer);
      if (hasKeyIdea && len >= 4) {
        verdict = 'understood';
        feedback = 'Good explanation—you captured the core mechanism accurately.';
      } else if (len >= 3) {
        verdict = 'partly_understood';
        feedback = 'You are on the right track; connect it explicitly to what happens at runtime.';
      } else {
        verdict = 'not_understood';
        feedback = 'Add a little more detail about why the browser behaves that way, or try a hint.';
      }
    } else {
      const evalRes = await evaluateUnderstandingAnswer({
        question: msg.understanding_check.prompt,
        studentAnswer: answer.trim(),
        conceptTitle: concept?.title ?? msg.concept_id,
      });
      verdict = evalRes.verdict;
      feedback = evalRes.feedback;
    }

    const updatedCheck = {
      ...msg.understanding_check,
      student_answer: answer.trim(),
      verdict,
      feedback,
    };
    msg.understanding_check = updatedCheck;
    await updateMessageUnderstandingCheck(msg.id, updatedCheck);

    const state = await loadAllState();
    const ms = state.mastery[msg.student_id]?.[msg.concept_id];
    if (ms && verdict !== 'partly_understood') {
      const upd = updateBKT(ms.bkt_mastery, verdict === 'understood', { pLearn: 0.08 });
      ms.bkt_mastery = upd.nextMastery;
      await saveMasteryState(msg.student_id, ms);
    }

    sendEnvelope(res, 200, 'Understanding check graded', {
      message: msg,
      verdict,
      feedback,
      updated_bkt: ms?.bkt_mastery,
    });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    console.error('Understanding check error:', e.message);
    sendEnvelope(res, e.statusCode ?? 502, 'Could not evaluate understanding check', null, {
      code: 'CHECK_EVAL_FAILED',
      detail: 'Retry or evaluate using Offline Template mode.',
    });
  }
});

// ---------- Message Feedback Rating ----------
app.post('/api/v1/tutoring/messages/:messageId/rate', requireAuth, async (req: AuthRequest, res: Response) => {
  const { messageId } = req.params;
  const { rating } = req.body as { rating?: 'helpful' | 'unhelpful' };
  if (rating !== 'helpful' && rating !== 'unhelpful') {
    sendEnvelope(res, 400, 'Invalid rating', null, {
      code: 'VALIDATION_ERROR',
      detail: 'rating must be "helpful" or "unhelpful".',
    });
    return;
  }

  try {
    const msg = await getMessageById(messageId);
    if (!msg) {
      sendEnvelope(res, 404, 'Message not found', null, {
        code: 'NOT_FOUND',
        detail: `No tutor message with ID ${messageId}`,
      });
      return;
    }

    if (!canAccessStudent(req, msg.student_id)) {
      sendEnvelope(res, 403, 'Access denied.', null, {
        code: 'FORBIDDEN',
        detail: 'Cannot rate messages for another learner.',
      });
      return;
    }

    msg.rating = rating;
    await updateMessageRating(messageId, rating);
    sendEnvelope(res, 200, 'Feedback recorded', { message: msg });
  } catch (err) {
    handleServerError(res, 'POST /tutoring/messages/:id/rate', err);
  }
});

// ---------- Faculty-Only Dashboard & Configuration ----------
app.get('/api/v1/faculty/overview', requireAuth, requireFaculty, async (_req: Request, res: Response) => {
  try {
    const state = await loadAllState();
    const flags = getAllAttentionFlags(state);
    const cohort = state.learners.map((learner) => {
      const msMap = state.mastery[learner.student_id] ?? {};
      const activeMs = msMap[learner.active_concept_id];
      const studentFlags = flags.filter((f) => f.student_id === learner.student_id);
      const gaps = (state.gaps[learner.student_id] ?? []).filter((g) => g.status === 'open');
      const studentMessages = state.messages.filter(
        (m) => m.student_id === learner.student_id && m.role === 'tutor'
      );
      const helpfulCount = studentMessages.filter((m) => m.rating === 'helpful').length;
      const ratedCount = studentMessages.filter((m) => Boolean(m.rating)).length;

      return {
        ...learner,
        active_bkt: activeMs?.bkt_mastery ?? 0.2,
        independent_bkt: activeMs?.independent_mastery ?? 0.2,
        diagnosis_state: activeMs?.diagnosis_state ?? 'NOT_ENOUGH_EVIDENCE',
        scaffolding_level: activeMs?.scaffolding_level ?? 'L0',
        total_attempts: Object.values(msMap).reduce((sum, m) => sum + m.total_attempts, 0),
        hints_used: Object.values(msMap).reduce((sum, m) => sum + m.recent_hints_used, 0),
        open_gaps: gaps.length,
        flag_count: studentFlags.length,
        helpful_rate: ratedCount > 0 ? Math.round((helpfulCount / ratedCount) * 100) : null,
      };
    });

    const ruleCounts: Record<string, number> = {};
    for (const att of state.attempts) {
      for (const r of att.matched_rules) {
        ruleCounts[r] = (ruleCounts[r] ?? 0) + 1;
      }
    }
    const topRules = Object.entries(ruleCounts)
      .map(([ruleId, count]) => ({
        ruleId,
        count,
        title: DIAGNOSTIC_RULES.find((r) => r.id === ruleId)?.title ?? ruleId,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    sendEnvelope(res, 200, 'Faculty overview loaded', {
      cohort,
      attention_flags: flags,
      top_rules: topRules,
      thresholds: state.thresholds,
      recent_handoffs: (state.handoffEvents ?? []).slice(0, 8),
      total_logged_turns: state.messages.length,
      total_attempts: state.attempts.length,
    });
  } catch (err) {
    handleServerError(res, 'GET /faculty/overview', err);
  }
});

app.get('/api/v1/faculty/thresholds', requireAuth, requireFaculty, async (_req: Request, res: Response) => {
  try {
    const state = await loadAllState();
    sendEnvelope(res, 200, 'Active thresholds loaded', { thresholds: state.thresholds });
  } catch (err) {
    handleServerError(res, 'GET /faculty/thresholds', err);
  }
});

app.post('/api/v1/faculty/thresholds', requireAuth, requireFaculty, async (req: Request, res: Response) => {
  try {
    const state = await loadAllState();
    const incoming = req.body as Partial<TutorThresholds>;
    const clamp = (v: unknown, min: number, max: number, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

    const nextThresholds: TutorThresholds = {
      alpha: clamp(incoming.alpha, 0.05, 0.8, state.thresholds.alpha),
      bkt_p_learn: clamp(incoming.bkt_p_learn, 0.05, 0.5, state.thresholds.bkt_p_learn),
      stuck_mastery_ceiling: clamp(
        incoming.stuck_mastery_ceiling,
        0.1,
        0.75,
        state.thresholds.stuck_mastery_ceiling
      ),
      stuck_min_attempts: Math.round(
        clamp(incoming.stuck_min_attempts, 2, 15, state.thresholds.stuck_min_attempts)
      ),
      stuck_max_sessions_open: Math.round(
        clamp(incoming.stuck_max_sessions_open, 1, 10, state.thresholds.stuck_max_sessions_open)
      ),
      hint_dependence_ratio: clamp(
        incoming.hint_dependence_ratio,
        0.2,
        0.95,
        state.thresholds.hint_dependence_ratio
      ),
      disengagement_days: Math.round(
        clamp(incoming.disengagement_days, 2, 30, state.thresholds.disengagement_days)
      ),
      mastered_threshold: clamp(
        incoming.mastered_threshold,
        0.65,
        0.98,
        state.thresholds.mastered_threshold
      ),
    };

    await saveThresholds(nextThresholds);
    state.thresholds = nextThresholds;

    sendEnvelope(res, 200, 'Faculty thresholds updated', {
      thresholds: nextThresholds,
      attention_flags: getAllAttentionFlags(state),
    });
  } catch (err) {
    handleServerError(res, 'POST /faculty/thresholds', err);
  }
});

app.post('/api/v1/faculty/thresholds/reset', requireAuth, requireFaculty, async (_req: Request, res: Response) => {
  try {
    const next = { ...DEFAULT_THRESHOLDS };
    await saveThresholds(next);
    sendEnvelope(res, 200, 'Thresholds reset to LensCode defaults', { thresholds: next });
  } catch (err) {
    handleServerError(res, 'POST /faculty/thresholds/reset', err);
  }
});

app.post('/api/v1/faculty/reviews', requireAuth, requireFaculty, async (req: AuthRequest, res: Response) => {
  const { flag_id, status, note = '' } = req.body as {
    flag_id?: string;
    status?: 'confirmed' | 'dismissed';
    note?: string;
  };
  if (!flag_id || (status !== 'confirmed' && status !== 'dismissed')) {
    sendEnvelope(res, 400, 'Invalid review payload', null, {
      code: 'VALIDATION_ERROR',
      detail: 'flag_id and status ("confirmed" | "dismissed") are required.',
    });
    return;
  }

  try {
    const review = {
      flag_id,
      status,
      note: String(note).slice(0, 1000).trim(),
      reviewed_at: new Date().toISOString(),
    };
    await upsertFacultyReview(review, req.user?.uid ?? '');
    sendEnvelope(res, 200, 'Faculty review saved', { review });
  } catch (err) {
    handleServerError(res, 'POST /faculty/reviews', err);
  }
});

app.get('/api/v1/faculty/export.csv', requireAuth, requireFaculty, async (_req: Request, res: Response) => {
  try {
    const state = await loadAllState();
    const flags = getAllAttentionFlags(state);
    const header = [
      'pseudonym',
      'cohort',
      'active_concept',
      'bkt_mastery',
      'independent_mastery',
      'diagnosis_state',
      'scaffolding_level',
      'open_flags',
    ].join(',');

    const rows = state.learners.map((l) => {
      const ms = state.mastery[l.student_id]?.[l.active_concept_id];
      const openFlags = flags.filter((f) => f.student_id === l.student_id).length;
      return [
        escapeCsvCell(l.pseudonym),
        escapeCsvCell(l.cohort),
        escapeCsvCell(l.active_concept_id),
        escapeCsvCell((ms?.bkt_mastery ?? 0.2).toFixed(2)),
        escapeCsvCell((ms?.independent_mastery ?? 0.2).toFixed(2)),
        escapeCsvCell(ms?.diagnosis_state ?? 'NOT_ENOUGH_EVIDENCE'),
        escapeCsvCell(ms?.scaffolding_level ?? 'L0'),
        escapeCsvCell(openFlags),
      ].join(',');
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="lenscode-pseudonymous-cohort.csv"');
    res.send([header, ...rows].join('\n'));
  } catch (err) {
    handleServerError(res, 'GET /faculty/export.csv', err);
  }
});

app.post('/api/v1/tutoring/reset-demo', requireAuth, requireFaculty, async (_req: Request, res: Response) => {
  try {
    const seeded = await resetDatabaseToSeed();
    tutorCache.clear();
    sendEnvelope(res, 200, 'Demo cohort reset to initial seeded state', {
      learners: seeded.learners.length,
    });
  } catch (err) {
    handleServerError(res, 'POST /tutoring/reset-demo', err);
  }
});

// ---------- Vite Dev / Static Prod Server ----------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LensCode AI Tutor server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
