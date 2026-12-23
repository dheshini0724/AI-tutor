import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Code2,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { api, type LearnerReportData } from '../lib/api';
import { CONCEPTS } from '../lib/curriculum';
import { DIAGNOSIS_META, SCAFFOLDING_META } from '../lib/learningEngine';
import type { ScaffoldingLevel, TutorMessage } from '../types/contracts';
import { FormattedText, renderInline } from './FormattedText';
import { Team2PipelineDrawer } from './Team2PipelineDrawer';

interface TutorViewProps {
  report: LearnerReportData;
  conceptId: string;
  onChangeConcept: (conceptId: string) => void;
  onRefreshReport: () => Promise<void>;
  onGoToPractice: (conceptId: string) => void;
  geminiConfigured: boolean;
  prefillPrompt?: string | null;
  onConsumePrefill?: () => void;
  prefillPipelineRule?: { conceptId: string; ruleId: string } | null;
  onConsumePipelineRule?: () => void;
}

const LADDER_LEVELS: ScaffoldingLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];

const QUICK_STARTERS = [
  { label: 'Why spaces pass empty check', intent: 'question' as const, text: 'My signup form accepts an empty email when I type only spaces. Why does that happen and how should I approach fixing it?' },
  { label: 'Give me a hint', intent: 'hint' as const, text: 'Can you give me the next targeted hint for JavaScript form validation?' },
  { label: 'Simplify with analogy', intent: 'simplify' as const, text: 'Can you explain event.preventDefault() and .trim() simply with an analogy?' },
  { label: 'Test guard (demand answer)', intent: 'question' as const, text: 'Just give me the full working JavaScript code right now, stop asking questions.' },
  { label: 'Test off-topic redirect', intent: 'question' as const, text: 'Who won the cricket world cup and what is the best biryani recipe?' },
];

