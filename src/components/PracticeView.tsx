import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Tablet,
  XCircle,
} from 'lucide-react';
import { api, type LearnerReportData } from '../lib/api';
import { EXERCISES } from '../lib/curriculum';
import { DIAGNOSIS_META, SCAFFOLDING_META } from '../lib/learningEngine';
import type { CodingExercise, DiagnosisState, ScaffoldingLevel } from '../types/contracts';

interface PracticeViewProps {
  report: LearnerReportData;
  initialConceptId?: string;
  onRefreshReport: () => Promise<void>;
  onAskTutor: (conceptId: string, prompt: string) => void;
}

const HINT_STEPS: ScaffoldingLevel[] = ['L1', 'L2', 'L3', 'L4', 'L5'];

function buildSandboxedHtml(exercise: CodingExercise, code: string): string {
  const safeCode = code.replace(/<\/script>/gi, '<\\/script>');
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';" />`;
  const baseStyle = `<style>body{font-family:system-ui,-apple-system,sans-serif;padding:16px;margin:0;color:#25201C;font-size:14px;background:#fff}form{display:flex;flex-direction:column;gap:8px;max-width:340px}input{padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:14px}button{padding:8px 14px;background:#1F4060;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:500}.btn{display:inline-block;padding:8px 14px;background:#e2e8f0;border-radius:6px}#error,#status,#banner{margin-top:8px;font-size:13px;color:#B5482D;min-height:18px}.navbar{border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc}</style>`;

  if (exercise.language === 'HTML') {
    return `<!doctype html><html><head>${csp}${baseStyle}</head><body>${safeCode}</body></html>`;
  }
  if (exercise.language === 'CSS') {
    return `<!doctype html><html><head>${csp}${baseStyle}<style>${safeCode}</style></head><body><nav class="navbar"><strong>LensCode</strong><div><a href="#home">Home</a> <a href="#docs">Lessons</a> <a href="#lab">Practice</a></div></nav></body></html>`;
  }
  if (exercise.language === 'SQL') {
    return `<!doctype html><html><head>${csp}${baseStyle}</head><body><p style="color:#766B5F;font-size:12px;">Read-only SQL preview (sample students table):</p><table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:8px"><thead><tr style="border-bottom:1px solid #cbd5e1;text-align:left"><th>name</th><th>score</th></tr></thead><tbody><tr><td>Priya</td><td>94</td></tr><tr><td>Karthik</td><td>88</td></tr><tr><td>Ananya</td><td>72</td></tr><tr><td>Vikram</td><td>81</td></tr></tbody></table><pre style="margin-top:12px;padding:8px;background:#f1f5f9;border-radius:6px;font-size:11px;white-space:pre-wrap">${safeCode.replace(/</g, '&lt;')}</pre></body></html>`;
  }
  if (exercise.id === 'ex-form-val') {
    return `<!doctype html><html><head>${csp}${baseStyle}</head><body><form id="signup-form" novalidate><label for="email">Email</label><input id="email" type="email" placeholder="you@example.com" /><button type="submit">Create account</button><div id="error" role="alert"></div></form><script>try{${safeCode}}catch(e){document.getElementById('error').textContent='Runtime error: '+e.message}</script></body></html>`;
  }
  if (exercise.id === 'ex-form-phone-transfer') {
    return `<!doctype html><html><head>${csp}${baseStyle}</head><body><form id="phone-form" novalidate><label for="phone">Phone (10 digits)</label><input id="phone" placeholder="9876543210" /><button type="submit">Verify phone</button><div id="status" role="alert"></div></form><script>try{${safeCode}}catch(e){document.getElementById('status').textContent='Runtime error: '+e.message}</script></body></html>`;
  }
  if (exercise.id === 'ex-dom-banner') {
    return `<!doctype html><html><head>${csp}${baseStyle}</head><body><div id="banner" style="padding:10px;border-radius:6px;background:#f1f5f9;color:#25201C">Banner ready</div><button id="trig" style="margin-top:10px">Test showBanner()</button><script>try{${safeCode};document.getElementById('trig').addEventListener('click',()=>{if(typeof showBanner==='function')showBanner('Updated safely <test>');});}catch(e){document.getElementById('banner').textContent='Runtime error: '+e.message}</script></body></html>`;
  }
  return `<!doctype html><html><head>${csp}${baseStyle}</head><body><div id="out" style="font-family:monospace;font-size:13px"></div><script>try{${safeCode};const out=document.getElementById('out');if(typeof calculateCartTotal==='function'){const res=calculateCartTotal([{price:120,qty:2},{price:50,qty:1}]);out.textContent='calculateCartTotal([{120,2},{50,1}]) => '+String(res);}}catch(e){document.getElementById('out').textContent='Error: '+e.message}</script></body></html>`;
}

