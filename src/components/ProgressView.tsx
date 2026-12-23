import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LearnerReportData } from '../lib/api';
import { CONCEPTS } from '../lib/curriculum';
import { DIAGNOSIS_META, SCAFFOLDING_META } from '../lib/learningEngine';

interface ProgressViewProps {
  report: LearnerReportData;
  onOpenConceptTutor: (conceptId: string) => void;
  onAddressGap?: (conceptId: string, prompt: string) => void;
}

export function ProgressView({ report, onOpenConceptTutor, onAddressGap }: ProgressViewProps) {
  const activeMs = report.mastery_map[report.profile.active_concept_id];
  const chartData = [
    { label: 'Start', bkt: 0.2, exp: 0.2 },
    ...(activeMs?.history ?? []).map((h) => ({
      label: h.label,
      bkt: h.bkt_after,
      exp: h.exp_after,
    })),
  ];

  const coreAndActiveConcepts = CONCEPTS.filter((c) => {
    const ms = report.mastery_map[c.id];
    return c.tier !== 'extended' || (ms?.total_attempts ?? 0) > 0;
  });

  const totalAttempts = Object.values(report.mastery_map).reduce((s, m) => s + m.total_attempts, 0);
  const independentWins = Object.values(report.mastery_map).reduce((s, m) => s + m.independent_correct, 0);
  const assistedWins = Object.values(report.mastery_map).reduce((s, m) => s + m.assisted_correct, 0);
  const totalHints = Object.values(report.mastery_map).reduce((s, m) => s + m.recent_hints_used, 0);

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8 space-y-8">
      <div className="border-b border-[#DDD1BE] pb-5">
        <p className="text-xs font-medium text-[#766B5F]">
          My Progress · {report.profile.display_name} ({report.profile.pseudonym})
        </p>
        <h1 className="mt-1 font-display text-[28px] font-semibold tracking-tight text-[#25201C]">
          Mastery trajectory & session history
        </h1>
      </div>

      {/* Warm Tinted KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-[#C7D4E2] bg-[#E9EFF5] p-5">
          <p className="text-xs font-medium text-[#355577]">Active BKT Mastery</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1F4060] tabular-nums">
            {(activeMs?.bkt_mastery ?? 0.2).toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-[#4E6B8A]">Target 0.85 for STRONG</p>
        </div>
        <div className="rounded-xl border border-[#BDD7CC] bg-[#E6F2EC] p-5">
          <p className="text-xs font-medium text-[#2A624D]">Independent Wins</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#216B51] tabular-nums">
            {independentWins}
          </p>
          <p className="mt-1 text-[11px] text-[#3E7660]">Zero hints used</p>
        </div>
        <div className="rounded-xl border border-[#E7CFA0] bg-[#FBF1DC] p-5">
          <p className="text-xs font-medium text-[#7E4E0B]">Assisted Wins</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#A96B10] tabular-nums">
            {assistedWins}
          </p>
          <p className="mt-1 text-[11px] text-[#8E6220]">Tracked separately</p>
        </div>
        <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5">
          <p className="text-xs font-medium text-[#766B5F]">Total Attempts / Hints</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#25201C] tabular-nums">
            {totalAttempts} / {totalHints}
          </p>
          <p className="mt-1 text-[11px] text-[#766B5F]">Across all concepts</p>
        </div>
      </div>

      {/* Mastery Curve Chart */}
      <section className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#25201C]">
              BKT vs hint-penalized mastery curve
            </h2>
            <p className="text-xs text-[#766B5F]">
              Comparing Team 2 Bayesian Knowledge Tracing against Team 3 exponential mastery (α = 0.30) on {report.profile.active_concept_id.replace(/_/g, ' ')}.
            </p>
          </div>
          <span className="text-[11px] text-[#766B5F]">is_calibrated = false (heuristic defaults)</span>
        </div>

        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E5EC" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#766B5F' }} />
              <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#766B5F' }} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #E2E5EC', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine
                y={0.85}
                stroke="#216B51"
                strokeDasharray="4 4"
                label={{ value: 'Mastered 0.85', position: 'insideTopRight', fill: '#216B51', fontSize: 11 }}
              />
              <Line
                type="monotone"
                dataKey="bkt"
                name="BKT mastery (Team 2)"
                stroke="#1F4060"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#1F4060' }}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="exp"
                name="Hint-penalized mastery (Team 3)"
                stroke="#B5482D"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={{ r: 3.5, fill: '#B5482D' }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Team 2 Knowledge-Gap Report (Prioritized, Tandem PDF p.3) */}
      <section className="overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#DDD1BE] px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#25201C]">
              Team 2 Knowledge-Gap Report (Prioritized)
            </h2>
            <p className="mt-0.5 text-xs text-[#766B5F]">
              Findings linked to evidence attempts with trend and honest confidence (low or moderate, never a made-up percentage).
            </p>
          </div>
          <span className="text-[11px] font-mono text-[#766B5F]">
            {report.gaps.filter((g) => g.status === 'open').length} open · {report.gaps.length} total
          </span>
        </div>
        {report.gaps.length === 0 ? (
          <p className="px-6 py-5 text-xs text-[#766B5F]">
            No open knowledge gaps or misconceptions reported by Team 2 for this learner yet.
          </p>
        ) : (
          <div className="divide-y divide-[#DDD1BE]">
            {[...report.gaps]
              .sort((a, b) => a.priority - b.priority)
              .map((gap) => {
                const conceptTitle =
                  CONCEPTS.find((c) => c.id === gap.concept_id)?.title ??
                  gap.concept_id.replace(/_/g, ' ');
                const diag = DIAGNOSIS_META[gap.diagnosis_state];
                return (
                  <div key={`${gap.concept_id}-${gap.priority}`} className="px-6 py-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-[#1F4060]">P{gap.priority}</span>
                        <span className="font-semibold text-[#25201C]">{conceptTitle}</span>
                        <span className="text-[#C9B9A0]" aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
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
                        </span>
                        <span className="text-[#C9B9A0]" aria-hidden="true">·</span>
                        <span className="text-[#766B5F]">
                          Trend: {gap.trend} · Confidence: {gap.confidence}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const prompt = `Team 2 Knowledge-Gap Report (P${gap.priority}) flagged ${gap.rule_ids.join(', ') || gap.diagnosis_state}: "${gap.hypothesis_note}". Can you test my understanding with a short question first?`;
                          if (onAddressGap) {
                            onAddressGap(gap.concept_id, prompt);
                          } else {
                            onOpenConceptTutor(gap.concept_id);
                          }
                        }}
                        className="whitespace-nowrap font-medium text-[#1F4060] hover:underline"
                      >
                        Address in LensCode Tutor →
                      </button>
                    </div>
                    <p className="mt-1.5 text-[#3E362F] leading-relaxed">{gap.hypothesis_note}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#766B5F]">
                      Rules: {gap.rule_ids.join(', ') || 'none'} · Misconception: {gap.misconception_indicator} · Evidence: {gap.evidence.join(', ')}
                    </p>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      {/* Concept Mastery Table */}
      <section className="overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]">
        <div className="border-b border-[#DDD1BE] px-6 py-4">
          <h2 className="text-sm font-semibold text-[#25201C]">Core Concept Status</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DDD1BE] bg-[#F3ECE0] text-[#766B5F]">
              <tr>
                <th className="px-6 py-3 font-medium">Concept</th>
                <th className="px-4 py-3 font-medium">Diagnosis State</th>
                <th className="px-4 py-3 font-medium text-right">BKT</th>
                <th className="px-4 py-3 font-medium text-right">Independent</th>
                <th className="px-4 py-3 font-medium">Support Level</th>
                <th className="px-4 py-3 font-medium text-right">Attempts</th>
                <th className="px-6 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD1BE]">
              {coreAndActiveConcepts.map((c) => {
                const ms = report.mastery_map[c.id];
                const diag = DIAGNOSIS_META[ms?.diagnosis_state ?? 'NOT_ENOUGH_EVIDENCE'];
                const scaff = SCAFFOLDING_META[ms?.scaffolding_level ?? 'L0'];
                return (
                  <tr key={c.id} className="hover:bg-[#F7F1E5]">
                    <td className="px-6 py-3.5 font-medium text-[#25201C]">
                      {c.moduleCode} · {c.title}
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
                      {(ms?.bkt_mastery ?? 0.2).toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {(ms?.independent_mastery ?? 0.2).toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-[#574D44]">
                      <span className="font-mono font-medium text-[#1F4060]">
                        {ms?.scaffolding_level ?? 'L0'}
                      </span>{' '}
                      · {scaff.label}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#574D44]">
                      {ms?.total_attempts ?? 0}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenConceptTutor(c.id)}
                        className="font-medium text-[#1F4060] hover:underline"
                      >
                        Study
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* LensCode §5.4 Spaced Retention Reviews */}
      {(report.spaced_reviews?.length ?? 0) > 0 && (
        <section className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-6">
          <h2 className="text-sm font-semibold text-[#25201C]">Spaced Mixed Review Queue (L0 / S0)</h2>
          <p className="mt-1 text-xs text-[#766B5F]">
            Short retention checks scheduled a few days after a concept reaches independent mastery.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {report.spaced_reviews!.map((sr) => (
              <div key={sr.id} className="rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] p-4 text-xs">
                <p className="font-semibold text-[#216B51]">{sr.concept_title}</p>
                <p className="mt-0.5 text-[11px] text-[#766B5F]">{sr.due_label}</p>
                <p className="mt-2 text-[#3E362F] leading-relaxed">{sr.prompt}</p>
                <button
                  type="button"
                  onClick={() => onOpenConceptTutor(sr.concept_id)}
                  className="mt-3 font-medium text-[#1F4060] hover:underline"
                >
                  Open review in Tutor →
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* LensCode §5.5 Complete Event & Handoff Log */}
      <section className="overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]">
        <div className="border-b border-[#DDD1BE] px-6 py-4">
          <h2 className="text-sm font-semibold text-[#25201C]">
            Recorded Interaction, Attempt & Pipeline Event Log
          </h2>
          <p className="mt-0.5 text-xs text-[#766B5F]">
            Every tutor reply, feedback rating, graded attempt, and Team 2 misconception handoff stored with pseudonymised ID {report.profile.pseudonym}.
          </p>
        </div>
        <div className="max-h-[300px] overflow-y-auto divide-y divide-[#DDD1BE]">
          {[
            ...(report.handoff_events ?? []).map((h) => ({
              id: h.id,
              kind: 'Team 2 Handoff',
              concept: h.concept_id,
              detail: `${h.previous_level} → ${h.next_level} · ${h.rule_ids.join(', ') || h.diagnosis_state}`,
              time: h.timestamp,
            })),
            ...report.attempts.map((a) => ({
              id: a.id,
              kind: a.passed ? 'Practice Passed' : 'Practice Failed',
              concept: a.concept_id,
              detail: `BKT ${a.bkt_before.toFixed(2)} → ${a.bkt_after.toFixed(2)} · ${a.assisted ? `Assisted (${a.hints_used}h)` : 'Independent'}`,
              time: a.timestamp,
            })),
            ...report.messages
              .filter((m) => m.role === 'tutor')
              .map((m) => ({
                id: m.id,
                kind: `Tutor (${m.scaffolding_level})`,
                concept: m.concept_id,
                detail: `${m.source_mode === 'gemini' ? 'Live Gemini' : 'Offline template'}${m.guard_triggered ? ' · Guard active' : ''}${m.rating ? ` · Rated ${m.rating}` : ''}`,
                time: m.timestamp,
              })),
          ]
            .sort((a, b) => b.time.localeCompare(a.time))
            .map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-[#1F4060]">{ev.id}</span>
                  <span className="font-medium text-[#25201C]">{ev.kind}</span>
                  <span className="text-[#C9B9A0]" aria-hidden="true">·</span>
                  <span className="text-[#574D44]">{ev.detail}</span>
                </div>
                <span className="font-mono text-[11px] text-[#766B5F] tabular-nums">
                  {ev.concept.replace(/_/g, ' ')} · {ev.time.slice(0, 10)}
                </span>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}

