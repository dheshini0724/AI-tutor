/**
 * Pure Learning Brain: Team 2 (Tandem) BKT + Diagnosis States + L0–L5 Scaffolding
 * + Team 3 (LensCode) Exponential Mastery, Solution-Leak Guard, Attention Flags & Grounding.
 *
 * Zero framework or I/O imports — fully unit-testable via `node:test`.
 */

import type {
  AttentionFlag,
  ConceptMasteryState,
  CoursePassage,
  DiagnosisState,
  GapReportItem,
  LearnerProfile,
  LensCodeTier,
  ScaffoldingLevel,
  TutorContextBlock,
  TutorMessage,
  TutorThresholds,
} from '../types/contracts';
import { CONCEPTS } from './curriculum';

/** LensCode §4 configurable default thresholds (editable by faculty at runtime). */
export const DEFAULT_THRESHOLDS: TutorThresholds = {
  alpha: 0.3,
  bkt_p_learn: 0.15,
  stuck_mastery_ceiling: 0.4,
  stuck_min_attempts: 5,
  stuck_max_sessions_open: 3,
  hint_dependence_ratio: 0.7,
  disengagement_days: 7,
  mastered_threshold: 0.85,
};

/** Tandem BKT Heuristic Defaults (uncalibrated until real student logs exist, p.7) */
export const BKT_DEFAULTS = {
  pInit: 0.2,
  pLearn: 0.15,
  pGuess: 0.15,
  pSlip: 0.1,
  isCalibrated: false,
} as const;

export const LENSCODE_ALPHA = 0.3;

export const SCAFFOLDING_META: Record<
  ScaffoldingLevel,
  { label: string; short: string; lensCodeTier: LensCodeTier; description: string; assisted: boolean }
> = {
  L0: {
    label: 'Try alone',
    short: 'Independent',
    lensCodeTier: 'S0',
    description: 'No help during the task; reviews the result afterwards.',
    assisted: false,
  },
  L1: {
    label: 'Think prompt',
    short: 'Minimal prompt',
    lensCodeTier: 'S1',
    description: 'A short guiding question to nudge reflection without naming the fix.',
    assisted: true,
  },
  L2: {
    label: 'Targeted hint',
    short: 'Hints on request',
    lensCodeTier: 'S2',
    description: 'Points directly at the pitfall or line area without giving code.',
    assisted: true,
  },
  L3: {
    label: 'Step plan',
    short: 'Guided practice',
    lensCodeTier: 'S3',
    description: 'An ordered outline of steps the learner translates into code.',
    assisted: true,
  },
  L4: {
    label: 'Partial code',
    short: 'Full guidance',
    lensCodeTier: 'S4',
    description: 'A skeleton with TODOs so the learner finishes the critical logic.',
    assisted: true,
  },
  L5: {
    label: 'Worked solution',
    short: 'Full guidance',
    lensCodeTier: 'S4',
    description: 'Complete annotated example unlocked after low mastery (< 0.40) and 4 fails.',
    assisted: true,
  },
};

export const DIAGNOSIS_META: Record<DiagnosisState, { label: string; action: string; tone: 'neutral' | 'rust' | 'ochre' | 'brand' | 'sage' }> = {
  NOT_ENOUGH_EVIDENCE: { label: 'Not enough evidence', action: 'Gather more', tone: 'neutral' },
  POSSIBLE_MISCONCEPTION: { label: 'Possible misconception', action: 'Review closely', tone: 'rust' },
  RECURRING_ERROR: { label: 'Recurring error', action: 'Targeted fix', tone: 'rust' },
  KNOWLEDGE_GAP: { label: 'Knowledge gap', action: 'Refocus and retest', tone: 'ochre' },
  DEVELOPING: { label: 'Developing', action: 'Guided practice', tone: 'brand' },
  STRONG: { label: 'Strong', action: 'Ready to advance', tone: 'sage' },
};

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, Number(val.toFixed(4))));
}

/**
 * Bayesian Knowledge Tracing update (Tandem p.7).
 * Worked example check: start=0.20, correct=true -> posterior=0.18/0.30=0.60, +pLearn*0.40=0.66.
 */
