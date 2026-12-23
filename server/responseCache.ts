import crypto from 'node:crypto';
import type { TutorMessage } from '../src/types/contracts.ts';

export interface CachedTutorReply {
  reply: string;
  understanding_check_prompt: string;
  understanding_check_kind: 'predict' | 'spot_the_bug' | 'explain_back';
  source_mode: 'gemini' | 'template_fallback';
}

interface CacheEntry {
  value: CachedTutorReply;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ENTRIES = 200;

/**
 * Bounded TTL cache for grounded tutor explanations (LensCode §5.7).
 * Keyed only by non-PII pedagogical inputs (concept, level, intent, normalized query, engine mode).
 */
export class TutorResponseCache {
  private readonly store = new Map<string, CacheEntry>();

  buildKey(params: {
    conceptId: string;
    scaffoldingLevel: string;
    intent: TutorMessage['intent'];
    mode: 'gemini' | 'template_fallback';
    query: string;
  }): string {
    const normalized = params.query.trim().toLowerCase().replace(/\s+/g, ' ');
    const hash = crypto
      .createHash('sha256')
      .update(`${params.conceptId}|${params.scaffoldingLevel}|${params.intent}|${params.mode}|${normalized}`)
      .digest('hex')
      .slice(0, 24);
    return `tutor:${hash}`;
  }

  get(key: string): CachedTutorReply | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: CachedTutorReply, ttlMs = DEFAULT_TTL_MS): void {
    if (this.store.size >= MAX_ENTRIES) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  clear(): void {
    this.store.clear();
  }
}
