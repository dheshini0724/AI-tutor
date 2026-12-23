import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BookOpen, LogIn, ShieldCheck } from 'lucide-react';
import {
  api,
  type CoursesData,
  type EnrichedLearner,
  type HealthData,
  type LearnerReportData,
  type UserSession,
} from './lib/api';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import { LearnerSwitcherModal } from './components/LearnerSwitcherModal';
import { TutorView } from './components/TutorView';
import { PracticeView } from './components/PracticeView';
import { CurriculumView } from './components/CurriculumView';
import { ProgressView } from './components/ProgressView';
import { FacultyView } from './components/FacultyView';

type AppView = 'tutor' | 'practice' | 'curriculum' | 'progress' | 'faculty';

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'tutor', label: 'Tutor' },
  { id: 'practice', label: 'Practice' },
  { id: 'curriculum', label: 'Curriculum' },
  { id: 'progress', label: 'Progress' },
  { id: 'faculty', label: 'Faculty' },
];

export default function App() {
  const [view, setView] = useState<AppView>('tutor');
  const [health, setHealth] = useState<HealthData | null>(null);
  const [courses, setCourses] = useState<CoursesData | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [session, setSession] = useState<UserSession | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [learners, setLearners] = useState<EnrichedLearner[]>([]);
  const [activeStudentId, setActiveStudentId] = useState<string>('S-014');
  const [activeConceptId, setActiveConceptId] = useState<string>('form_validation');
  const [report, setReport] = useState<LearnerReportData | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [loadingProtected, setLoadingProtected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefillPrompt, setPrefillPrompt] = useState<string | null>(null);
  const [prefillPipelineRule, setPrefillPipelineRule] = useState<{
    conceptId: string;
    ruleId: string;
  } | null>(null);

  const loadPublic = useCallback(async () => {
    setLoadingPublic(true);
    setError(null);
    try {
      const [h, c] = await Promise.all([api.getHealth(), api.getCourses()]);
      setHealth(h);
      setCourses(c);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach LensCode tutor API.');
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  const refreshReport = useCallback(
    async (studentId = activeStudentId, conceptId = activeConceptId) => {
      if (!firebaseUser) return;
      const [rep, l] = await Promise.all([
        api.getLearnerReport(studentId, conceptId),
        api.getLearners(),
      ]);
      setReport(rep);
      setLearners(l.learners);
    },
    [activeStudentId, activeConceptId, firebaseUser]
  );

  useEffect(() => {
    loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setSession(null);
        setLearners([]);
        setReport(null);
        setLoadingProtected(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let cancelled = false;
    setLoadingProtected(true);
    setError(null);

    Promise.all([api.getMe(), api.getLearners()])
      .then(([me, learnerRes]) => {
        if (cancelled) return;
        setSession(me);
        setLearners(learnerRes.learners);
        const preferred =
          me.role === 'student'
            ? me.linked_student_id
            : learnerRes.learners.some((l) => l.student_id === activeStudentId)
              ? activeStudentId
              : learnerRes.learners[0]?.student_id ?? 'S-014';
        if (preferred !== activeStudentId) {
          setActiveStudentId(preferred);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load signed-in session.');
      })
      .finally(() => {
        if (!cancelled) setLoadingProtected(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !courses || !session) return;
    refreshReport(activeStudentId, activeConceptId).catch((err) => {
      setError(err instanceof Error ? err.message : 'Could not load learner report.');
    });
  }, [authReady, firebaseUser, courses, session, activeStudentId, activeConceptId, refreshReport]);

  async function handleSignIn() {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Sign-in could not be completed. Please allow popups and try again.';
      setAuthError(message);
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setSwitcherOpen(false);
    await logOut();
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      await api.resetDemo();
      setActiveStudentId('S-014');
      setActiveConceptId('form_validation');
      await refreshReport('S-014', 'form_validation');
      setSwitcherOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset demo cohort.');
    } finally {
      setResetting(false);
    }
  }

  function handleSelectLearnerAndView(
    studentId: string,
    nextView: 'tutor' | 'practice' | 'progress',
    prompt?: string
  ) {
    setActiveStudentId(studentId);
    if (prompt) setPrefillPrompt(prompt);
    setView(nextView);
  }

  const requiresAuth = view !== 'curriculum';
  const showSignInGate = authReady && !firebaseUser && requiresAuth;

  return (
    <div className="min-h-screen bg-[#F4EDE1] text-[#25201C]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#DDD1BE] bg-[#FBF6EE]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Single-element wordmark */}
          <button
            type="button"
            onClick={() => setView('tutor')}
            className="font-display text-xl font-semibold tracking-tight text-[#25201C] whitespace-nowrap shrink-0"
          >
            LensCode
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-4 text-sm font-medium transition-colors ${
                    active
                      ? 'border-[#1F4060] text-[#25201C]'
                      : 'border-transparent text-[#766B5F] hover:text-[#25201C]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => setSwitcherOpen(true)}
              className="whitespace-nowrap shrink-0 rounded-lg bg-[#1F4060] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#162E47]"
            >
              Switch Learner
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="whitespace-nowrap shrink-0 rounded-lg bg-[#1F4060] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#162E47] disabled:opacity-60"
            >
              {signingIn ? 'Signing in…' : 'Sign In'}
            </button>
          )}
        </div>

        {/* Compact mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-1 overflow-x-auto border-t border-[#DDD1BE] px-3 py-1.5 md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                  active ? 'bg-[#E5EDF4] text-[#1F4060]' : 'text-[#766B5F]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Viewport */}
      <main>
        {loadingPublic || !authReady ? (
          <div className="mx-auto max-w-[1360px] px-6 py-16 text-center text-sm text-[#766B5F]">
            Loading LensCode AI Tutor…
          </div>
        ) : error ? (
          <div className="mx-auto max-w-lg px-6 py-16 text-center">
            <p className="rounded-xl border border-[#E4C3B6] bg-[#F9ECE6] px-5 py-4 text-sm text-[#8E331D]">
              {error}
            </p>
            <button
              type="button"
              onClick={loadPublic}
              className="mt-4 rounded-lg bg-[#1F4060] px-4 py-2 text-xs font-medium text-white"
            >
              Retry connection
            </button>
          </div>
        ) : view === 'curriculum' && courses ? (
          <CurriculumView
            courses={courses}
            onSelectConceptForTutor={(cid) => {
              setActiveConceptId(cid);
              setView('tutor');
            }}
            onSendRuleToTutor={(cid, rid) => {
              setActiveConceptId(cid);
              setPrefillPipelineRule({ conceptId: cid, ruleId: rid });
              setView('tutor');
            }}
          />
        ) : showSignInGate ? (
          <section className="mx-auto flex max-w-[1360px] items-center justify-center px-6 py-16">
            <div className="w-full max-w-xl rounded-2xl border border-[#DDD1BE] bg-[#FFFBF4] p-8 sm:p-10 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A96B10]">
                <ShieldCheck className="h-4 w-4" />
                <span>Team 3 · LensCode Workspace</span>
              </div>
              <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-[#25201C]">
                Sign in to save your tutoring journey & mastery progress
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#574D44]">
                Every explanation, hint-ladder step, practice submission, and faculty review is saved persistently to your account. Use Google sign-in to enter the Tutor, Practice Lab, Progress Report, or Faculty Console.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 border-y border-[#DDD1BE] py-5 text-xs text-[#574D44] sm:grid-cols-3">
                <div>
                  <p className="font-semibold text-[#1F4060]">12 Modules · 18 Concepts</p>
                  <p className="mt-0.5 text-[#766B5F]">Aligned with Tandem / IITPals</p>
                </div>
                <div>
                  <p className="font-semibold text-[#B5482D]">47 Diagnostic Rules</p>
                  <p className="mt-0.5 text-[#766B5F]">L0–L5 progressive scaffolding</p>
                </div>
                <div>
                  <p className="font-semibold text-[#216B51]">Role-Based Access</p>
                  <p className="mt-0.5 text-[#766B5F]">Private attempts & cohort views</p>
                </div>
              </div>

              {authError && (
                <p className="mt-4 rounded-lg border border-[#E4C3B6] bg-[#F9ECE6] px-4 py-2.5 text-xs text-[#8E331D]">
                  {authError}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1F4060] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#162E47] disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  {signingIn ? 'Opening Google Sign-In…' : 'Sign in with Google'}
                </button>
                <button
                  type="button"
                  onClick={() => setView('curriculum')}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DDD1BE] bg-[#FBF6EE] px-4 py-2.5 text-sm font-medium text-[#25201C] transition-colors hover:bg-[#ECE3D3]"
                >
                  <BookOpen className="h-4 w-4 text-[#766B5F]" />
                  Browse Curriculum
                </button>
              </div>
            </div>
          </section>
        ) : loadingProtected ? (
          <div className="mx-auto max-w-[1360px] px-6 py-16 text-center text-sm text-[#766B5F]">
            Loading your learner workspace…
          </div>
        ) : (
          <>
            {view === 'tutor' && report && (
              <TutorView
                report={report}
                conceptId={activeConceptId}
                onChangeConcept={setActiveConceptId}
                onRefreshReport={() => refreshReport()}
                onGoToPractice={(cid) => {
                  setActiveConceptId(cid);
                  setView('practice');
                }}
                geminiConfigured={Boolean(health?.gemini_configured)}
                prefillPrompt={prefillPrompt}
                onConsumePrefill={() => setPrefillPrompt(null)}
                prefillPipelineRule={prefillPipelineRule}
                onConsumePipelineRule={() => setPrefillPipelineRule(null)}
              />
            )}

            {view === 'practice' && report && (
              <PracticeView
                report={report}
                initialConceptId={activeConceptId}
                onRefreshReport={() => refreshReport()}
                onAskTutor={(cid, prompt) => {
                  setActiveConceptId(cid);
                  setPrefillPrompt(prompt);
                  setView('tutor');
                }}
              />
            )}

            {view === 'progress' && report && (
              <ProgressView
                report={report}
                onOpenConceptTutor={(cid) => {
                  setActiveConceptId(cid);
                  setView('tutor');
                }}
                onAddressGap={(cid, prompt) => {
                  setActiveConceptId(cid);
                  setPrefillPrompt(prompt);
                  setView('tutor');
                }}
              />
            )}

            {view === 'faculty' && (
              session?.role === 'faculty' ? (
                <FacultyView
                  onSelectLearnerAndView={handleSelectLearnerAndView}
                  onRefreshCohort={() => refreshReport()}
                />
              ) : (
                <div className="mx-auto max-w-lg px-6 py-16 text-center">
                  <p className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] px-5 py-4 text-sm text-[#574D44]">
                    Faculty access is required to view cohort analytics and attention reviews.
                  </p>
                </div>
              )
            )}
          </>
        )}
      </main>

      {/* Quiet Academic Footer */}
      <footer className="mt-10 border-t border-[#DDD1BE] py-6">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 px-6 text-xs text-[#766B5F]">
          <span>LensCode · Team 3 AI Tutor (KCG College of Technology)</span>
          <span>Aligned with Tandem / IITPals Team 2 BKT & Diagnostic Contracts</span>
        </div>
      </footer>

      <LearnerSwitcherModal
        open={switcherOpen}
        learners={learners}
        activeStudentId={activeStudentId}
        onSelect={(sid) => setActiveStudentId(sid)}
        onResetDemo={handleResetDemo}
        onClose={() => setSwitcherOpen(false)}
        resetting={resetting}
        userEmail={session?.email}
        userRole={session?.role}
        onSignOut={handleSignOut}
      />
    </div>
  );
}
