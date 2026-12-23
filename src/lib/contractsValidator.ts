/**
 * Versioned Data Contract Validators & OpenAPI-style Spec (v2.0.0)
 *
 * Shared pure module used by both Express API routes and unit tests so
 * Team 1 (Student Profile & Curriculum) and Team 2 (BKT & Diagnostics)
 * can validate payloads before plugging into LensCode (Team 3).
 */

import type { DiagnosisState, LearnerProfile } from '../types/contracts';

export const CONTRACT_VERSION = '2.0.0';

const VALID_PROFICIENCY = new Set<LearnerProfile['proficiency_level']>([
  'beginner',
  'developing',
  'proficient',
]);
const VALID_STYLE = new Set<LearnerProfile['preferred_style']>([
  'visual-analogies',
  'step-by-step',
  'concise-examples',
]);
const VALID_PACE = new Set<LearnerProfile['pace']>([
  'steady',
  'needs-review',
  'accelerated',
]);
const VALID_DIAGNOSIS = new Set<DiagnosisState>([
  'NOT_ENOUGH_EVIDENCE',
  'POSSIBLE_MISCONCEPTION',
  'RECURRING_ERROR',
  'KNOWLEDGE_GAP',
  'DEVELOPING',
  'STRONG',
]);
const VALID_MISCONCEPTION = new Set(['none', 'possible', 'confirmed']);

export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  errors: string[];
}

export interface Team1ProfileIngestInput {
  student_id: string;
  pseudonym?: string;
  display_name: string;
  cohort?: string;
  proficiency_level: LearnerProfile['proficiency_level'];
  preferred_style?: LearnerProfile['preferred_style'];
  pace?: LearnerProfile['pace'];
  active_concept_id?: string;
  persona_summary?: string;
}

export interface Team2DiagnosisIngestInput {
  student_id: string;
  concept_id: string;
  rule_ids: string[];
  diagnosis_state: DiagnosisState;
  misconception_indicator: 'none' | 'possible' | 'confirmed';
  bkt_mastery?: number;
  evidence?: string[];
  hypothesis_note?: string;
  priority?: 1 | 2 | 3;
}

export function validateTeam1ProfilePayload(
  raw: unknown
): ValidationResult<Team1ProfileIngestInput> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Payload must be a JSON object.'] };
  }
  const body = raw as Record<string, unknown>;

  const student_id = typeof body.student_id === 'string' ? body.student_id.trim() : '';
  if (!student_id || student_id.length > 64) {
    errors.push('student_id is required (1–64 chars).');
  }

  const display_name = typeof body.display_name === 'string' ? body.display_name.trim() : '';
  if (!display_name || display_name.length > 100) {
    errors.push('display_name is required (1–100 chars).');
  }

  const proficiency_level = body.proficiency_level as LearnerProfile['proficiency_level'];
  if (!VALID_PROFICIENCY.has(proficiency_level)) {
    errors.push('proficiency_level must be one of: beginner, developing, proficient.');
  }

  const preferred_style =
    body.preferred_style === undefined
      ? 'step-by-step'
      : (body.preferred_style as LearnerProfile['preferred_style']);
  if (!VALID_STYLE.has(preferred_style)) {
    errors.push('preferred_style must be one of: visual-analogies, step-by-step, concise-examples.');
  }

  const pace =
    body.pace === undefined ? 'steady' : (body.pace as LearnerProfile['pace']);
  if (!VALID_PACE.has(pace)) {
    errors.push('pace must be one of: steady, needs-review, accelerated.');
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    value: {
      student_id,
      pseudonym:
        typeof body.pseudonym === 'string' && body.pseudonym.trim()
          ? body.pseudonym.trim().slice(0, 32)
          : undefined,
      display_name,
      cohort:
        typeof body.cohort === 'string' && body.cohort.trim()
          ? body.cohort.trim().slice(0, 48)
          : 'WMAD-2026-A',
      proficiency_level,
      preferred_style,
      pace,
      active_concept_id:
        typeof body.active_concept_id === 'string' && body.active_concept_id.trim()
          ? body.active_concept_id.trim()
          : 'form_validation',
      persona_summary:
        typeof body.persona_summary === 'string' && body.persona_summary.trim()
          ? body.persona_summary.trim().slice(0, 300)
          : undefined,
    },
  };
}

