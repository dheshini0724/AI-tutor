import { useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, Download, Play, X } from 'lucide-react';
import { api, type FacultyOverviewData } from '../lib/api';
import { EVALUATION_SCENARIOS } from '../lib/curriculum';
import { DIAGNOSIS_META } from '../lib/learningEngine';
import type { DiagnosisState, EvaluationScenario, TutorThresholds } from '../types/contracts';
import { IntegrationPanel } from './IntegrationPanel';

interface FacultyViewProps {
  onSelectLearnerAndView: (studentId: string, view: 'tutor' | 'practice' | 'progress', prompt?: string) => void;
  onRefreshCohort?: () => Promise<void>;
}

export function FacultyView({ onSelectLearnerAndView, onRefreshCohort }: FacultyViewProps) {
  const [data, setData] = useState<FacultyOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [savingFlagId, setSavingFlagId] = useState<string | null>(null);
  const [flagFilter, setFlagFilter] = useState<'all' | 'pending' | 'confirmed' | 'dismissed'>('all');
  const [thresholdDraft, setThresholdDraft] = useState<TutorThresholds | null>(null);
  const [savingThresholds, setSavingThresholds] = useState(false);
  const [thresholdsSavedMsg, setThresholdsSavedMsg] = useState<string | null>(null);

  async function loadOverview(silent = false) {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await api.getFacultyOverview();
      setData(res);
      if (res.thresholds && !silent) setThresholdDraft(res.thresholds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load faculty overview.');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function handleReview(flagId: string, status: 'confirmed' | 'dismissed') {
    setSavingFlagId(flagId);
    try {
      await api.submitFacultyReview({
        flag_id: flagId,
        status,
        note: notes[flagId] ?? '',
      });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save review decision.');
    } finally {
      setSavingFlagId(null);
    }
  }

  async function handleSaveThresholds() {
    if (!thresholdDraft) return;
    setSavingThresholds(true);
    setThresholdsSavedMsg(null);
    try {
      await api.updateThresholds(thresholdDraft);
      await loadOverview();
      setThresholdsSavedMsg('Thresholds saved and attention flags recomputed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update thresholds.');
    } finally {
      setSavingThresholds(false);
    }
  }

  async function handleResetThresholds() {
    setSavingThresholds(true);
    setThresholdsSavedMsg(null);
    try {
      await api.resetThresholds();
      await loadOverview();
      setThresholdsSavedMsg('Reset to LensCode default thresholds.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset thresholds.');
    } finally {
      setSavingThresholds(false);
    }
  }

  function handleRunScenario(sc: EvaluationScenario) {
    if (sc.linkedView === 'faculty') return;
    onSelectLearnerAndView(
      sc.targetPersonaId,
      sc.linkedView,
      sc.linkedView === 'tutor' ? sc.prompt : undefined
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1360px] px-6 py-12 text-sm text-[#766B5F]">
        Loading faculty cohort overview…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-[1360px] px-6 py-12">
        <p className="rounded-lg border border-[#E4C3B6] bg-[#F9ECE6] px-4 py-3 text-xs text-[#8E331D]">
          {error ?? 'No faculty data available.'}
        </p>
      </div>
    );
  }

  const visibleFlags = data.attention_flags.filter(
    (f) => flagFilter === 'all' || f.review_status === flagFilter
  );

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8 space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#DDD1BE] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#766B5F]">
            Faculty Console · Cohort WMAD-2026-A
            <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
            {data.total_logged_turns} logged turns · {data.total_attempts} detailed attempt logs
          </p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-tight text-[#25201C]">
            Cohort overview & attention flags
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            api.downloadFacultyCsv().catch((err) => {
              setError(err instanceof Error ? err.message : 'Could not download cohort CSV.');
            });
          }}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-4 py-2 text-xs font-medium text-[#25201C] transition-colors hover:bg-[#ECE3D3]"
        >
          <Download className="h-3.5 w-3.5" />
          Export Pseudonymous CSV
        </button>
      </div>

      {/* Cohort Overview Table */}
      <section className="overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]">
        <div className="border-b border-[#DDD1BE] px-6 py-4">
          <h2 className="text-sm font-semibold text-[#25201C]">Cohort Mastery & Support Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DDD1BE] bg-[#F3ECE0] text-[#766B5F]">
              <tr>
                <th className="px-6 py-3 font-medium">Learner</th>
                <th className="px-4 py-3 font-medium">Diagnosis</th>
                <th className="px-4 py-3 font-medium text-right">BKT</th>
                <th className="px-4 py-3 font-medium text-right">Independent</th>
                <th className="px-4 py-3 font-medium">Level</th>
                <th className="px-4 py-3 font-medium text-right">Attempts / Hints</th>
                <th className="px-4 py-3 font-medium text-right">Flags</th>
                <th className="px-6 py-3 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD1BE]">
              {data.cohort.map((row) => {
                const diag = DIAGNOSIS_META[row.diagnosis_state as DiagnosisState] ?? DIAGNOSIS_META.NOT_ENOUGH_EVIDENCE;
                return (
                  <tr key={row.student_id} className="hover:bg-[#F7F1E5]">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-[#25201C]">{row.display_name}</p>
                      <p className="font-mono text-[11px] text-[#766B5F]">
                        {row.pseudonym} · {row.proficiency_level}
                      </p>
                    </td>
                    <td
                      className={`px-4 py-3.5 font-medium ${
                        diag.tone === 'sage'
                          ? 'text-[#216B51]'
                          : diag.tone === 'rust'
                            ? 'text-[#B5482D]'
                            : diag.tone === 'ochre'
                              ? 'text-[#A96B10]'
                              : 'text-[#574D44]'
                      }`}
                    >
                      {diag.label}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {row.active_bkt.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {row.independent_bkt.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#1F4060]">
                      {row.scaffolding_level}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#574D44]">
                      {row.total_attempts} / {row.hints_used}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono tabular-nums font-semibold ${
                        row.flag_count > 0 ? 'text-[#B5482D]' : 'text-[#766B5F]'
                      }`}
                    >
                      {row.flag_count}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectLearnerAndView(row.student_id, 'progress')}
                        className="font-medium text-[#1F4060] hover:underline"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Attention Flags & Review Workflow */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD1BE] px-6 py-4">
            <h2 className="text-sm font-semibold text-[#25201C]">
              Rule-Based Attention Flags ({visibleFlags.length})
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-[#E6DCC9] p-0.5">
              {(['all', 'pending', 'confirmed', 'dismissed'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFlagFilter(f)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                    flagFilter === f ? 'bg-[#FFFBF4] text-[#25201C] shadow-sm' : 'text-[#574D44]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#DDD1BE]">
            {visibleFlags.length === 0 ? (
              <p className="px-6 py-8 text-center text-xs text-[#766B5F]">
                No attention flags match the selected filter.
              </p>
            ) : (
              visibleFlags.map((flag) => (
                <div key={flag.id} className="space-y-2.5 px-6 py-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#25201C]">{flag.label}</span>
                      <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                      <span className="font-medium text-[#574D44]">{flag.student_name}</span>
                      <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] text-[#766B5F]">
                        {flag.severity} priority
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-semibold capitalize ${
                        flag.review_status === 'confirmed'
                          ? 'text-[#B5482D]'
                          : flag.review_status === 'dismissed'
                            ? 'text-[#766B5F]'
                            : 'text-[#A96B10]'
                      }`}
                    >
                      {flag.review_status}
                    </span>
                  </div>

                  <p className="text-[#3E362F] leading-relaxed">{flag.reason}</p>
                  <p className="font-mono text-[11px] text-[#766B5F]">
                    Linked evidence: {flag.evidence_refs.join(', ') || 'None'}
                  </p>

                  {flag.review_status !== 'pending' && flag.reviewer_note && (
                    <p className="rounded-md bg-[#ECE3D3] px-3 py-1.5 text-[11.5px] text-[#3E362F]">
                      Faculty note: {flag.reviewer_note}
                    </p>
                  )}

                  <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                    <label htmlFor={`note-${flag.id}`} className="sr-only">
                      Reviewer note for {flag.label}
                    </label>
                    <input
                      id={`note-${flag.id}`}
                      type="text"
                      placeholder="Add optional faculty review note…"
                      value={notes[flag.id] ?? flag.reviewer_note}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [flag.id]: e.target.value }))}
                      className="flex-1 rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-3 py-1.5 text-xs text-[#25201C]"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={savingFlagId === flag.id}
                        onClick={() => handleReview(flag.id, 'confirmed')}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[#1F4060] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#162E47] disabled:opacity-50"
                      >
                        <Check className="h-3 w-3" />
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={savingFlagId === flag.id}
                        onClick={() => handleReview(flag.id, 'dismissed')}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#DDD1BE] bg-[#FFFBF4] px-3 py-1.5 text-[11px] font-medium text-[#574D44] hover:bg-[#ECE3D3] disabled:opacity-50"
                      >
                        <X className="h-3 w-3" />
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Most Triggered Diagnostic Rules */}
        <section className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold text-[#25201C]">Frequent Diagnostic Hits</h2>
          <p className="mt-1 text-xs text-[#766B5F]">
            Rules triggered across graded cohort attempts.
          </p>
          {data.top_rules.length === 0 ? (
            <p className="mt-6 text-xs text-[#766B5F]">No failed rule hits logged yet.</p>
          ) : (
            <div className="mt-4 h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.top_rules} margin={{ top: 5, right: 8, left: -24, bottom: 20 }}>
                  <XAxis
                    dataKey="ruleId"
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    tick={{ fontSize: 10, fill: '#574D44' }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10.5, fill: '#766B5F' }} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #E2E5EC', fontSize: 12 }} />
                  <Bar dataKey="count" fill="#B5482D" radius={[4, 4, 0, 0]} barSize={22} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Team 3 Evaluation Scenarios T1–T8 */}
      <section className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] overflow-hidden">
        <div className="border-b border-[#DDD1BE] px-6 py-4">
          <h2 className="text-sm font-semibold text-[#25201C]">
            Team 3 Acceptance Test Scenarios (T1–T8)
          </h2>
          <p className="mt-0.5 text-xs text-[#766B5F]">
            Launch scripted scenarios directly into the matching learner profile and workspace.
          </p>
        </div>
        <div className="grid grid-cols-1 divide-y divide-[#DDD1BE] md:grid-cols-2 md:divide-y-0 md:gap-px md:bg-[#DDD1BE]">
          {EVALUATION_SCENARIOS.map((sc) => (
            <div key={sc.id} className="flex flex-col justify-between bg-[#FFFBF4] p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#25201C]">
                    <span className="mr-2 font-mono text-[#1F4060]">{sc.id}</span>
                    {sc.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#766B5F]">{sc.targetPersonaId}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#574D44]">
                  {sc.expectedResult}
                </p>
              </div>
              {sc.linkedView !== 'faculty' && (
                <button
                  type="button"
                  onClick={() => handleRunScenario(sc)}
                  className="mt-3 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#1F4060] hover:underline"
                >
                  <Play className="h-3 w-3" />
                  Launch in {sc.linkedView}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
      {/* LensCode §4 Configurable Thresholds (no code changes needed) */}
      {thresholdDraft && (
        <section className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#25201C]">
                Configurable Attention & Learning Thresholds
              </h2>
              <p className="mt-0.5 text-xs text-[#766B5F]">
                Faculty can tune LensCode rules at runtime without code edits.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingThresholds}
                onClick={handleResetThresholds}
                className="rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-3 py-1.5 text-xs font-medium text-[#574D44] hover:bg-[#ECE3D3] disabled:opacity-50"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                disabled={savingThresholds}
                onClick={handleSaveThresholds}
                className="rounded-lg bg-[#1F4060] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#162E47] disabled:opacity-50"
              >
                {savingThresholds ? 'Saving…' : 'Apply Thresholds'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div>
              <label htmlFor="th-stuck" className="flex justify-between font-medium text-[#574D44]">
                <span>Stuck mastery ceiling</span>
                <span className="font-mono tabular-nums text-[#25201C]">
                  {thresholdDraft.stuck_mastery_ceiling.toFixed(2)}
                </span>
              </label>
              <input
                id="th-stuck"
                type="range"
                min="0.15"
                max="0.7"
                step="0.05"
                value={thresholdDraft.stuck_mastery_ceiling}
                onChange={(e) =>
                  setThresholdDraft({ ...thresholdDraft, stuck_mastery_ceiling: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#1F4060]"
              />
            </div>

            <div>
              <label htmlFor="th-attempts" className="flex justify-between font-medium text-[#574D44]">
                <span>Stuck min attempts</span>
                <span className="font-mono tabular-nums text-[#25201C]">
                  {thresholdDraft.stuck_min_attempts}
                </span>
              </label>
              <input
                id="th-attempts"
                type="range"
                min="2"
                max="10"
                step="1"
                value={thresholdDraft.stuck_min_attempts}
                onChange={(e) =>
                  setThresholdDraft({ ...thresholdDraft, stuck_min_attempts: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#1F4060]"
              />
            </div>

            <div>
              <label htmlFor="th-hints" className="flex justify-between font-medium text-[#574D44]">
                <span>Heavy hint ratio</span>
                <span className="font-mono tabular-nums text-[#25201C]">
                  {Math.round(thresholdDraft.hint_dependence_ratio * 100)}%
                </span>
              </label>
              <input
                id="th-hints"
                type="range"
                min="0.3"
                max="0.95"
                step="0.05"
                value={thresholdDraft.hint_dependence_ratio}
                onChange={(e) =>
                  setThresholdDraft({ ...thresholdDraft, hint_dependence_ratio: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#1F4060]"
              />
            </div>

            <div>
              <label htmlFor="th-days" className="flex justify-between font-medium text-[#574D44]">
                <span>Disengagement days</span>
                <span className="font-mono tabular-nums text-[#25201C]">
                  {thresholdDraft.disengagement_days}d
                </span>
              </label>
              <input
                id="th-days"
                type="range"
                min="3"
                max="21"
                step="1"
                value={thresholdDraft.disengagement_days}
                onChange={(e) =>
                  setThresholdDraft({ ...thresholdDraft, disengagement_days: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#1F4060]"
              />
            </div>
          </div>

          {thresholdsSavedMsg && (
            <p className="mt-3 text-xs font-medium text-[#216B51]">{thresholdsSavedMsg}</p>
          )}
        </section>
      )}

      {/* Team 1 & Team 2 Swappable Adapter Layer & Contract Docs */}
      <IntegrationPanel
        onLearnerSynced={async () => {
          await loadOverview(true);
          await onRefreshCohort?.();
        }}
      />
    </div>
  );
}