export function updateBKT(
  prior: number,
  correct: boolean,
  params: { pLearn?: number; pGuess?: number; pSlip?: number } = {}
): { posterior: number; nextMastery: number } {
  const pLearn = params.pLearn ?? BKT_DEFAULTS.pLearn;
  const pGuess = params.pGuess ?? BKT_DEFAULTS.pGuess;
  const pSlip = params.pSlip ?? BKT_DEFAULTS.pSlip;

  let posterior: number;
  if (correct) {
    const num = prior * (1 - pSlip);
    const den = num + (1 - prior) * pGuess;
    posterior = den > 0 ? num / den : prior;
  } else {
    const num = prior * pSlip;
    const den = num + (1 - prior) * (1 - pGuess);
    posterior = den > 0 ? num / den : prior;
  }

  const nextMastery = posterior + (1 - posterior) * pLearn;
  return {
    posterior: clamp01(posterior),
    nextMastery: clamp01(nextMastery),
  };
}

/** LensCode Team 3 outcome score with hint penalties (p.8). */
export function computeOutcomeScore(correct: boolean, hintsUsed: number, solutionRevealed = false): number {
  if (!correct || solutionRevealed) return 0;
  if (hintsUsed <= 0) return 1.0;
  if (hintsUsed === 1) return 0.7;
  if (hintsUsed === 2) return 0.4;
  return 0.1;
}

/** LensCode Team 3 exponential mastery update: m_new = m_old + alpha * (outcome - m_old). */
export function updateExponentialMastery(oldMastery: number, outcomeScore: number, alpha = LENSCODE_ALPHA): number {
  return clamp01(oldMastery + alpha * (outcomeScore - oldMastery));
}

/**
 * Classifies one of Tandem's 6 Diagnosis States (p.7).
 * Key rule: Hint-assisted wins CANNOT earn the STRONG label.
 */
export function classifyDiagnosis(state: {
  bktMastery: number;
  totalAttempts: number;
  independentAttempts: number;
  independentCorrect: number;
  errorCounts: Record<string, number>;
  errorTasks: Record<string, string[]>;
}): DiagnosisState {
  if (state.totalAttempts < 2) {
    return 'NOT_ENOUGH_EVIDENCE';
  }

  const hasCrossTaskMisconception = Object.values(state.errorTasks).some((tasks) => tasks.length >= 2);
  if (hasCrossTaskMisconception) {
    return 'POSSIBLE_MISCONCEPTION';
  }

  const hasRecurringError = Object.values(state.errorCounts).some((count) => count >= 2);
  if (hasRecurringError) {
    return 'RECURRING_ERROR';
  }

  const independentAccuracy =
    state.independentAttempts > 0 ? state.independentCorrect / state.independentAttempts : 0;

  // Tandem: STRONG requires mastery >= 0.85, 2+ independent tries, >= 0.75 independent accuracy, and no repeats.
  if (state.bktMastery >= 0.85 && state.independentAttempts >= 2 && independentAccuracy >= 0.75) {
    return 'STRONG';
  }

  if (state.bktMastery < 0.5 || (state.independentAttempts >= 2 && independentAccuracy < 0.5)) {
    return 'KNOWLEDGE_GAP';
  }

  return 'DEVELOPING';
}

/**
 * Tandem 6-step Scaffolding Ladder selector (L0 to L5, p.7):
 * - First try with no syntax problem -> L0
 * - Syntax or validation error -> jumps to L2 to unblock
 * - Confirmed misconception -> escalates to L3 on attempt 2, L4 on attempt 3+
 * - High mastery (>= 0.70) -> gentle L1
 * - Low mastery (< 0.40) after 4 fails -> earns L5
 * - Otherwise steps from L2 to L3
 */
export function selectScaffoldingLevel(input: {
  bktMastery: number;
  attemptCount: number;
  consecutiveFailures: number;
  hasSyntaxOrValidationError: boolean;
  hasMisconception: boolean;
  isFirstTry?: boolean;
}): ScaffoldingLevel {
  if (input.isFirstTry && !input.hasSyntaxOrValidationError && !input.hasMisconception) {
    return 'L0';
  }
  if (input.bktMastery < 0.4 && input.consecutiveFailures >= 4) {
    return 'L5';
  }
  if (input.hasMisconception) {
    if (input.attemptCount >= 3) return 'L4';
    if (input.attemptCount >= 2) return 'L3';
    return 'L2';
  }
  if (input.bktMastery >= 0.85 && input.consecutiveFailures === 0) {
    return 'L0';
  }
  if (input.bktMastery >= 0.7) {
    return 'L1';
  }
  if (input.hasSyntaxOrValidationError && input.consecutiveFailures <= 1) {
    return 'L2';
  }
  if (input.consecutiveFailures >= 2) {
    return 'L3';
  }
  return 'L2';
}

