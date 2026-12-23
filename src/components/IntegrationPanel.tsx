import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, RefreshCw, Unplug } from 'lucide-react';
import { api } from '../lib/api';
import { CONCEPTS } from '../lib/curriculum';
import type { IntegrationStatus, LearnerProfile } from '../types/contracts';

interface IntegrationPanelProps {
  onLearnerSynced: () => Promise<void>;
}

interface ContractSpec {
  version: string;
  envelope: Record<string, string>;
  endpoints: Array<{ direction: string; method: string; path: string; description: string }>;
  samples: Record<string, unknown>;
}

export function IntegrationPanel({ onLearnerSynced }: IntegrationPanelProps) {
  const [spec, setSpec] = useState<ContractSpec | null>(null);
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pingResults, setPingResults] = useState<Record<string, string>>({});
  const [pinging, setPinging] = useState<'team1' | 'team2' | null>(null);
  const [sampleTab, setSampleTab] = useState<'team1_profile_inbound' | 'team2_diagnosis_inbound' | 'team3_outbound_update'>('team1_profile_inbound');
  const [copied, setCopied] = useState(false);

  // Team 1 profile ingest test form
  const [studentId, setStudentId] = useState('S-105');
  const [displayName, setDisplayName] = useState('Meera K.');
  const [proficiency, setProficiency] = useState<LearnerProfile['proficiency_level']>('beginner');
  const [style, setStyle] = useState<LearnerProfile['preferred_style']>('visual-analogies');
  const [conceptId, setConceptId] = useState('form_validation');
  const [submitting, setSubmitting] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);

  async function loadContracts(silent = false) {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [contractsRes, statusRes] = await Promise.all([
        api.getContracts(),
        api.getIntegrationStatus(),
      ]);
      setSpec(contractsRes.spec);
      setStatus(statusRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load integration contracts.');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadContracts();
  }, []);

  async function handlePing(team: 'team1' | 'team2') {
    setPinging(team);
    try {
      const res = await api.pingIntegrationPeer(team);
      setPingResults((prev) => ({ ...prev, [team]: res.detail }));
    } catch (err) {
      setPingResults((prev) => ({
        ...prev,
        [team]: err instanceof Error ? err.message : 'Connectivity check failed.',
      }));
    } finally {
      setPinging(null);
    }
  }

  async function handleIngestProfile(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSyncResult(null);
    setError(null);
    try {
      const res = await api.ingestTeam1Profile({
        student_id: studentId.trim(),
        display_name: displayName.trim(),
        proficiency_level: proficiency,
        preferred_style: style,
        pace: proficiency === 'beginner' ? 'needs-review' : proficiency === 'proficient' ? 'accelerated' : 'steady',
        active_concept_id: conceptId,
      });
      setSyncResult(
        `${res.created ? 'Created' : 'Updated'} learner ${res.profile.display_name} (${res.profile.student_id}) from Team 1 contract.`
      );
      await Promise.all([loadContracts(true), onLearnerSynced()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ingest Team 1 profile.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopySample() {
    if (!spec?.samples[sampleTab]) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(spec.samples[sampleTab], null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  }

  if (loading || !spec || !status) {
    return (
      <section className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-6 text-xs text-[#766B5F]">
        Loading Team 1 & Team 2 integration contracts…
      </section>
    );
  }

  return (
    <section className="space-y-6 rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-6" aria-label="Team 1 and Team 2 integration layer">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DDD1BE] pb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#25201C]">
            Team 1 & Team 2 Integration Adapters (Contract v{spec.version})
          </h2>
          <p className="mt-0.5 text-xs text-[#766B5F]">
            LensCode runs against local mock adapters until <code className="rounded bg-[#ECE3D3] px-1 py-0.5 font-mono text-[11px] text-[#25201C]">INTEGRATION_MODE=live</code> and peer base URLs are set in server env vars. No tutoring code changes needed to swap in real Team 1 or Team 2 services.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadContracts(false)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] px-3 py-1.5 text-xs font-medium text-[#574D44] hover:bg-[#ECE3D3]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-[#E4C3B6] bg-[#F9ECE6] px-4 py-2.5 text-xs text-[#8E331D]">
          {error}
        </p>
      )}

      {/* Adapter Status Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {([status.team1, status.team2] as const).map((peer) => (
          <div
            key={peer.team}
            className={`rounded-lg border p-4 text-xs ${
              peer.team === 'team1'
                ? 'border-[#C7D4E2] bg-[#E9EFF5]'
                : 'border-[#E4C3B6] bg-[#F9ECE6]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-[#25201C]">{peer.label}</p>
                <p className="mt-0.5 font-mono text-[11px] text-[#766B5F]">
                  Mode: <strong className={peer.mode === 'live' ? 'text-[#216B51]' : 'text-[#1F4060]'}>{peer.mode}</strong>
                  {' · '}
                  Auth token: {peer.auth_configured ? 'configured' : 'unset'}
                </p>
              </div>
              <button
                type="button"
                disabled={pinging === peer.team}
                onClick={() => handlePing(peer.team)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#DDD1BE] bg-[#FFFBF4] px-2.5 py-1 text-[11px] font-medium text-[#25201C] hover:bg-[#ECE3D3] disabled:opacity-50"
              >
                <Unplug className="h-3 w-3" />
                {pinging === peer.team ? 'Checking…' : 'Ping peer'}
              </button>
            </div>
            <div className="mt-2.5 space-y-1 font-mono text-[11px] text-[#574D44]">
              <p>Inbound: {peer.inbound_endpoint}</p>
              <p>Outbound: {peer.outbound_target}</p>
            </div>
            {pingResults[peer.team] && (
              <p className="mt-2 rounded border border-[#DDD1BE] bg-[#FFFBF4] px-2.5 py-1.5 text-[11px] text-[#574D44]">
                {pingResults[peer.team]}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Team 1 Profile Ingest Simulator + Contract Samples */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <form onSubmit={handleIngestProfile} className="space-y-3 rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] p-4 lg:col-span-5 text-xs">
          <div>
            <h3 className="font-semibold text-[#25201C]">Test Team 1 Profile Ingest</h3>
            <p className="mt-0.5 text-[11px] text-[#766B5F]">
              Sends <code className="rounded bg-[#ECE3D3] px-1 py-0.5 font-mono text-[10.5px]">POST /api/v1/pipeline/ingest-profile</code> to register or update a learner in LensCode.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="t1-sid" className="block text-[11px] font-medium text-[#574D44]">Student ID</label>
              <input
                id="t1-sid"
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-2.5 py-1.5 text-xs text-[#25201C]"
              />
            </div>
            <div>
              <label htmlFor="t1-name" className="block text-[11px] font-medium text-[#574D44]">Display name</label>
              <input
                id="t1-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-2.5 py-1.5 text-xs text-[#25201C]"
              />
            </div>
            <div>
              <label htmlFor="t1-prof" className="block text-[11px] font-medium text-[#574D44]">Proficiency</label>
              <select
                id="t1-prof"
                value={proficiency}
                onChange={(e) => setProficiency(e.target.value as LearnerProfile['proficiency_level'])}
                className="mt-1 w-full rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-2.5 py-1.5 text-xs text-[#25201C]"
              >
                <option value="beginner">Beginner</option>
                <option value="developing">Developing</option>
                <option value="proficient">Proficient</option>
              </select>
            </div>
            <div>
              <label htmlFor="t1-style" className="block text-[11px] font-medium text-[#574D44]">Explanation style</label>
              <select
                id="t1-style"
                value={style}
                onChange={(e) => setStyle(e.target.value as LearnerProfile['preferred_style'])}
                className="mt-1 w-full rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-2.5 py-1.5 text-xs text-[#25201C]"
              >
                <option value="visual-analogies">Visual analogies</option>
                <option value="step-by-step">Step by step</option>
                <option value="concise-examples">Concise examples</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="t1-concept" className="block text-[11px] font-medium text-[#574D44]">Active concept</label>
            <select
              id="t1-concept"
              value={conceptId}
              onChange={(e) => setConceptId(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#DDD1BE] bg-[#F7F1E5] px-2.5 py-1.5 text-xs text-[#25201C]"
            >
              {CONCEPTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.moduleCode} · {c.title}
                </option>
              ))}
            </select>
          </div>

          {syncResult && (
            <p className="flex items-start gap-1.5 rounded-md border border-[#BDD7CC] bg-[#E6F2EC] px-3 py-2 text-[11px] text-[#1B5641]">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{syncResult}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#1F4060] px-3 py-2 text-xs font-medium text-white hover:bg-[#162E47] disabled:opacity-50"
          >
            {submitting ? 'Syncing profile…' : 'Sync Team 1 Profile into LensCode'}
          </button>
        </form>

        {/* Versioned Sample Contract JSON */}
        <div className="rounded-lg border border-[#DDD1BE] bg-[#FFFBF4] p-4 lg:col-span-7 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#E6DCC9] p-0.5">
              {(
                [
                  { id: 'team1_profile_inbound', label: 'Team 1 Inbound' },
                  { id: 'team2_diagnosis_inbound', label: 'Team 2 Inbound' },
                  { id: 'team3_outbound_update', label: 'Team 3 Outbound' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSampleTab(tab.id)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    sampleTab === tab.id ? 'bg-[#FFFBF4] text-[#25201C] shadow-sm' : 'text-[#574D44]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopySample}
              className="inline-flex items-center gap-1 rounded-md border border-[#DDD1BE] px-2.5 py-1 text-[11px] font-medium text-[#574D44] hover:bg-[#ECE3D3]"
            >
              {copied ? <Check className="h-3 w-3 text-[#216B51]" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="mt-3 max-h-[210px] overflow-auto rounded-md border border-[#DDD1BE] bg-[#F3ECE0] p-3 font-mono text-[11px] leading-relaxed text-[#25201C]">
            {JSON.stringify(spec.samples[sampleTab], null, 2)}
          </pre>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-[#DDD1BE] text-[#766B5F]">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">Flow</th>
                  <th className="py-1.5 pr-3 font-medium">Endpoint</th>
                  <th className="py-1.5 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD1BE]">
                {spec.endpoints.map((ep) => (
                  <tr key={`${ep.method}-${ep.path}`}>
                    <td className="whitespace-nowrap py-1.5 pr-3 text-[#574D44]">{ep.direction}</td>
                    <td className="whitespace-nowrap py-1.5 pr-3 font-mono text-[#1F4060]">
                      {ep.method} {ep.path}
                    </td>
                    <td className="py-1.5 text-[#766B5F]">{ep.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Outbound Push Event Log */}
      <div>
        <h3 className="text-xs font-semibold text-[#766B5F]">
          Recent Outbound Updates to Teams 1 & 2 ({status.recent_outbound.length})
        </h3>
        {status.recent_outbound.length === 0 ? (
          <p className="mt-1.5 text-xs text-[#766B5F]">
            Outbound updates appear here after any graded practice attempt or Team 2 diagnosis handoff.
          </p>
        ) : (
          <ul className="mt-2 max-h-[180px] overflow-y-auto divide-y divide-[#DDD1BE] rounded-lg border border-[#DDD1BE]">
            {status.recent_outbound.map((ev) => (
              <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div>
                  <span className="font-mono text-[11px] text-[#1F4060]">{ev.id}</span>
                  <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                  <span className="font-medium text-[#25201C]">→ {ev.target.toUpperCase()}</span>
                  <span className="mx-1.5 text-[#C9B9A0]" aria-hidden="true">·</span>
                  <span className="text-[#574D44]">
                    {ev.student_id} / {ev.concept_id.replace(/_/g, ' ')} ({ev.payload.tandem_level}, BKT {ev.payload.mastery.toFixed(2)})
                  </span>
                </div>
                <span
                  className={`font-mono text-[11px] ${
                    ev.status === 'delivered'
                      ? 'text-[#216B51]'
                      : ev.status === 'failed'
                        ? 'text-[#B5482D]'
                        : 'text-[#766B5F]'
                  }`}
                >
                  {ev.status === 'queued_mock' ? 'mock queued' : ev.status}
                  {ev.http_status ? ` (${ev.http_status})` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
