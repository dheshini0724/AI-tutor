import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, X } from 'lucide-react';
import { api, type LearnerReportData } from '../lib/api';
import { CONCEPTS } from '../lib/curriculum';
import { DIAGNOSTIC_RULES } from '../lib/diagnostics';
import { DIAGNOSIS_META, SCAFFOLDING_META } from '../lib/learningEngine';
import type { DiagnosisState, PipelineHandoffEvent } from '../types/contracts';

interface Team2PipelineDrawerProps {
  open: boolean;
  report: LearnerReportData;
  initialConceptId?: string | null;
  initialRuleId?: string | null;
  onClose: () => void;
  onHandoffApplied: (conceptId: string, prompt?: string) => Promise<void>;
}

const DIAGNOSIS_OPTIONS: DiagnosisState[] = [
  'POSSIBLE_MISCONCEPTION',
  'RECURRING_ERROR',
  'KNOWLEDGE_GAP',
  'DEVELOPING',
  'STRONG',
  'NOT_ENOUGH_EVIDENCE',
];

export function Team2PipelineDrawer({
  open,
  report,
  initialConceptId,
  initialRuleId,
  onClose,
  onHandoffApplied,
}: Team2PipelineDrawerProps) {
  const [conceptId, setConceptId] = useState(initialConceptId ?? report.profile.active_concept_id);
  const [ruleId, setRuleId] = useState(initialRuleId ?? 'R-FRM-01');
  const [diagnosisState, setDiagnosisState] = useState<DiagnosisState>('POSSIBLE_MISCONCEPTION');
  const [misconception, setMisconception] = useState<'none' | 'possible' | 'confirmed'>('confirmed');
  const [bktValue, setBktValue] = useState(0.32);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastEvent, setLastEvent] = useState<PipelineHandoffEvent | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialConceptId) setConceptId(initialConceptId);
    if (initialRuleId) {
      setRuleId(initialRuleId);
      const matched = DIAGNOSTIC_RULES.find((r) => r.id === initialRuleId);
      if (matched) {
        setDiagnosisState('POSSIBLE_MISCONCEPTION');
        setMisconception('confirmed');
        setNote(matched.misconceptionHypothesis);
      }
    }
    setLastEvent(null);
    setError(null);
  }, [open, initialConceptId, initialRuleId]);

  if (!open) return null;

  const selectedRule = DIAGNOSTIC_RULES.find((r) => r.id === ruleId);
  const history = report.handoff_events ?? [];

  async function handleIngest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const res = await api.ingestTeam2Diagnosis({
        student_id: report.profile.student_id,
        concept_id: conceptId,
        rule_ids: [ruleId],
        diagnosis_state: diagnosisState,
        misconception_indicator: misconception,
        bkt_mastery: bktValue,
        hypothesis_note: note.trim() || selectedRule?.misconceptionHypothesis,
        priority: misconception === 'confirmed' ? 1 : 2,
      });
      setLastEvent(res.event);
      setNote('');
      await onHandoffApplied(conceptId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ingest Team 2 diagnosis.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#25201C]/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pipeline-drawer-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#DDD1BE] bg-[#FFFBF4] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#DDD1BE] px-6 py-4">
          <div>
            <h2 id="pipeline-drawer-title" className="font-display text-xl font-semibold text-[#25201C]">
              Team 2 → Team 3 Pipeline Handoff
            </h2>
            <p className="mt-0.5 text-xs text-[#766B5F]">
              Ingest concepts, error rules, and misconception diagnoses from Tandem into LensCode for {report.profile.display_name}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Team 2 pipeline drawer"
            className="rounded-md p-2 text-[#766B5F] hover:bg-[#ECE3D3] hover:text-[#25201C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Tandem 3-Phase Pipeline Map */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[#C7D4E2] bg-[#E9EFF5] p-3.5 text-xs">
              <p className="font-mono text-[10.5px] font-semibold text-[#1F4060]">Phase 1 · Tandem</p>
              <p className="mt-1 font-semibold text-[#25201C]">Submit & Grade</p>
              <p className="mt-0.5 text-[11px] text-[#43566B]">
                HTML/CSS/JS/SQL checkers record immutable evidence IDs.
              </p>
            </div>
            <div className="rounded-lg border border-[#E4C3B6] bg-[#F9ECE6] p-3.5 text-xs">
              <p className="font-mono text-[10.5px] font-semibold text-[#B5482D]">Phase 2 · Team 2</p>
              <p className="mt-1 font-semibold text-[#25201C]">Understand Learner</p>
              <p className="mt-0.5 text-[11px] text-[#6B4A3E]">
                47 error rules, BKT update, misconception flag & 6 diagnosis states.
              </p>
            </div>
            <div className="rounded-lg border border-[#BDD7CC] bg-[#E6F2EC] p-3.5 text-xs">
              <p className="font-mono text-[10.5px] font-semibold text-[#216B51]">Phase 3 · LensCode</p>
              <p className="mt-1 font-semibold text-[#25201C]">Help & Report</p>
              <p className="mt-0.5 text-[11px] text-[#355A4C]">
                Escalates L0–L5 scaffolding, checks solutions & logs every turn.
              </p>
            </div>
          </div>

          {/* Interactive Ingest Form */}
          <form onSubmit={handleIngest} className="space-y-4 rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5">
            <div>
              <h3 className="text-sm font-semibold text-[#25201C]">
                Send Team 2 Diagnosis Payload
              </h3>
              <p className="mt-0.5 text-xs text-[#766B5F]">
                Simulates <code className="rounded bg-[#ECE3D3] px-1 py-0.5 font-mono text-[11px] text-[#25201C]">POST /api/v1/pipeline/ingest-diagnosis</code> with any concept and rule from Team 2.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="t2-concept" className="block text-[11.5px] font-medium text-[#574D44]">
                  Concept (18 total)
                </label>
                <select
                  id="t2-concept"
                  value={conceptId}
                  onChange={(e) => setConceptId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] px-3 py-2 text-xs text-[#25201C]"
                >
                  {CONCEPTS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.moduleCode} · {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="t2-rule" className="block text-[11.5px] font-medium text-[#574D44]">
                  Diagnostic Rule (47 total)
                </label>
                <select
                  id="t2-rule"
                  value={ruleId}
                  onChange={(e) => setRuleId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] px-3 py-2 text-xs text-[#25201C]"
                >
                  {DIAGNOSTIC_RULES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="t2-diagnosis" className="block text-[11.5px] font-medium text-[#574D44]">
                  Diagnosis State
                </label>
                <select
                  id="t2-diagnosis"
                  value={diagnosisState}
                  onChange={(e) => setDiagnosisState(e.target.value as DiagnosisState)}
                  className="mt-1 w-full rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] px-3 py-2 text-xs text-[#25201C]"
                >
                  {DIAGNOSIS_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {DIAGNOSIS_META[d].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="t2-misconception" className="block text-[11.5px] font-medium text-[#574D44]">
                  Misconception Indicator
                </label>
                <select
                  id="t2-misconception"
                  value={misconception}
                  onChange={(e) => setMisconception(e.target.value as 'none' | 'possible' | 'confirmed')}
                  className="mt-1 w-full rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] px-3 py-2 text-xs text-[#25201C]"
                >
                  <option value="none">None</option>
                  <option value="possible">Possible (1st candidate)</option>
                  <option value="confirmed">Confirmed (2+ tasks)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="t2-bkt" className="flex items-center justify-between text-[11.5px] font-medium text-[#574D44]">
                <span>Incoming Team 2 BKT Mastery</span>
                <span className="font-mono tabular-nums text-[#25201C]">{bktValue.toFixed(2)}</span>
              </label>
              <input
                id="t2-bkt"
                type="range"
                min="0.05"
                max="0.95"
                step="0.01"
                value={bktValue}
                onChange={(e) => setBktValue(Number(e.target.value))}
                className="mt-1 w-full accent-[#1F4060]"
              />
            </div>

            <div>
              <label htmlFor="t2-note" className="block text-[11.5px] font-medium text-[#574D44]">
                Misconception Hypothesis Note (optional)
              </label>
              <input
                id="t2-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={selectedRule?.misconceptionHypothesis ?? 'Describe the hypothesis for the tutor to test…'}
                className="mt-1 w-full rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] px-3 py-2 text-xs text-[#25201C]"
              />
            </div>

            {error && (
              <p className="rounded-md border border-[#E4C3B6] bg-[#F9ECE6] px-3 py-2 text-xs text-[#8E331D]">
                {error}
              </p>
            )}

            {lastEvent && (
              <div className="flex items-start gap-2 rounded-lg border border-[#BDD7CC] bg-[#E6F2EC] px-3.5 py-2.5 text-xs text-[#1B5641]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Handoff applied · {lastEvent.previous_level} → {lastEvent.next_level} ({SCAFFOLDING_META[lastEvent.next_level].label})
                  </p>
                  <p className="mt-0.5">{lastEvent.escalation_reason}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onHandoffApplied(
                        lastEvent.concept_id,
                        `Team 2 flagged ${lastEvent.rule_ids.join(', ')} (${lastEvent.hypothesis_note}). Can you test my understanding with a gentle question first?`
                      );
                      onClose();
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 font-semibold text-[#1F4060] hover:underline"
                  >
                    Open in Tutor to test hypothesis
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={sending}
              className="w-full rounded-lg bg-[#1F4060] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#162E47] disabled:opacity-50"
            >
              {sending ? 'Sending into pipeline…' : 'Send Team 2 Diagnosis to LensCode'}
            </button>
          </form>

          {/* Recent Handoff Log */}
          <div>
            <h3 className="text-xs font-semibold text-[#766B5F]">
              Recent Team 2 → Team 3 Handoff Log ({history.length})
            </h3>
            {history.length === 0 ? (
              <p className="mt-2 text-xs text-[#766B5F]">No handoff events recorded yet for this learner.</p>
            ) : (
              <ul className="mt-2 divide-y divide-[#DDD1BE] rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]">
                {history.map((h) => (
                  <li key={h.id} className="px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#25201C]">
                        <span className="font-mono text-[#1F4060]">{h.id}</span>
                        <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                        {h.concept_id.replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono text-[11px] text-[#574D44]">
                        {h.previous_level} → <strong>{h.next_level}</strong>
                      </span>
                    </div>
                    <p className="mt-1 text-[#574D44]">{h.escalation_reason}</p>
                    <p className="mt-1 font-mono text-[10.5px] text-[#766B5F]">
                      Rules: {h.rule_ids.join(', ') || 'none'} · Evidence: {h.evidence_refs.join(', ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