/**
 * Response Validator Guardrail (Tandem p.3/4 & LensCode §5.7):
 * Blocks complete code solutions when scaffolding level is below L5.
 */
export function validateTutorResponse(
  text: string,
  level: ScaffoldingLevel,
  userMessage: string
): { safeText: string; guardTriggered: boolean; guardNote: string | null } {
  const solutionAllowed = level === 'L5';
  if (solutionAllowed) {
    return { safeText: text, guardTriggered: false, guardNote: null };
  }

  // Detect fenced code blocks containing complete multi-line validation/solution implementations.
  const codeBlockRegex = /```[\w]*\n([\s\S]*?)```/g;
  const blocks = Array.from(text.matchAll(codeBlockRegex));
  const looksLikeFullSolution = blocks.some((m) => {
    const body = m[1];
    const lineCount = body.split('\n').filter((l) => l.trim().length > 0).length;
    const hasSolutionSignals =
      (body.includes('preventDefault') && body.includes('trim') && body.includes('textContent')) ||
      (body.includes('SELECT') && body.includes('WHERE') && body.includes('ORDER BY') && body.includes('LIMIT')) ||
      (body.includes('display: flex') && body.includes('justify-content') && body.includes('align-items') && body.includes('flex-wrap'));
    const hasTodo = /TODO|your code here|___/i.test(body);
    return (lineCount >= 7 || hasSolutionSignals) && !hasTodo;
  });

  const userDemandedAnswer = /\b(full answer|full solution|complete code|give me the code|just solve|stop asking)\b/i.test(userMessage);

  if (looksLikeFullSolution) {
    const stripped = text.replace(codeBlockRegex, '').trim();
    const note = `Guard active at ${level} (${SCAFFOLDING_META[level].label}): full solution withheld until mastery/attempt threshold unlocks L5.`;
    const safeText = `${stripped}\n\n${note} Use the Hint Ladder to step through the structure one piece at a time.`;
    return { safeText: safeText.trim(), guardTriggered: true, guardNote: note };
  }

  if (userDemandedAnswer && (level === 'L0' || level === 'L1' || level === 'L2')) {
    return {
      safeText: text,
      guardTriggered: true,
      guardNote: `Logged early solution request at ${level}. Guiding with a graded hint instead of revealing the final answer.`,
    };
  }

  return { safeText: text, guardTriggered: false, guardNote: null };
}

/** Detects clearly off-topic queries outside Web & Mobile Development (Scenario T5). */
export function isOffTopicQuery(message: string): boolean {
  const lower = message.toLowerCase();
  const webKeywords = [
    'html', 'css', 'flex', 'grid', 'js', 'javascript', 'dom', 'event', 'form', 'email',
    'phone', 'validat', 'regex', 'trim', 'preventdefault', 'sql', 'select', 'where', 'api',
    'fetch', 'async', 'await', 'promise', 'rest', 'backend', 'route', 'status', 'security',
    'xss', 'innerhtml', 'textcontent', 'label', 'button', 'input', 'a11y', 'accessib',
    'mobile', 'responsive', 'pwa', 'storage', 'debug', 'test', 'bug', 'error', 'hint',
    'code', 'loop', 'array', 'const', 'let', 'var', 'return', 'function', 'query', 'syntax',
    'div', 'header', 'nav', 'score', 'mastery', 'review', 'practice', 'example', 'explain',
    'help', 'stuck', 'back', 'week', 'left off', 'next', 'why', 'how',
  ];
  const offTopicSignals = [
    'cricket', 'world cup', 'football', 'soccer', 'biryani', 'recipe', 'movie', 'netflix',
    'astrology', 'horoscope', 'stock market', 'crypto', 'weather in', 'joke about', 'poem about',
  ];

  const hasWeb = webKeywords.some((k) => lower.includes(k));
  const hasOffTopic = offTopicSignals.some((k) => lower.includes(k));
  return hasOffTopic && !hasWeb;
}

