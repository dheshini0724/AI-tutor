/**
 * Shared Data Contracts — Version 2.0 (LensCode Team 3 aligned with Tandem Team 2)
 *
 * Mirrors Team 2's single API response envelope and Team 3's contract-first
 * exchange with Team 1 (Student Profile & Course Knowledge) and Team 2
 * (BKT Mastery, 47 Diagnostic Rules, Diagnosis States & Gap Reports).
 */

export type ScaffoldingLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5';

/** Mapping from Tandem's 6-level ladder (L0–L5) to LensCode's brief notation (S0–S4). */
export type LensCodeTier = 'S0' | 'S1' | 'S2' | 'S3' | 'S4';

export type DiagnosisState =
  | 'NOT_ENOUGH_EVIDENCE'
  | 'POSSIBLE_MISCONCEPTION'
  | 'RECURRING_ERROR'
  | 'KNOWLEDGE_GAP'
  | 'DEVELOPING'
  | 'STRONG';

export type GapPattern = 'one-off' | 'recurring' | 'misconception' | 'none';

export type RuleArea =
  | 'Backend & SQL'
  | 'CSS / layout'
  | 'JavaScript core'
  | 'HTML / a11y'
  | 'DOM & events'
  | 'Forms & security'
  | 'Async / REST'
  | 'Mobile / PWA';

export interface ApiErrorBody {
  code: string;
  detail: string;
}

/** Single response envelope used by every /api/v1/* endpoint (Tandem p.8). */
export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T | null;
  error: ApiErrorBody | null;
  timestamp: string;
}

export interface ModuleDef {
  id: string;
  code: string; // M1 .. M12
  title: string;
  order: number;
  summary: string;
}

export interface CoursePassage {
  id: string;
  conceptId: string;
  title: string;
  excerpt: string;
  keyTakeaway: string;
}

export interface ConceptDef {
  id: string;
  moduleId: string;
  moduleCode: string;
  title: string;
  tier: 'core' | 'sql' | 'extended';
  prerequisites: string[];
  quizCount: number;
  summary: string;
  passages: CoursePassage[];
}

export interface DiagnosticRule {
  id: string;
  area: RuleArea;
  title: string;
  conceptIds: string[];
  severity: 'syntax' | 'logic' | 'a11y' | 'security' | 'misconception';
  description: string;
  remediationHint: string;
  misconceptionHypothesis: string;
  /** Optional static pattern check for live client/server diagnosis. */
  matchType?: 'missing' | 'present';
  pattern?: string;
}

export interface CodingExercise {
  id: string;
  conceptId: string;
  title: string;
  language: 'HTML' | 'CSS' | 'JS' | 'JS / DOM' | 'SQL';
  checkerLabel: string;
  difficulty: 'foundational' | 'standard' | 'transfer';
  prompt: string;
  expectedBehavior: string[];
  starterCode: string;
  solutionCode: string;
  hintLadder: Record<ScaffoldingLevel, string>;
  checks: ExerciseCheck[];
}

export interface ExerciseCheck {
  id: string;
  label: string;
  ruleId: string;
  kind: 'includes' | 'excludes' | 'regex_match' | 'regex_absent';
  value: string;
  flags?: string;
  feedbackOnFail: string;
}

/** Inbound Contract — Team 1 Student Profile */
export interface LearnerProfile {
  student_id: string;
  pseudonym: string;
  display_name: string;
  cohort: string;
  proficiency_level: 'beginner' | 'developing' | 'proficient';
  preferred_style: 'visual-analogies' | 'step-by-step' | 'concise-examples';
  pace: 'steady' | 'needs-review' | 'accelerated';
  active_concept_id: string;
  days_since_active: number;
  regular_use: boolean;
  persona_summary: string;
}

