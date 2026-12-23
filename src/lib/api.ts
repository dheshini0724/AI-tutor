import type {
  ApiEnvelope,
  AttentionFlag,
  CodingExercise,
  ConceptDef,
  ConceptMasteryState,
  DiagnosticRule,
  DiagnosisState,
  EvaluationScenario,
  GapReportItem,
  IntegrationStatus,
  LearnerProfile,
  ModuleDef,
  OutboundTutorUpdate,
  PipelineHandoffEvent,
  PracticeAttempt,
  RuleArea,
  ScaffoldingLevel,
  SpacedReviewItem,
  TutorContextBlock,
  TutorMessage,
  TutorThresholds,
  UnderstandingVerdict,
} from '../types/contracts';

import { authFetch } from './firebase';

async function parseEnvelope<T>(res: Response): Promise<T> {
  const body = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || !body.success || body.data === null) {
    const detail = body.error?.detail || body.message || `Request failed (${res.status})`;
    const error = new Error(detail) as Error & { code?: string; status?: number };
    error.code = body.error?.code;
    error.status = res.status;
    throw error;
  }
  return body.data;
}

async function publicRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  return parseEnvelope<T>(res);
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await authFetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  return parseEnvelope<T>(res);
}

export interface HealthData {
  api_version: string;
  curriculum_modules: number;
  curriculum_concepts: number;
  diagnostic_rules: number;
  gemini_configured: boolean;
  offline_template_available: boolean;
}

export interface CoursesData {
  modules: ModuleDef[];
  concepts: ConceptDef[];
  exercises: CodingExercise[];
  rules: DiagnosticRule[];
  rule_area_counts: Array<{ area: RuleArea; count: number }>;
  scenarios: EvaluationScenario[];
}

export interface EnrichedLearner extends LearnerProfile {
  active_bkt: number;
  active_level: ScaffoldingLevel;
  active_diagnosis: string;
  flag_count: number;
}

export interface LearnerReportData {
  profile: LearnerProfile;
  mastery_map: Record<string, ConceptMasteryState>;
  gaps: GapReportItem[];
  attempts: PracticeAttempt[];
  messages: TutorMessage[];
  attention_flags: AttentionFlag[];
  handoff_events?: PipelineHandoffEvent[];
  spaced_reviews?: SpacedReviewItem[];
  thresholds?: TutorThresholds;
  context_preview: TutorContextBlock;
  outbound_update: OutboundTutorUpdate;
}

export interface FacultyOverviewData {
  cohort: Array<
    LearnerProfile & {
      active_bkt: number;
      independent_bkt: number;
      diagnosis_state: string;
      scaffolding_level: ScaffoldingLevel;
      total_attempts: number;
      hints_used: number;
      open_gaps: number;
      flag_count: number;
      helpful_rate: number | null;
    }
  >;
  attention_flags: AttentionFlag[];
  top_rules: Array<{ ruleId: string; count: number; title: string }>;
  thresholds?: TutorThresholds;
  recent_handoffs?: PipelineHandoffEvent[];
  total_logged_turns: number;
  total_attempts: number;
}

export interface UserSession {
  uid: string;
  email: string;
  display_name: string;
  role: 'faculty' | 'student';
  linked_student_id: string;
}