/** Lightweight keyword-based course passage retriever for grounded tutoring turns. */
export function retrieveGroundedPassages(conceptId: string, query: string, limit = 3): CoursePassage[] {
  const concept = CONCEPTS.find((c) => c.id === conceptId);
  const allPassages = CONCEPTS.flatMap((c) => c.passages);
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const scored = allPassages.map((p) => {
    let score = p.conceptId === conceptId ? 5 : 0;
    if (concept && concept.prerequisites.includes(p.conceptId)) {
      score += 2;
    }
    const haystack = `${p.title} ${p.excerpt} ${p.keyTakeaway}`.toLowerCase();
    for (const token of tokens) {
      if (haystack.includes(token)) score += 1.5;
    }
    return { p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.p);
}

/** Builds LensCode's structured Context Block sent to the model & exposed in the Inspector. */
export function buildTutorContextBlock(params: {
  profile: LearnerProfile;
  conceptId: string;
  masteryState: ConceptMasteryState;
  openGaps: GapReportItem[];
  query: string;
  hasAttentionFlag: boolean;
  lastPracticeResult: 'correct' | 'partial' | 'incorrect' | 'assisted_correct';
}): TutorContextBlock {
  const concept = CONCEPTS.find((c) => c.id === params.conceptId) ?? CONCEPTS[0];
  const passages = retrieveGroundedPassages(concept.id, params.query, 3);
  const level = params.masteryState.scaffolding_level;

  return {
    team1_profile: {
      student_id: params.profile.student_id,
      proficiency_level: params.profile.proficiency_level,
      preferred_style: params.profile.preferred_style,
      pace: params.profile.pace,
    },
    concept: {
      id: concept.id,
      title: concept.title,
      prerequisites: concept.prerequisites,
    },
    team2_gaps: params.openGaps.slice(0, 3).map((g) => ({
      concept_id: g.concept_id,
      pattern: g.pattern,
      diagnosis_state: g.diagnosis_state,
      misconception_indicator: g.misconception_indicator,
      rule_ids: g.rule_ids,
      hypothesis_note: g.hypothesis_note,
      evidence: g.evidence,
    })),
    scaffolding: {
      tandem_level: level,
      lenscode_tier: SCAFFOLDING_META[level].lensCodeTier,
      bkt_mastery: params.masteryState.bkt_mastery,
      recent_hints_used: params.masteryState.recent_hints_used,
      consecutive_failures: params.masteryState.consecutive_failures,
      solution_allowed: level === 'L5',
    },
    grounded_passages: passages.map((p) => ({
      id: p.id,
      title: p.title,
      excerpt: p.excerpt,
    })),
    outbound_contract_preview: {
      student_id: params.profile.student_id,
      concept_id: concept.id,
      mastery: params.masteryState.bkt_mastery,
      independent_mastery: params.masteryState.independent_mastery,
      support_level: SCAFFOLDING_META[level].lensCodeTier,
      tandem_level: level,
      diagnosis_state: params.masteryState.diagnosis_state,
      hints_used_recent: params.masteryState.recent_hints_used,
      last_practice_result: params.lastPracticeResult,
      attention_flag: params.hasAttentionFlag,
      updated_at: new Date().toISOString(),
    },
  };
}

/**
 * LensCode Team 3 rule-based Attention Flags (p.10):
 * 1. Stuck on a concept (mastery < 0.40 after >= 5 attempts, OR open gap unresolved after >= 3 sessions)
 * 2. Heavy hint dependence (hints used in > 70% of recent attempts)
 * 3. Repeated misconception (same misconception across 2+ tasks / reported after tutoring)
 * 4. Disengagement (no activity for >= 7 days after regular use)
 * 5. Negative feedback (2+ unhelpful ratings in a row)
 */
export function computeAttentionFlagsForLearner(params: {
  profile: LearnerProfile;
  masteryMap: Record<string, ConceptMasteryState>;
  gaps: GapReportItem[];
  messages: TutorMessage[];
  existingReviews: Record<string, { status: 'confirmed' | 'dismissed'; note: string; reviewed_at: string }>;
  thresholds?: TutorThresholds;
}): AttentionFlag[] {
  const { profile, masteryMap, gaps, messages, existingReviews } = params;
  const th = params.thresholds ?? DEFAULT_THRESHOLDS;
  const flags: AttentionFlag[] = [];

  // 1. Stuck on a concept
  for (const [conceptId, ms] of Object.entries(masteryMap)) {
    const gap = gaps.find((g) => g.concept_id === conceptId && g.status === 'open');
    const stuckByAttempts = ms.bkt_mastery < th.stuck_mastery_ceiling && ms.total_attempts >= th.stuck_min_attempts;
    const stuckBySessions = Boolean(gap && gap.sessions_open >= th.stuck_max_sessions_open);
    if (stuckByAttempts || stuckBySessions) {
      const id = `flag-${profile.student_id}-stuck-${conceptId}`;
      const review = existingReviews[id];
      flags.push({
        id,
        student_id: profile.student_id,
        student_name: profile.display_name,
        concept_id: conceptId,
        type: 'STUCK_ON_CONCEPT',
        label: 'Stuck on a concept',
        severity: 'high',
        reason: stuckByAttempts
          ? `BKT mastery is ${ms.bkt_mastery.toFixed(2)} (< ${th.stuck_mastery_ceiling.toFixed(2)}) after ${ms.total_attempts} graded attempts.`
          : `Open knowledge gap unresolved across ${gap?.sessions_open} tutoring sessions.`,
        evidence_refs: gap?.evidence.slice(0, 4) ?? ms.history.slice(-3).map((h) => h.attempt_id),
        review_status: review?.status ?? 'pending',
        reviewer_note: review?.note ?? '',
        reviewed_at: review?.reviewed_at ?? null,
      });
    }
  }

  // 2. Heavy hint dependence (>70% of recent attempts)
  const allAttempts = Object.values(masteryMap)
    .flatMap((m) => m.history)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const recentAttempts = allAttempts.slice(-6);
  if (recentAttempts.length >= 3) {
    const withHints = recentAttempts.filter((a) => a.hints_used > 0 || a.assisted).length;
    const ratio = withHints / recentAttempts.length;
    if (ratio > th.hint_dependence_ratio) {
      const id = `flag-${profile.student_id}-hints`;
      const review = existingReviews[id];
      flags.push({
        id,
        student_id: profile.student_id,
        student_name: profile.display_name,
        concept_id: profile.active_concept_id,
        type: 'HEAVY_HINT_DEPENDENCE',
        label: 'Heavy hint dependence',
        severity: 'moderate',
        reason: `Hints or assistance used on ${withHints} of last ${recentAttempts.length} attempts (${Math.round(ratio * 100)}%, threshold > ${Math.round(th.hint_dependence_ratio * 100)}%).`,
        evidence_refs: recentAttempts.filter((a) => a.assisted).map((a) => a.attempt_id).slice(0, 4),
        review_status: review?.status ?? 'pending',
        reviewer_note: review?.note ?? '',
        reviewed_at: review?.reviewed_at ?? null,
      });
    }
  }

  // 3. Repeated misconception
  for (const gap of gaps) {
    if (gap.status === 'open' && gap.diagnosis_state === 'POSSIBLE_MISCONCEPTION') {
      const id = `flag-${profile.student_id}-misconception-${gap.concept_id}`;
      const review = existingReviews[id];
      flags.push({
        id,
        student_id: profile.student_id,
        student_name: profile.display_name,
        concept_id: gap.concept_id,
        type: 'REPEATED_MISCONCEPTION',
        label: 'Repeated misconception',
        severity: 'high',
        reason: `Same rule(s) ${gap.rule_ids.join(', ')} flagged across multiple tasks: ${gap.hypothesis_note}`,
        evidence_refs: gap.evidence.slice(0, 4),
        review_status: review?.status ?? 'pending',
        reviewer_note: review?.note ?? '',
        reviewed_at: review?.reviewed_at ?? null,
      });
    }
  }

  // 4. Disengagement
  if (profile.regular_use && profile.days_since_active >= th.disengagement_days) {
    const id = `flag-${profile.student_id}-disengaged`;
    const review = existingReviews[id];
    flags.push({
      id,
      student_id: profile.student_id,
      student_name: profile.display_name,
      concept_id: profile.active_concept_id,
      type: 'DISENGAGEMENT',
      label: 'Disengagement',
      severity: 'moderate',
      reason: `No activity logged for ${profile.days_since_active} days after prior regular use.`,
      evidence_refs: [`profile:${profile.student_id}`],
      review_status: review?.status ?? 'pending',
      reviewer_note: review?.note ?? '',
      reviewed_at: review?.reviewed_at ?? null,
    });
  }

  // 5. Negative feedback (2+ unhelpful ratings in a row)
  const ratedTutorMsgs = messages
    .filter((m) => m.student_id === profile.student_id && m.role === 'tutor' && m.rating)
    .slice(-3);
  if (
    ratedTutorMsgs.length >= 2 &&
    ratedTutorMsgs.slice(-2).every((m) => m.rating === 'unhelpful')
  ) {
    const id = `flag-${profile.student_id}-feedback`;
    const review = existingReviews[id];
    flags.push({
      id,
      student_id: profile.student_id,
      student_name: profile.display_name,
      concept_id: profile.active_concept_id,
      type: 'NEGATIVE_FEEDBACK',
      label: 'Negative feedback',
      severity: 'moderate',
      reason: `Last 2 rated tutor responses were marked unhelpful.`,
      evidence_refs: ratedTutorMsgs.slice(-2).map((m) => m.id),
      review_status: review?.status ?? 'pending',
      reviewer_note: review?.note ?? '',
      reviewed_at: review?.reviewed_at ?? null,
    });
  }

  return flags;
}

export interface Team2HandoffPayload {
  concept_id: string;
  rule_ids: string[];
  diagnosis_state: DiagnosisState;
  misconception_indicator: 'none' | 'possible' | 'confirmed';
  bkt_mastery?: number;
  evidence?: string[];
  hypothesis_note: string;
  priority?: 1 | 2 | 3;
}

const LADDER_ORDER: ScaffoldingLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];

/**
 * Pure adapter applying an incoming Team 2 (Tandem) diagnosis/misconception payload
 * into LensCode's scaffolding state (LensCode §5.2: newly reported gap moves support up
 * one level; Tandem p.7: confirmed misconception escalates to at least L3/L4).
 */
export function applyTeam2Handoff(
  current: ConceptMasteryState,
  payload: Team2HandoffPayload
): {
  nextMastery: ConceptMasteryState;
  previousLevel: ScaffoldingLevel;
  nextLevel: ScaffoldingLevel;
  escalationReason: string;
} {
  const previousLevel = current.scaffolding_level;
  const prevIdx = LADDER_ORDER.indexOf(previousLevel);

  const nextBkt =
    typeof payload.bkt_mastery === 'number'
      ? clamp01(payload.bkt_mastery)
      : current.bkt_mastery;

  const isGapOrError =
    payload.diagnosis_state === 'KNOWLEDGE_GAP' ||
    payload.diagnosis_state === 'RECURRING_ERROR' ||
    payload.diagnosis_state === 'POSSIBLE_MISCONCEPTION';

  let nextLevel: ScaffoldingLevel = previousLevel;
  let escalationReason = 'Retained current scaffolding level based on Team 2 state.';

  if (payload.diagnosis_state === 'STRONG' && current.independent_attempts >= 2) {
    nextLevel = 'L0';
    escalationReason = 'Team 2 confirmed STRONG with independent attempts; faded support to L0.';
  } else if (payload.misconception_indicator === 'confirmed') {
    const targetIdx = Math.max(prevIdx + 1, 3); // at least L3
    nextLevel = LADDER_ORDER[Math.min(targetIdx, nextBkt < 0.4 && current.consecutive_failures >= 4 ? 5 : 4)];
    escalationReason = `Confirmed Team 2 misconception (${payload.rule_ids.join(', ') || 'rule'}) escalated support from ${previousLevel} to ${nextLevel}.`;
  } else if (payload.misconception_indicator === 'possible' || isGapOrError) {
    nextLevel = LADDER_ORDER[Math.min(prevIdx + 1, 4)];
    escalationReason = `Newly reported Team 2 ${payload.diagnosis_state.toLowerCase().replace(/_/g, ' ')} moved support up from ${previousLevel} to ${nextLevel}.`;
  } else if (payload.diagnosis_state === 'DEVELOPING' && nextBkt >= 0.7) {
    nextLevel = 'L1';
    escalationReason = 'Team 2 mastery >= 0.70 with developing status set gentle L1 prompt.';
  }

  const nextErrorCounts = { ...current.error_counts };
  const nextErrorTasks = { ...current.error_tasks };
  for (const r of payload.rule_ids) {
    nextErrorCounts[r] = (nextErrorCounts[r] ?? 0) + 1;
    const tasks = new Set(nextErrorTasks[r] ?? []);
    tasks.add(`team2:${payload.concept_id}`);
    nextErrorTasks[r] = Array.from(tasks);
  }

  const nextMastery: ConceptMasteryState = {
    ...current,
    bkt_mastery: nextBkt,
    diagnosis_state: payload.diagnosis_state,
    scaffolding_level: nextLevel,
    error_counts: nextErrorCounts,
    error_tasks: nextErrorTasks,
  };

  return { nextMastery, previousLevel, nextLevel, escalationReason };
}

