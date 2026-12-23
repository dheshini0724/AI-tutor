/**
 * Swappable Team 1 & Team 2 Adapter Layer (LensCode §4.1 & §6)
 *
 * Defaults to local contract-first mock adapters when peer URLs are unset.
 * When Team 1 and Team 2 deploy their APIs, set INTEGRATION_MODE=live and
 * TEAM1_API_BASE_URL / TEAM2_API_BASE_URL (plus optional *_API_TOKEN) in the
 * server environment—no tutoring code changes required.
 */

import { CONTRACT_VERSION } from '../src/lib/contractsValidator';
import type {
  IntegrationEndpointStatus,
  IntegrationStatus,
  OutboundSyncEvent,
  OutboundTutorUpdate,
} from '../src/types/contracts';

interface PeerConfig {
  team: 'team1' | 'team2';
  label: string;
  baseUrl: string | null;
  token: string | null;
  mode: 'mock' | 'live';
  inboundEndpoint: string;
  outboundPath: string;
}

function normalizeBaseUrl(raw?: string): string | null {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function getPeerConfig(team: 'team1' | 'team2'): PeerConfig {
  const globalMode = (process.env.INTEGRATION_MODE ?? 'mock').toLowerCase() === 'live';
  const baseUrl = normalizeBaseUrl(
    team === 'team1' ? process.env.TEAM1_API_BASE_URL : process.env.TEAM2_API_BASE_URL
  );
  const rawToken =
    team === 'team1' ? process.env.TEAM1_API_TOKEN : process.env.TEAM2_API_TOKEN;
  const token = rawToken?.trim() ? rawToken.trim() : null;
  const mode: 'mock' | 'live' = globalMode && baseUrl ? 'live' : 'mock';

  return {
    team,
    label: team === 'team1' ? 'Team 1 (Profiles & Curriculum)' : 'Team 2 (BKT & Diagnostics)',
    baseUrl,
    token,
    mode,
    inboundEndpoint:
      team === 'team1' ? '/api/v1/pipeline/ingest-profile' : '/api/v1/pipeline/ingest-diagnosis',
    outboundPath: '/api/v1/tutor-updates',
  };
}

function toEndpointStatus(cfg: PeerConfig): IntegrationEndpointStatus {
  return {
    team: cfg.team,
    label: cfg.label,
    mode: cfg.mode,
    base_url: cfg.baseUrl,
    auth_configured: Boolean(cfg.token),
    inbound_endpoint: cfg.inboundEndpoint,
    outbound_target: cfg.baseUrl ? `${cfg.baseUrl}${cfg.outboundPath}` : `local://mock/${cfg.team}`,
  };
}

export function getIntegrationStatus(recentOutbound: OutboundSyncEvent[]): IntegrationStatus {
  const t1 = getPeerConfig('team1');
  const t2 = getPeerConfig('team2');
  return {
    contract_version: CONTRACT_VERSION,
    integration_mode: t1.mode === 'live' || t2.mode === 'live' ? 'live' : 'mock',
    team1: toEndpointStatus(t1),
    team2: toEndpointStatus(t2),
    recent_outbound: recentOutbound.slice(0, 20),
  };
}

export async function dispatchOutboundUpdate(
  payload: OutboundTutorUpdate
): Promise<OutboundSyncEvent[]> {
  const now = new Date().toISOString();
  const targets: Array<'team1' | 'team2'> = ['team1', 'team2'];
  const events: OutboundSyncEvent[] = [];

  for (const team of targets) {
    const cfg = getPeerConfig(team);
    const id = `OUT-${team === 'team1' ? 'T1' : 'T2'}-${Date.now().toString().slice(-5)}`;

    if (cfg.mode === 'mock' || !cfg.baseUrl) {
      events.push({
        id,
        target: team,
        student_id: payload.student_id,
        concept_id: payload.concept_id,
        mode: 'mock',
        status: 'queued_mock',
        http_status: null,
        detail: `Mock adapter recorded update locally (set INTEGRATION_MODE=live and ${team.toUpperCase()}_API_BASE_URL to deliver).`,
        payload,
        timestamp: now,
      });
      continue;
    }

    const url = `${cfg.baseUrl}${cfg.outboundPath}`;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4500),
      });

      events.push({
        id,
        target: team,
        student_id: payload.student_id,
        concept_id: payload.concept_id,
        mode: 'live',
        status: res.ok ? 'delivered' : 'failed',
        http_status: res.status,
        detail: res.ok
          ? `Delivered to ${url} (HTTP ${res.status}).`
          : `Peer returned HTTP ${res.status} from ${url}.`,
        payload,
        timestamp: now,
      });
    } catch (err) {
      events.push({
        id,
        target: team,
        student_id: payload.student_id,
        concept_id: payload.concept_id,
        mode: 'live',
        status: 'failed',
        http_status: null,
        detail: err instanceof Error ? err.message : `Failed to reach ${url}.`,
        payload,
        timestamp: now,
      });
    }
  }

  return events;
}

export async function pingPeerService(
  team: 'team1' | 'team2'
): Promise<{ team: 'team1' | 'team2'; mode: 'mock' | 'live'; reachable: boolean; http_status: number | null; detail: string }> {
  const cfg = getPeerConfig(team);
  if (cfg.mode === 'mock' || !cfg.baseUrl) {
    return {
      team,
      mode: 'mock',
      reachable: false,
      http_status: null,
      detail: `${cfg.label} is running on the local mock adapter. Set INTEGRATION_MODE=live and ${team.toUpperCase()}_API_BASE_URL to test a live server.`,
    };
  }

  const healthUrl = `${cfg.baseUrl}/api/v1/health`;
  try {
    const headers: Record<string, string> = {};
    if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;
    const res = await fetch(healthUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(4500),
    });
    return {
      team,
      mode: 'live',
      reachable: res.ok,
      http_status: res.status,
      detail: res.ok ? `Healthy response from ${healthUrl} (HTTP ${res.status}).` : `${healthUrl} responded with HTTP ${res.status}.`,
    };
  } catch (err) {
    return {
      team,
      mode: 'live',
      reachable: false,
      http_status: null,
      detail: err instanceof Error ? err.message : `Unable to reach ${healthUrl}.`,
    };
  }
}