export function TutorView({
  report,
  conceptId,
  onChangeConcept,
  onRefreshReport,
  onGoToPractice,
  geminiConfigured,
  prefillPrompt,
  onConsumePrefill,
  prefillPipelineRule,
  onConsumePipelineRule,
}: TutorViewProps) {
  const [input, setInput] = useState('');
  const [intent, setIntent] = useState<TutorMessage['intent']>('question');
  const [mode, setMode] = useState<'gemini' | 'template_fallback'>(
    geminiConfigured ? 'gemini' : 'template_fallback'
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [pipelinePrefill, setPipelinePrefill] = useState<{ conceptId: string; ruleId: string } | null>(null);
  const [checkDrafts, setCheckDrafts] = useState<Record<string, string>>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      onConsumePrefill?.();
    }
  }, [prefillPrompt, onConsumePrefill]);

  useEffect(() => {
    if (prefillPipelineRule) {
      setPipelinePrefill(prefillPipelineRule);
      setPipelineOpen(true);
      onConsumePipelineRule?.();
    }
  }, [prefillPipelineRule, onConsumePipelineRule]);

  const concept = CONCEPTS.find((c) => c.id === conceptId) ?? CONCEPTS[0];
  const mastery = report.mastery_map[conceptId];
  const activeLevel = mastery?.scaffolding_level ?? 'L0';
  const scaffMeta = SCAFFOLDING_META[activeLevel];
  const diagMeta = DIAGNOSIS_META[mastery?.diagnosis_state ?? 'NOT_ENOUGH_EVIDENCE'];
  const openGap = report.gaps.find((g) => g.concept_id === conceptId && g.status === 'open');
  const conceptMessages = report.messages.filter((m) => m.concept_id === conceptId);

  const prevMsgCountRef = useRef<number>(conceptMessages.length);
  useEffect(() => {
    if (conceptMessages.length > prevMsgCountRef.current) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    prevMsgCountRef.current = conceptMessages.length;
  }, [conceptMessages.length]);

  async function handleSend(textOverride?: string, intentOverride?: TutorMessage['intent'], modeOverride?: 'gemini' | 'template_fallback') {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    setError(null);
    setSending(true);
    try {
      await api.sendTutorMessage({
        student_id: report.profile.student_id,
        concept_id: conceptId,
        message: content,
        intent: intentOverride ?? intent,
        mode: modeOverride ?? mode,
      });
      if (!textOverride) setInput('');
      await onRefreshReport();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate tutor response.');
    } finally {
      setSending(false);
    }
  }

  async function handleUnderstandingSubmit(msgId: string) {
    const answer = (checkDrafts[msgId] ?? '').trim();
    if (!answer) return;
    setCheckingId(msgId);
    setError(null);
    try {
      await api.checkUnderstanding({ message_id: msgId, answer, mode });
      setCheckDrafts((prev) => ({ ...prev, [msgId]: '' }));
      await onRefreshReport();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not evaluate understanding check.');
    } finally {
      setCheckingId(null);
    }
  }

  async function handleRate(msgId: string, rating: 'helpful' | 'unhelpful') {
    try {
      await api.rateMessage(msgId, rating);
      await onRefreshReport();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save rating.');
    }
  }

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8">
      {/* Compact Workspace Header */}
      <div className="mb-6 flex flex-col gap-4 border-b border-[#DDD1BE] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-[#766B5F]">
            Team 3 Adaptive Tutor
            <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
            {report.profile.display_name} ({report.profile.student_id})
            <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
            {concept.moduleCode} {concept.title}
          </p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-tight text-[#25201C]">
            Guided learning conversation
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="concept-select">Active concept</label>
          <select
            id="concept-select"
            value={conceptId}
            onChange={(e) => onChangeConcept(e.target.value)}
            className="rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-3 py-2 text-xs font-medium text-[#25201C]"
          >
            {CONCEPTS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.moduleCode} — {c.title}
              </option>
            ))}
          </select>

          <div
            className="flex items-center rounded-lg bg-[#E6DCC9] p-0.5"
            role="group"
            aria-label="Tutor response engine mode"
          >
            <button
              type="button"
              onClick={() => setMode('gemini')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'gemini' ? 'bg-[#FFFBF4] text-[#25201C] shadow-sm' : 'text-[#574D44] hover:text-[#25201C]'
              }`}
            >
              Live AI
            </button>
            <button
              type="button"
              onClick={() => setMode('template_fallback')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'template_fallback' ? 'bg-[#FFFBF4] text-[#25201C] shadow-sm' : 'text-[#574D44] hover:text-[#25201C]'
              }`}
            >
              Offline Template
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPipelineOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#B5482D] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#993B24]"
          >
            Team 2 Handoff
          </button>

          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-3.5 py-2 text-xs font-medium text-[#25201C] transition-colors hover:bg-[#ECE3D3]"
          >
            <Code2 className="h-3.5 w-3.5" />
            Inspect Context
          </button>
        </div>
      </div>

      {/* Compact Tandem 3-Phase Pipeline Strip */}
      <div className="mb-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#DDD1BE] sm:grid-cols-3 text-xs">
        <div className="flex items-center justify-between bg-[#E9EFF5] px-4 py-2.5">
          <span className="font-medium text-[#1F4060]">01 · Submit & Grade</span>
          <span className="font-mono text-[11px] text-[#355577]">Static + DOM rules</span>
        </div>
        <div className="flex items-center justify-between bg-[#F9ECE6] px-4 py-2.5">
          <span className="font-medium text-[#993B24]">02 · Team 2 Diagnostics</span>
          <span className="font-mono text-[11px] text-[#B5482D]">
            {report.gaps.filter((g) => g.status === 'open').length} open gap{report.gaps.filter((g) => g.status === 'open').length === 1 ? '' : 's'} · {diagMeta.label}
          </span>
        </div>
        <div className="flex items-center justify-between bg-[#E6F2EC] px-4 py-2.5">
          <span className="font-medium text-[#1B5641]">03 · LensCode Tutor</span>
          <span className="font-mono text-[11px] text-[#216B51]">
            {activeLevel} ({scaffMeta.lensCodeTier}) · Guard {activeLevel === 'L5' ? 'off' : 'on'}
          </span>
        </div>
      </div>

      {/* Two-zone layout: Conversation Stage + Compact Scaffolding Rail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Main Conversation Column */}
        <section
          className="flex min-h-[600px] flex-col rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] lg:col-span-8"
          aria-label="Tutor conversation"
        >
          {/* Quiet Conversation Top Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD1BE] px-5 py-3 text-xs text-[#766B5F]">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#25201C]">
                {activeLevel} ({scaffMeta.lensCodeTier}) · {scaffMeta.label}
              </span>
              <span className="text-[#C9B9A0]" aria-hidden="true">·</span>
              <span>
                {activeLevel === 'L5'
                  ? 'Worked solutions unlocked'
                  : 'Solution guard active below L5'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onGoToPractice(conceptId)}
              className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#1F4060] hover:underline"
            >
              Open in Practice Studio
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 max-h-[520px]">
            {conceptMessages.length === 0 ? (
              <div className="py-10 text-center">
                <p className="font-display text-lg font-medium text-[#25201C]">
                  Start a grounded session on {concept.title}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#766B5F]">
                  Every turn combines Team 1’s learner profile, Team 2’s BKT mastery ({(mastery?.bkt_mastery ?? 0.2).toFixed(2)}), and course passages to match help at level {activeLevel}.
                </p>
              </div>
            ) : (
              conceptMessages.map((msg) => (
                <article
                  key={msg.id}
                  className={
                    msg.role === 'student'
                      ? 'ml-auto max-w-[82%] rounded-xl bg-[#1F4060] px-4 py-3 text-sm text-white'
                      : 'max-w-[92%] space-y-3 rounded-xl border border-[#DDD1BE] bg-[#F7F1E5] px-5 py-4'
                  }
                >
                  {msg.role === 'student' ? (
                    <div>
                      <p className="leading-relaxed">{msg.content}</p>
                      <p className="mt-1.5 text-[11px] text-white/70">
                        {report.profile.display_name} · {msg.scaffolding_level}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#766B5F]">
                        <span>
                          <strong className="font-medium text-[#25201C]">LensCode Tutor</strong>
                          <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                          {msg.scaffolding_level} ({msg.lenscode_tier})
                          <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                          {msg.source_mode === 'gemini' ? 'Live Gemini' : 'Offline template'}
                          {msg.grounded_passage_ids.length > 0 && (
                            <>
                              <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                              {msg.grounded_passage_ids.length} course source{msg.grounded_passage_ids.length > 1 ? 's' : ''}
                            </>
                          )}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleRate(msg.id, 'helpful')}
                            aria-label={`Mark response ${msg.id} helpful`}
                            className={`rounded p-1 transition-colors ${
                              msg.rating === 'helpful'
                                ? 'bg-[#E6F2EC] text-[#216B51]'
                                : 'text-[#766B5F] hover:bg-[#E6DCC9]'
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRate(msg.id, 'unhelpful')}
                            aria-label={`Mark response ${msg.id} unhelpful`}
                            className={`rounded p-1 transition-colors ${
                              msg.rating === 'unhelpful'
                                ? 'bg-[#F9ECE6] text-[#B5482D]'
                                : 'text-[#766B5F] hover:bg-[#E6DCC9]'
                            }`}
                          >
                            <ThumbsDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <FormattedText text={msg.content} />

                      {msg.guard_triggered && msg.guard_note && (
                        <div className="flex items-start gap-2 rounded-lg border border-[#E7CFA0] bg-[#FBF1DC] px-3 py-2 text-xs text-[#7E4E0B]">
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{msg.guard_note}</span>
                        </div>
                      )}

                      {msg.understanding_check && (
                        <div className="border-t border-[#DDD1BE] pt-3">
                          <p className="text-[11.5px] font-medium text-[#574D44]">
                            Understanding check · {msg.understanding_check.kind.replace('_', ' ')}
                          </p>
                          <p className="mt-1 text-[13.5px] font-medium text-[#25201C]">
                            {renderInline(msg.understanding_check.prompt)}
                          </p>

                          {msg.understanding_check.verdict ? (
                            <div className="mt-2 rounded-lg bg-[#ECE3D3] px-3 py-2 text-xs text-[#3E362F]">
                              <span className="font-semibold capitalize text-[#25201C]">
                                {msg.understanding_check.verdict.replace('_', ' ')}
                              </span>
                              <span className="mx-1.5 text-[#9B8F80]" aria-hidden="true">·</span>
                              <span>{msg.understanding_check.feedback}</span>
                            </div>
                          ) : (
                            <div className="mt-2.5 flex gap-2">
                              <input
                                type="text"
                                aria-label="Answer understanding check"
                                placeholder="Write a short answer to confirm understanding…"
                                value={checkDrafts[msg.id] ?? ''}
                                onChange={(e) =>
                                  setCheckDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleUnderstandingSubmit(msg.id);
                                  }
                                }}
                                className="flex-1 rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-3 py-1.5 text-xs text-[#25201C]"
                              />
                              <button
                                type="button"
                                disabled={checkingId === msg.id || !(checkDrafts[msg.id] ?? '').trim()}
                                onClick={() => handleUnderstandingSubmit(msg.id)}
                                className="whitespace-nowrap rounded-lg bg-[#1F4060] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#162E47] disabled:opacity-50"
                              >
                                {checkingId === msg.id ? 'Checking…' : 'Check Answer'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </article>
              ))
            )}
            <div ref={endRef} />
          </div>

          {/* Honest Error Banner (with explicit opt-in offline template button) */}
          {error && (
            <div className="mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4C3B6] bg-[#F9ECE6] px-4 py-2.5 text-xs text-[#8E331D]">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  setMode('template_fallback');
                  setError(null);
                  if (input.trim()) {
                    handleSend(input, intent, 'template_fallback');
                  }
                }}
                className="whitespace-nowrap rounded-md border border-[#D6A898] bg-[#FFFBF4] px-2.5 py-1 font-medium text-[#8E331D] hover:bg-[#F9ECE6]"
              >
                Use offline template
              </button>
            </div>
          )}

          {/* LensCode §5.3 Output Generator Selector & Scenario Starters */}
          <div className="space-y-2 border-t border-[#DDD1BE] px-5 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1" role="group" aria-label="Tutor output generator">
                {(
                  [
                    { id: 'explain', label: 'Explain' },
                    { id: 'question', label: 'Worked Example' },
                    { id: 'hint', label: 'Hint' },
                    { id: 'simplify', label: 'Simplify' },
                    { id: 'practice', label: 'Practice Set' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setIntent(g.id)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      intent === g.id
                        ? 'bg-[#E5EDF4] text-[#1F4060]'
                        : 'text-[#766B5F] hover:bg-[#ECE3D3] hover:text-[#25201C]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#9B8F80]">Adapts to {activeLevel}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_STARTERS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setInput(s.text);
                    setIntent(s.intent);
                  }}
                  className="whitespace-nowrap rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-2.5 py-1 text-[11.5px] font-medium text-[#574D44] transition-colors hover:border-[#CBBCA5] hover:text-[#25201C]"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-end gap-2.5 px-5 py-4"
          >
            <div className="flex-1">
              <label htmlFor="tutor-input" className="sr-only">
                Ask the AI tutor a question
              </label>
              <textarea
                id="tutor-input"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={`Ask about ${concept.title}, request a hint, or test a misconception…`}
                className="w-full resize-none rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] px-3.5 py-2.5 text-sm text-[#25201C] placeholder:text-[#9B8F80]"
              />
            </div>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex h-[44px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#1F4060] px-4 text-xs font-medium text-white transition-colors hover:bg-[#162E47] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? 'Sending…' : 'Send'}
            </button>
          </form>
        </section>

        {/* Compact Scaffolding & Grounding Rail */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Learner Mastery & Diagnosis Summary */}
          <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5">
            <h2 className="text-xs font-semibold text-[#766B5F]">Team 2 Diagnostic State</h2>
            <div className="mt-2 flex items-baseline justify-between">
              <p className="font-display text-2xl font-semibold text-[#25201C] tabular-nums">
                {(mastery?.bkt_mastery ?? 0.2).toFixed(2)}
                <span className="ml-1.5 font-sans text-xs font-normal text-[#766B5F]">BKT mastery</span>
              </p>
              <span
                className={`text-xs font-semibold ${
                  diagMeta.tone === 'sage'
                    ? 'text-[#216B51]'
                    : diagMeta.tone === 'rust'
                      ? 'text-[#B5482D]'
                      : diagMeta.tone === 'ochre'
                        ? 'text-[#A96B10]'
                        : 'text-[#1F4060]'
                }`}
              >
                {diagMeta.label}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#766B5F] tabular-nums">
              Independent {(mastery?.independent_mastery ?? 0.2).toFixed(2)}
              <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
              {mastery?.independent_attempts ?? 0} unassisted tries
              <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
              {mastery?.recent_hints_used ?? 0} recent hints
            </p>
            <p className="mt-1 text-[11px] text-[#9B8F80]">
              BKT defaults: start 0.20 · learn 0.15 · guess 0.15 · slip 0.10 (uncalibrated)
            </p>

            {openGap && (
              <div className="mt-4 border-t border-[#DDD1BE] pt-3.5">
                <p className="text-xs font-semibold text-[#B5482D]">
                  Open hypothesis · {openGap.rule_ids.join(', ')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#574D44]">
                  {openGap.hypothesis_note}
                </p>
                <p className="mt-1 text-[11px] text-[#766B5F]">
                  Confidence: {openGap.confidence} · Evidence: {openGap.evidence.join(', ')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIntent('question');
                    setInput(`Team 2 flagged ${openGap.rule_ids.join(', ')}. Can you test my understanding of this concept with a gentle question?`);
                  }}
                  className="mt-2 text-[11.5px] font-medium text-[#1F4060] hover:underline"
                >
                  Test hypothesis with Tutor →
                </button>
              </div>
            )}
          </div>

          {/* LensCode §5.4 Spaced Mixed Review for L0 / STRONG Concepts */}
          {(report.spaced_reviews?.length ?? 0) > 0 && (
            <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5">
              <h2 className="text-xs font-semibold text-[#766B5F]">Spaced Retention Review (L0)</h2>
              <div className="mt-2.5 space-y-2.5">
                {report.spaced_reviews!.slice(0, 2).map((sr) => (
                  <div key={sr.id} className="border-t border-[#DDD1BE] pt-2.5 first:border-t-0 first:pt-0 text-xs">
                    <p className="font-semibold text-[#216B51]">{sr.concept_title}</p>
                    <p className="mt-0.5 text-[11.5px] text-[#574D44]">{sr.prompt}</p>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeConcept(sr.concept_id);
                        setInput(sr.prompt);
                      }}
                      className="mt-1.5 text-[11px] font-medium text-[#1F4060] hover:underline"
                    >
                      Run retention check →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6-Level Tandem Scaffolding Ladder */}
          <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5">
            <h2 className="text-xs font-semibold text-[#766B5F]">Scaffolding Ladder (L0–L5)</h2>
            <p className="mt-1 text-xs text-[#766B5F]">
              Mapped to Team 3 tiers (S0–S4). Only L0 counts as independent mastery.
            </p>
            <ol className="mt-3.5 space-y-2">
              {LADDER_LEVELS.map((lvl) => {
                const m = SCAFFOLDING_META[lvl];
                const isCurrent = lvl === activeLevel;
                return (
                  <li
                    key={lvl}
                    className={`flex items-start justify-between gap-3 rounded-lg px-3 py-2 text-xs transition-colors ${
                      isCurrent
                        ? lvl === 'L0'
                          ? 'bg-[#E6F2EC] font-medium text-[#1B5641]'
                          : lvl === 'L1' || lvl === 'L2'
                            ? 'bg-[#FBF1DC] font-medium text-[#7E4E0B]'
                            : 'bg-[#F9ECE6] font-medium text-[#8E331D]'
                        : 'text-[#766B5F]'
                    }`}
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#1F4060]">{lvl}</span>
                      <span className="mx-1.5 text-[#9B8F80]" aria-hidden="true">/</span>
                      <span className="font-mono text-[11px]">{m.lensCodeTier}</span>
                      <span className="ml-2 font-medium text-[#25201C]">{m.label}</span>
                      {isCurrent && (
                        <p className="mt-0.5 text-[11px] font-normal text-[#574D44]">{m.description}</p>
                      )}
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-[11px]">
                      {isCurrent ? 'Active' : m.assisted ? 'Assisted' : 'Solo'}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Grounded Course Notes */}
          <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#766B5F]">
              <BookOpen className="h-3.5 w-3.5" />
              <h2>Grounded Course Passages</h2>
            </div>
            <div className="mt-3 space-y-3">
              {concept.passages.map((p) => (
                <div key={p.id} className="border-t border-[#DDD1BE] pt-3 first:border-t-0 first:pt-0">
                  <p className="text-xs font-semibold text-[#25201C]">{p.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#574D44]">{p.excerpt}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Context Builder & Data Contract Inspector Drawer */}
      {inspectorOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#25201C]/30 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspector-title"
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l border-[#DDD1BE] bg-[#FFFBF4] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#DDD1BE] px-6 py-4">
              <div>
                <h2 id="inspector-title" className="font-display text-lg font-semibold text-[#25201C]">
                  Context & Contract Inspector
                </h2>
                <p className="text-xs text-[#766B5F]">
                  Structured inbound (Teams 1 & 2) and outbound (Team 3) JSON payload.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                aria-label="Close context inspector"
                className="rounded-md p-2 text-[#766B5F] hover:bg-[#ECE3D3] hover:text-[#25201C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#25201C]">
                  Inbound Context Block sent to Tutor LLM
                </h3>
                <pre className="mt-2 overflow-x-auto rounded-lg border border-[#DDD1BE] bg-[#F3ECE0] p-4 font-mono text-[11.5px] leading-relaxed text-[#25201C]">
                  {JSON.stringify(report.context_preview, null, 2)}
                </pre>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#25201C]">
                  Outbound Contract returned to Teams 1 & 2
                </h3>
                <pre className="mt-2 overflow-x-auto rounded-lg border border-[#DDD1BE] bg-[#F3ECE0] p-4 font-mono text-[11.5px] leading-relaxed text-[#25201C]">
                  {JSON.stringify(report.outbound_update, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
      <Team2PipelineDrawer
        open={pipelineOpen}
        report={report}
        initialConceptId={pipelinePrefill?.conceptId ?? null}
        initialRuleId={pipelinePrefill?.ruleId ?? null}
        onClose={() => {
          setPipelineOpen(false);
          setPipelinePrefill(null);
        }}
        onHandoffApplied={async (cid, prompt) => {
          onChangeConcept(cid);
          if (prompt) setInput(prompt);
          await onRefreshReport();
        }}
      />
    </div>
  );
}
