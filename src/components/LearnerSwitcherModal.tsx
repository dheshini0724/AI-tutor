import { LogOut, RotateCcw, X } from 'lucide-react';
import type { EnrichedLearner } from '../lib/api';
import { DIAGNOSIS_META, SCAFFOLDING_META } from '../lib/learningEngine';
import type { DiagnosisState } from '../types/contracts';

interface LearnerSwitcherModalProps {
  open: boolean;
  learners: EnrichedLearner[];
  activeStudentId: string;
  onSelect: (studentId: string) => void;
  onResetDemo: () => void;
  onClose: () => void;
  resetting: boolean;
  userEmail?: string;
  userRole?: 'faculty' | 'student';
  onSignOut?: () => void;
}

export function LearnerSwitcherModal({
  open,
  learners,
  activeStudentId,
  onSelect,
  onResetDemo,
  onClose,
  resetting,
  userEmail,
  userRole,
  onSignOut,
}: LearnerSwitcherModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#25201C]/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="switcher-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] shadow-xl">
        <div className="flex items-start justify-between border-b border-[#DDD1BE] px-6 py-5">
          <div>
            <h2 id="switcher-title" className="font-display text-xl font-semibold text-[#25201C]">
              Switch Team 1 Learner Profile
            </h2>
            <p className="mt-1 text-sm text-[#766B5F]">
              Compare how the tutor adapts depth, vocabulary, and scaffolding across synthetic learner states (Scenario T2).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close learner switcher"
            className="rounded-md p-2 text-[#766B5F] transition-colors hover:bg-[#ECE3D3] hover:text-[#25201C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[#DDD1BE] px-6">
          {learners.map((learner) => {
            const isActive = learner.student_id === activeStudentId;
            const diag = DIAGNOSIS_META[learner.active_diagnosis as DiagnosisState] ?? DIAGNOSIS_META.NOT_ENOUGH_EVIDENCE;
            const scaff = SCAFFOLDING_META[learner.active_level];
            return (
              <button
                key={learner.student_id}
                type="button"
                onClick={() => {
                  onSelect(learner.student_id);
                  onClose();
                }}
                className={`flex w-full items-start justify-between gap-4 py-4 text-left transition-colors ${
                  isActive ? 'text-[#25201C]' : 'hover:bg-[#F3ECE0]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-[#25201C]">{learner.display_name}</span>
                    <span className="text-[#9B8F80]" aria-hidden="true">·</span>
                    <span className="font-mono text-xs text-[#766B5F] tabular-nums">{learner.student_id}</span>
                    <span className="text-[#9B8F80]" aria-hidden="true">·</span>
                    <span className="text-xs capitalize text-[#574D44]">{learner.proficiency_level}</span>
                    <span className="text-[#9B8F80]" aria-hidden="true">·</span>
                    <span className="text-xs text-[#574D44]">{diag.label}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#766B5F]">{learner.persona_summary}</p>
                  <p className="mt-1.5 text-xs text-[#574D44] tabular-nums">
                    BKT mastery <strong className="font-mono">{learner.active_bkt.toFixed(2)}</strong>
                    <span className="mx-1.5 text-[#9B8F80]" aria-hidden="true">·</span>
                    {learner.active_level} ({scaff.lensCodeTier}) {scaff.label}
                    {learner.flag_count > 0 && (
                      <>
                        <span className="mx-1.5 text-[#9B8F80]" aria-hidden="true">·</span>
                        <span className="text-[#B5482D]">{learner.flag_count} attention flag{learner.flag_count > 1 ? 's' : ''}</span>
                      </>
                    )}
                  </p>
                </div>
                <span
                  className={`mt-0.5 shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                    isActive
                      ? 'bg-[#1F4060] text-white'
                      : 'border border-[#DDD1BE] text-[#574D44]'
                  }`}
                >
                  {isActive ? 'Active' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDD1BE] bg-[#F3ECE0] px-6 py-4 rounded-b-xl">
          <div className="flex flex-wrap items-center gap-4">
            {userRole === 'faculty' && (
              <button
                type="button"
                onClick={onResetDemo}
                disabled={resetting}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#574D44] transition-colors hover:text-[#25201C] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {resetting ? 'Resetting cohort…' : 'Reset cohort to initial seed'}
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8E331D] transition-colors hover:underline"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out{userEmail ? ` (${userEmail})` : ''}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-4 py-2 text-xs font-medium text-[#25201C] transition-colors hover:bg-[#ECE3D3]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