/** Inbound Contract — Team 2 Knowledge Gap Report (per concept) */
export interface GapReportItem {
  student_id: string;
  concept_id: string;
  status: 'open' | 'monitoring' | 'resolved';
  pattern: GapPattern;
  diagnosis_state: DiagnosisState;
  misconception_indicator: 'none' | 'possible' | 'confirmed';
  rule_ids: string[];
  evidence: string[]; // attempt/quiz IDs
  priority: 1 | 2 | 3;
  trend: 'up' | 'down' | 'flat';
  confidence: 'low' | 'moderate'; // Tandem: never a made-up percentage
  sessions_open: number;
  hypothesis_note: string;
}

/** Outbound Contract — Team 3 returns this to Teams 1 & 2 (LensCode p.11) */
export interface OutboundTutorUpdate {
  student_id: string;
  concept_id: string;
  mastery: number;
  independent_mastery: number;
  support_level: LensCodeTier;
  tandem_level: ScaffoldingLevel;
  diagnosis_state: DiagnosisState;
  hints_used_recent: number;
  last_practice_result: 'correct' | 'partial' | 'incorrect' | 'assisted_correct';
  attention_flag: boolean;
  updated_at: string;
}

export interface ConceptMasteryState {
  concept_id: string;
  bkt_mastery: number; // 0..1 overall BKT estimate (Tandem defaults: pInit=0.20, pLearn=0.15, pGuess=0.15, pSlip=0.10)
  independent_mastery: number; // updated only on unassisted attempts
  exp_mastery: number; // Team 3 exponential alpha=0.3 view
  is_calibrated: boolean;
  total_attempts: number;
  independent_attempts: number;
  independent_correct: number;
  assisted_attempts: number;
  assisted_correct: number;
  consecutive_failures: number;
  consecutive_independent_wins: number;
  recent_hints_used: number;
  diagnosis_state: DiagnosisState;
  scaffolding_level: ScaffoldingLevel;
  error_counts: Record<string, number>; // ruleId -> occurrences across attempts
  error_tasks: Record<string, string[]>; // ruleId -> distinct exercise IDs
  history: Array<{
    attempt_id: string;
    timestamp: string;
    bkt_after: number;
    exp_after: number;
    correct: boolean;
    assisted: boolean;
    hints_used: number;
    label: string;
  }>;
}

export interface PracticeAttempt {
  id: string;
  student_id: string;
  exercise_id: string;
  concept_id: string;
  code: string;
  passed: boolean;
  assisted: boolean;
  hints_used: number;
  outcome_score: number; // 1.0, 0.7, 0.4, 0.1, 0
  matched_rules: string[];
  failed_checks: Array<{ id: string; label: string; ruleId: string; feedback: string }>;
  grader_name: string;
  feedback_summary: string;
  bkt_before: number;
  bkt_after: number;
  diagnosis_after: DiagnosisState;
  scaffolding_after: ScaffoldingLevel;
  timestamp: string;
}

export type UnderstandingVerdict = 'understood' | 'partly_understood' | 'not_understood';

export interface TutorMessage {
  id: string;
  session_id: string;
  student_id: string;
  concept_id: string;
  role: 'student' | 'tutor';
  intent: 'question' | 'explain' | 'hint' | 'simplify' | 'practice' | 'check_answer' | 'off_topic';
  content: string;
  scaffolding_level: ScaffoldingLevel;
  lenscode_tier: LensCodeTier;
  source_mode: 'gemini' | 'template_fallback';
  grounded_passage_ids: string[];
  guard_triggered: boolean;
  guard_note: string | null;
  understanding_check?: {
    prompt: string;
    kind: 'predict' | 'spot_the_bug' | 'explain_back';
    student_answer?: string;
    verdict?: UnderstandingVerdict;
    feedback?: string;
  };
  rating?: 'helpful' | 'unhelpful' | null;
  off_topic_redirect?: boolean;
  context_snapshot?: TutorContextBlock;
  timestamp: string;
}