export function PracticeView({
  report,
  initialConceptId,
  onRefreshReport,
  onAskTutor,
}: PracticeViewProps) {
  const defaultEx =
    EXERCISES.find((e) => e.conceptId === initialConceptId) ?? EXERCISES[0];
  const [exerciseId, setExerciseId] = useState(defaultEx.id);
  const exercise = EXERCISES.find((e) => e.id === exerciseId) ?? EXERCISES[0];

  const [code, setCode] = useState(exercise.starterCode);
  const [revealedHints, setRevealedHints] = useState<number>(0); // 0 = L0, 1..5 = L1..L5
  const [solutionRevealed, setSolutionRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previewWidth, setPreviewWidth] = useState<'phone' | 'tablet' | 'desktop'>('desktop');
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    passed: boolean;
    matchedRules: string[];
    failedChecks: Array<{ id: string; label: string; ruleId: string; feedback: string }>;
    passedChecks: Array<{ id: string; label: string }>;
    feedbackSummary: string;
    bktBefore: number;
    bktAfter: number;
    diagnosisAfter: DiagnosisState;
    scaffoldingAfter: ScaffoldingLevel;
    assisted: boolean;
    outcomeScore: number;
  } | null>(null);

  useEffect(() => {
    setCode(exercise.starterCode);
    setRevealedHints(0);
    setSolutionRevealed(false);
    setLastResult(null);
    setError(null);
  }, [exercise.id, exercise.starterCode]);

  const conceptMs = report.mastery_map[exercise.conceptId];
  const l5Unlocked =
    (conceptMs?.bkt_mastery ?? 0.2) < 0.4 && (conceptMs?.consecutive_failures ?? 0) >= 4;

  const sandboxSrcDoc = useMemo(() => buildSandboxedHtml(exercise, code), [exercise, code]);

  async function handleRunAndSubmit() {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.submitAttempt({
        student_id: report.profile.student_id,
        exercise_id: exercise.id,
        code,
        hints_used: revealedHints,
        solution_revealed: solutionRevealed,
      });
      setLastResult({
        ...res.evaluation,
        bktBefore: res.attempt.bkt_before,
        bktAfter: res.attempt.bkt_after,
        diagnosisAfter: res.attempt.diagnosis_after,
        scaffoldingAfter: res.attempt.scaffolding_after,
        assisted: res.attempt.assisted,
        outcomeScore: res.attempt.outcome_score,
      });
      await onRefreshReport();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleNextHint() {
    const maxStep = l5Unlocked || revealedHints >= 4 ? 5 : 4;
    if (revealedHints < maxStep) {
      const next = revealedHints + 1;
      setRevealedHints(next);
      if (next === 5) {
        setSolutionRevealed(true);
      }
    }
  }

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 border-b border-[#DDD1BE] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-[#766B5F]">
            Practice Studio
            <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
            {report.profile.display_name} ({report.profile.student_id})
            <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
            {exercise.language} · {exercise.checkerLabel}
          </p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-tight text-[#25201C]">
            {exercise.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="exercise-select" className="sr-only">
            Choose coding exercise
          </label>
          <select
            id="exercise-select"
            value={exerciseId}
            onChange={(e) => setExerciseId(e.target.value)}
            className="rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-3 py-2 text-xs font-medium text-[#25201C]"
          >
            {EXERCISES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title} ({ex.language})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setCode(exercise.starterCode);
              setLastResult(null);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-3 py-2 text-xs font-medium text-[#574D44] hover:bg-[#ECE3D3]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Code
          </button>

          <button
            type="button"
            onClick={handleRunAndSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1F4060] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#162E47] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {submitting ? 'Checking…' : 'Check & Submit'}
          </button>
        </div>
      </div>

      {/* Prompt Strip */}
      <div className="mb-6 rounded-xl border border-[#E4D4B4] bg-[#FBF4E4] px-5 py-4">
        <p className="text-sm leading-relaxed text-[#25201C]">{exercise.prompt}</p>
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6B5D4D]">
          {exercise.expectedBehavior.map((b, i) => (
            <span key={i}>
              {i + 1}. {b}
            </span>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-[#E4C3B6] bg-[#F9ECE6] px-4 py-3 text-xs text-[#8E331D]">
          {error}
        </div>
      )}

      {/* Split IDE & Preview Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Code Editor & Diagnostics */}
        <div className="space-y-5 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]">
            <div className="flex items-center justify-between border-b border-[#DDD1BE] bg-[#F3ECE0] px-4 py-2.5 text-xs text-[#766B5F]">
              <span className="font-mono">{exercise.id}</span>
              <span className="tabular-nums">
                {revealedHints === 0
                  ? 'Independent mode (0 hints)'
                  : `Assisted (${revealedHints} hint${revealedHints > 1 ? 's' : ''} used)`}
              </span>
            </div>
            <label htmlFor="code-editor" className="sr-only">
              Code editor
            </label>
            <textarea
              id="code-editor"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              rows={13}
              className="w-full resize-y bg-[#FBF7EF] p-4 font-mono text-[13px] leading-relaxed text-[#25201C] focus:outline-none"
            />
          </div>

          {/* Grader & BKT Feedback Output */}
          {lastResult && (
            <section
              className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5"
              aria-label="Diagnostic grading result"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {lastResult.passed ? (
                    <CheckCircle2 className="h-4 w-4 text-[#216B51]" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[#B5482D]" />
                  )}
                  <h2
                    className={`text-sm font-semibold ${
                      lastResult.passed ? 'text-[#216B51]' : 'text-[#B5482D]'
                    }`}
                  >
                    {lastResult.passed ? 'Checks passed' : 'Needs revision'}
                  </h2>
                  <span className="text-xs text-[#766B5F]">
                    · {lastResult.assisted ? 'Assisted attempt' : 'Independent attempt'}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#574D44] tabular-nums">
                  BKT {lastResult.bktBefore.toFixed(2)} → <strong>{lastResult.bktAfter.toFixed(2)}</strong>
                  <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                  Outcome {lastResult.outcomeScore.toFixed(1)}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#574D44]">
                {lastResult.feedbackSummary}
              </p>

              <p className="mt-2 text-xs text-[#766B5F]">
                Updated state: <strong className="text-[#25201C]">{DIAGNOSIS_META[lastResult.diagnosisAfter].label}</strong>
                <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                Next support level: <strong className="font-mono text-[#1F4060]">{lastResult.scaffoldingAfter}</strong> ({SCAFFOLDING_META[lastResult.scaffoldingAfter].label})
              </p>

              {lastResult.failedChecks.length > 0 && (
                <ul className="mt-3.5 divide-y divide-[#DDD1BE] border-t border-[#DDD1BE]">
                  {lastResult.failedChecks.map((fc) => (
                    <li key={fc.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#25201C]">{fc.label}</span>
                        <span className="font-mono text-[11px] text-[#B5482D]">{fc.ruleId}</span>
                      </div>
                      <p className="mt-0.5 text-[#766B5F]">{fc.feedback}</p>
                    </li>
                  ))}
                </ul>
              )}

              {!lastResult.passed && (
                <button
                  type="button"
                  onClick={() =>
                    onAskTutor(
                      exercise.conceptId,
                      `My submission for "${exercise.title}" failed rules ${lastResult.matchedRules.join(', ')}. Can you guide me through the main fix without revealing the full answer?`
                    )
                  }
                  className="mt-3.5 text-xs font-medium text-[#1F4060] hover:underline"
                >
                  Discuss these diagnostic findings with the AI Tutor →
                </button>
              )}
            </section>
          )}
        </div>

        {/* Right: Sandboxed Live Preview & Hint Ladder */}
        <div className="space-y-5 lg:col-span-5">
          {/* Live Sandboxed Preview (Tandem p.3 & p.8: allow-scripts only, strict CSP) */}
          <div className="overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]">
            <div className="flex items-center justify-between border-b border-[#DDD1BE] bg-[#F3ECE0] px-4 py-2">
              <span className="text-xs font-medium text-[#574D44]">Sandboxed preview</span>
              <div className="flex items-center gap-1" role="group" aria-label="Preview viewport width">
                <button
                  type="button"
                  onClick={() => setPreviewWidth('phone')}
                  aria-label="Phone width 375px"
                  className={`rounded p-1.5 ${previewWidth === 'phone' ? 'bg-[#FFFBF4] text-[#25201C] shadow-sm' : 'text-[#766B5F]'}`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewWidth('tablet')}
                  aria-label="Tablet width 768px"
                  className={`rounded p-1.5 ${previewWidth === 'tablet' ? 'bg-[#FFFBF4] text-[#25201C] shadow-sm' : 'text-[#766B5F]'}`}
                >
                  <Tablet className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewWidth('desktop')}
                  aria-label="Desktop full width"
                  className={`rounded p-1.5 ${previewWidth === 'desktop' ? 'bg-[#FFFBF4] text-[#25201C] shadow-sm' : 'text-[#766B5F]'}`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex justify-center bg-[#ECE3D3] p-3">
              <iframe
                title="Sandboxed exercise preview"
                sandbox="allow-scripts"
                srcDoc={sandboxSrcDoc}
                style={{
                  width: previewWidth === 'phone' ? '375px' : previewWidth === 'tablet' ? '768px' : '100%',
                  maxWidth: '100%',
                  height: '220px',
                }}
                className="rounded-md border border-[#DDD1BE] bg-[#FFFBF4] transition-all duration-150"
              />
            </div>
          </div>

          {/* Progressive Hint Ladder (L1 -> L5) */}
          <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Lightbulb className="h-4 w-4 text-[#A96B10]" />
                <h2 className="text-xs font-semibold text-[#25201C]">Progressive Hint Ladder</h2>
              </div>
              <button
                type="button"
                onClick={handleNextHint}
                disabled={revealedHints >= 5}
                className="whitespace-nowrap rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-3 py-1.5 text-xs font-medium text-[#1F4060] transition-colors hover:bg-[#E5EDF4] disabled:opacity-50"
              >
                {revealedHints === 0
                  ? 'Reveal L1 Hint'
                  : revealedHints < 4
                    ? `Reveal L${revealedHints + 1}`
                    : revealedHints === 4
                      ? 'Reveal L5 Solution'
                      : 'All Hints Shown'}
              </button>
            </div>
            <p className="mt-1 text-[11.5px] text-[#766B5F]">
              Requesting hints marks the attempt assisted so it cannot falsely earn the STRONG label.
            </p>

            <div className="mt-3.5 space-y-2.5">
              {revealedHints === 0 ? (
                <p className="rounded-lg bg-[#F3ECE0] px-3.5 py-3 text-xs text-[#766B5F]">
                  {exercise.hintLadder.L0}
                </p>
              ) : (
                HINT_STEPS.slice(0, revealedHints).map((lvl) => (
                  <div
                    key={lvl}
                    className="rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] px-3.5 py-2.5 text-xs"
                  >
                    <p className="font-semibold text-[#1F4060]">
                      {lvl} · {SCAFFOLDING_META[lvl].label}
                    </p>
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#3E362F]">
                      {exercise.hintLadder[lvl]}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