export const api = {
  getHealth: () => publicRequest<HealthData>('/api/v1/health'),
  getCourses: () => publicRequest<CoursesData>('/api/v1/courses'),
  getMe: () => request<UserSession>('/api/v1/me'),
  getLearners: () => request<{ learners: EnrichedLearner[] }>('/api/v1/learners'),
  getLearnerReport: (studentId: string, conceptId?: string) =>
    request<LearnerReportData>(
      `/api/v1/learners/${encodeURIComponent(studentId)}/report${conceptId ? `?conceptId=${encodeURIComponent(conceptId)}` : ''}`
    ),
  sendTutorMessage: (payload: {
    student_id: string;
    concept_id: string;
    message: string;
    intent: TutorMessage['intent'];
    mode: 'gemini' | 'template_fallback';
  }) =>
    request<{ student_message: TutorMessage; tutor_message: TutorMessage; context: TutorContextBlock }>(
      '/api/v1/tutoring/chat',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  checkUnderstanding: (payload: {
    message_id: string;
    answer: string;
    mode: 'gemini' | 'template_fallback';
  }) =>
    request<{ message: TutorMessage; verdict: UnderstandingVerdict; feedback: string; updated_bkt?: number }>(
      '/api/v1/tutoring/check-understanding',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  rateMessage: (messageId: string, rating: 'helpful' | 'unhelpful') =>
    request<{ message: TutorMessage }>(`/api/v1/tutoring/messages/${encodeURIComponent(messageId)}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating }),
    }),
  submitAttempt: (payload: {
    student_id: string;
    exercise_id: string;
    code: string;
    hints_used: number;
    solution_revealed: boolean;
  }) =>
    request<{
      attempt: PracticeAttempt;
      evaluation: {
        passed: boolean;
        matchedRules: string[];
        failedChecks: Array<{ id: string; label: string; ruleId: string; feedback: string }>;
        passedChecks: Array<{ id: string; label: string }>;
        feedbackSummary: string;
      };
      mastery_state: ConceptMasteryState;
      outbound_update: OutboundTutorUpdate;
    }>('/api/v1/attempts', { method: 'POST', body: JSON.stringify(payload) }),
  getFacultyOverview: () => request<FacultyOverviewData>('/api/v1/faculty/overview'),
  submitFacultyReview: (payload: { flag_id: string; status: 'confirmed' | 'dismissed'; note: string }) =>
    request<{ review: { flag_id: string; status: string; note: string; reviewed_at: string } }>(
      '/api/v1/faculty/reviews',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  ingestTeam2Diagnosis: (payload: {
    student_id: string;
    concept_id: string;
    rule_ids: string[];
    diagnosis_state: DiagnosisState;
    misconception_indicator: 'none' | 'possible' | 'confirmed';
    bkt_mastery?: number;
    hypothesis_note?: string;
    priority?: 1 | 2 | 3;
  }) =>
    request<{
      event: PipelineHandoffEvent;
      mastery_state: ConceptMasteryState;
      outbound_update: OutboundTutorUpdate;
    }>('/api/v1/pipeline/ingest-diagnosis', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateThresholds: (payload: Partial<TutorThresholds>) =>
    request<{ thresholds: TutorThresholds; attention_flags: AttentionFlag[] }>(
      '/api/v1/faculty/thresholds',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  resetThresholds: () =>
    request<{ thresholds: TutorThresholds }>('/api/v1/faculty/thresholds/reset', {
      method: 'POST',
    }),
  getContracts: () =>
    publicRequest<{
      spec: {
        version: string;
        envelope: Record<string, string>;
        endpoints: Array<{ direction: string; method: string; path: string; description: string }>;
        samples: Record<string, unknown>;
      };
      status: IntegrationStatus;
    }>('/api/v1/contracts'),
  getIntegrationStatus: () => request<IntegrationStatus>('/api/v1/integration/status'),
  pingIntegrationPeer: (team: 'team1' | 'team2') =>
    request<{ team: 'team1' | 'team2'; mode: 'mock' | 'live'; reachable: boolean; http_status: number | null; detail: string }>(
      '/api/v1/integration/ping',
      { method: 'POST', body: JSON.stringify({ team }) }
    ),
  ingestTeam1Profile: (payload: {
    student_id: string;
    pseudonym?: string;
    display_name: string;
    cohort?: string;
    proficiency_level: LearnerProfile['proficiency_level'];
    preferred_style?: LearnerProfile['preferred_style'];
    pace?: LearnerProfile['pace'];
    active_concept_id?: string;
    persona_summary?: string;
  }) =>
    request<{ profile: LearnerProfile; created: boolean }>('/api/v1/pipeline/ingest-profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadFacultyCsv: async () => {
    const res = await authFetch('/api/v1/faculty/export.csv');
    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lenscode-pseudonymous-cohort.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  resetDemo: () => request<{ learners: number }>('/api/v1/tutoring/reset-demo', { method: 'POST' }),
};