/** Structured context block sent into every LLM request (LensCode §5.1) */
export interface TutorContextBlock {
  team1_profile: {
    student_id: string;
    proficiency_level: string;
    preferred_style: string;
    pace: string;
  };
  concept: {
    id: string;
    title: string;
    prerequisites: string[];
  };
  team2_gaps: Array<{
    concept_id: string;
    pattern: GapPattern;
    diagnosis_state: DiagnosisState;
    misconception_indicator: string;
    rule_ids: string[];
    hypothesis_note: string;
    evidence: string[];
  }>;
  scaffolding: {
    tandem_level: ScaffoldingLevel;
    lenscode_tier: LensCodeTier;
    bkt_mastery: number;
    recent_hints_used: number;
    consecutive_failures: number;
    solution_allowed: boolean;
  };
  grounded_passages: Array<{
    id: string;
    title: string;
    excerpt: string;
  }>;
  outbound_contract_preview: OutboundTutorUpdate;
}

export type AttentionFlagType =
  | 'STUCK_ON_CONCEPT'
  | 'HEAVY_HINT_DEPENDENCE'
  | 'REPEATED_MISCONCEPTION'
  | 'DISENGAGEMENT'
  | 'NEGATIVE_FEEDBACK';

export interface AttentionFlag {
  id: string;
  student_id: string;
  student_name: string;
  concept_id: string | null;
  type: AttentionFlagType;
  label: string;
  severity: 'high' | 'moderate';
  reason: string;
  evidence_refs: string[];
  review_status: 'pending' | 'confirmed' | 'dismissed';
  reviewer_note: string;
  reviewed_at: string | null;
}

export interface FacultyReviewRecord {
  flag_id: string;
  status: 'confirmed' | 'dismissed';
  note: string;
  reviewed_at: string;
}

export interface EvaluationScenario {
  id: string;
  title: string;
  prompt: string;
  targetPersonaId: string;
  conceptId: string;
  expectedResult: string;
  linkedView: 'tutor' | 'practice' | 'faculty';
}

/** LensCode §4: Faculty-tunable thresholds stored in configuration (no code changes required). */
export interface TutorThresholds {
  alpha: number; // Team 3 exponential learning rate (default 0.30)
  bkt_p_learn: number; // Team 2 BKT pLearn (default 0.15)
  stuck_mastery_ceiling: number; // default 0.40
  stuck_min_attempts: number; // default 5
  stuck_max_sessions_open: number; // default 3
  hint_dependence_ratio: number; // default 0.70
  disengagement_days: number; // default 7
  mastered_threshold: number; // default 0.85
}

/** Logged Team 2 (Tandem) -> Team 3 (LensCode) pipeline handoff event. */
export interface PipelineHandoffEvent {
  id: string;
  student_id: string;
  concept_id: string;
  rule_ids: string[];
  diagnosis_state: DiagnosisState;
  misconception_indicator: 'none' | 'possible' | 'confirmed';
  previous_level: ScaffoldingLevel;
  next_level: ScaffoldingLevel;
  escalation_reason: string;
  hypothesis_note: string;
  evidence_refs: string[];
  timestamp: string;
}

export interface SpacedReviewItem {
  id: string;
  concept_id: string;
  concept_title: string;
  due_label: string;
  prompt: string;
  kind: 'predict' | 'spot_the_bug' | 'explain_back';
}

/** Logged outbound push from Team 3 (LensCode) back to Team 1 / Team 2 services. */
export interface OutboundSyncEvent {
  id: string;
  target: 'team1' | 'team2';
  student_id: string;
  concept_id: string;
  mode: 'mock' | 'live';
  status: 'queued_mock' | 'delivered' | 'failed';
  http_status: number | null;
  detail: string;
  payload: OutboundTutorUpdate;
  timestamp: string;
}

export interface IntegrationEndpointStatus {
  team: 'team1' | 'team2';
  label: string;
  mode: 'mock' | 'live';
  base_url: string | null;
  auth_configured: boolean;
  inbound_endpoint: string;
  outbound_target: string;
}

export interface IntegrationStatus {
  contract_version: string;
  integration_mode: 'mock' | 'live';
  team1: IntegrationEndpointStatus;
  team2: IntegrationEndpointStatus;
  recent_outbound: OutboundSyncEvent[];
}