export function validateTeam2DiagnosisPayload(
  raw: unknown
): ValidationResult<Team2DiagnosisIngestInput> {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Payload must be a JSON object.'] };
  }
  const body = raw as Record<string, unknown>;

  const student_id = typeof body.student_id === 'string' ? body.student_id.trim() : '';
  if (!student_id) errors.push('student_id is required.');

  const concept_id = typeof body.concept_id === 'string' ? body.concept_id.trim() : '';
  if (!concept_id) errors.push('concept_id is required.');

  const diagnosis_state = body.diagnosis_state as DiagnosisState;
  if (!VALID_DIAGNOSIS.has(diagnosis_state)) {
    errors.push(
      'diagnosis_state must be one of: NOT_ENOUGH_EVIDENCE, POSSIBLE_MISCONCEPTION, RECURRING_ERROR, KNOWLEDGE_GAP, DEVELOPING, STRONG.'
    );
  }

  const misconception_indicator =
    body.misconception_indicator === undefined
      ? 'possible'
      : (body.misconception_indicator as 'none' | 'possible' | 'confirmed');
  if (!VALID_MISCONCEPTION.has(misconception_indicator)) {
    errors.push('misconception_indicator must be one of: none, possible, confirmed.');
  }

  const rule_ids = Array.isArray(body.rule_ids)
    ? body.rule_ids.filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
    : [];

  let bkt_mastery: number | undefined;
  if (body.bkt_mastery !== undefined) {
    if (typeof body.bkt_mastery !== 'number' || !Number.isFinite(body.bkt_mastery) || body.bkt_mastery < 0 || body.bkt_mastery > 1) {
      errors.push('bkt_mastery must be a number between 0 and 1.');
    } else {
      bkt_mastery = body.bkt_mastery;
    }
  }

  const evidence = Array.isArray(body.evidence)
    ? body.evidence.filter((e): e is string => typeof e === 'string' && e.trim().length > 0)
    : [];

  let priority: 1 | 2 | 3 = 1;
  if (body.priority === 1 || body.priority === 2 || body.priority === 3) {
    priority = body.priority;
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    value: {
      student_id,
      concept_id,
      rule_ids,
      diagnosis_state,
      misconception_indicator,
      bkt_mastery,
      evidence,
      hypothesis_note:
        typeof body.hypothesis_note === 'string' ? body.hypothesis_note.trim().slice(0, 400) : '',
      priority,
    },
  };
}

export const INTEGRATION_CONTRACT_SPEC = {
  version: CONTRACT_VERSION,
  envelope: {
    success: 'boolean',
    message: 'string',
    data: 'T | null',
    error: '{ code: string; detail: string } | null',
    timestamp: 'ISO-8601 string',
  },
  endpoints: [
    {
      direction: 'Team 1 -> Team 3',
      method: 'POST',
      path: '/api/v1/pipeline/ingest-profile',
      description: 'Create or update a learner profile from Team 1.',
    },
    {
      direction: 'Team 2 -> Team 3',
      method: 'POST',
      path: '/api/v1/pipeline/ingest-diagnosis',
      description: 'Ingest BKT mastery, matched error rules, diagnosis state, and misconception hypothesis.',
    },
    {
      direction: 'Team 3 -> Teams 1 & 2',
      method: 'POST',
      path: '<TEAM_BASE_URL>/api/v1/tutor-updates',
      description: 'Outbound webhook dispatched after attempts, tutoring turns, or handoffs when live mode is configured.',
    },
    {
      direction: 'Any Team',
      method: 'GET',
      path: '/api/v1/learners/:studentId/report',
      description: 'Read full mastery map, prioritized gap report, interaction log, and outbound preview.',
    },
    {
      direction: 'Any Team',
      method: 'GET',
      path: '/api/v1/contracts',
      description: 'Fetch versioned v2.0 contract schemas and sample JSON payloads.',
    },
  ],
  samples: {
    team1_profile_inbound: {
      student_id: 'S-105',
      pseudonym: 'L-105',
      display_name: 'Meera K.',
      cohort: 'WMAD-2026-A',
      proficiency_level: 'beginner',
      preferred_style: 'visual-analogies',
      pace: 'needs-review',
      active_concept_id: 'form_validation',
      persona_summary: 'New learner synced from Team 1 profile service.',
    },
    team2_diagnosis_inbound: {
      student_id: 'S-014',
      concept_id: 'form_validation',
      rule_ids: ['R-FRM-01', 'R-DOM-01'],
      diagnosis_state: 'POSSIBLE_MISCONCEPTION',
      misconception_indicator: 'confirmed',
      bkt_mastery: 0.29,
      evidence: ['A-201', 'A-204'],
      hypothesis_note: 'Assumes whitespace-only input fails empty string checks.',
      priority: 1,
    },
    team3_outbound_update: {
      student_id: 'S-014',
      concept_id: 'form_validation',
      mastery: 0.46,
      independent_mastery: 0.31,
      support_level: 'S3',
      tandem_level: 'L3',
      diagnosis_state: 'DEVELOPING',
      hints_used_recent: 2,
      last_practice_result: 'partial',
      attention_flag: false,
      updated_at: '2026-12-23T00:00:00.000Z',
    },
  },
};
