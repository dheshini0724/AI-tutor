import assert from 'node:assert/strict';
import test from 'node:test';
import { TutorResponseCache } from './responseCache.ts';
import { createRateLimiter } from './rateLimiter.ts';

test('TutorResponseCache returns cached reply for normalized matching key and isolates by level', () => {
  const cache = new TutorResponseCache();
  const keyA = cache.buildKey({
    conceptId: 'form_validation',
    scaffoldingLevel: 'L4',
    intent: 'explain',
    mode: 'template_fallback',
    query: '  Why   use trim()? ',
  });
  const keyB = cache.buildKey({
    conceptId: 'form_validation',
    scaffoldingLevel: 'L4',
    intent: 'explain',
    mode: 'template_fallback',
    query: 'why use trim()?',
  });
  const keyOtherLevel = cache.buildKey({
    conceptId: 'form_validation',
    scaffoldingLevel: 'L1',
    intent: 'explain',
    mode: 'template_fallback',
    query: 'why use trim()?',
  });

  assert.equal(keyA, keyB);
  assert.notEqual(keyA, keyOtherLevel);

  cache.set(keyA, {
    reply: 'Always trim whitespace before checking emptiness.',
    understanding_check_prompt: 'What is "   ".trim().length?',
    understanding_check_kind: 'predict',
    source_mode: 'template_fallback',
  });

  const hit = cache.get(keyB);
  assert.ok(hit);
  assert.equal(hit.reply, 'Always trim whitespace before checking emptiness.');
  assert.equal(cache.get(keyOtherLevel), null);
});

test('TutorResponseCache expires entries after TTL', async () => {
  const cache = new TutorResponseCache();
  cache.set(
    'k-ttl',
    {
      reply: 'short lived',
      understanding_check_prompt: 'check',
      understanding_check_kind: 'explain_back',
      source_mode: 'template_fallback',
    },
    10
  );
  assert.ok(cache.get('k-ttl'));
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(cache.get('k-ttl'), null);
});

test('createRateLimiter allows requests up to maxRequests then returns 429 with Retry-After', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2, label: 'Test' });
  let nextCount = 0;
  let lastStatus = 200;
  const headers: Record<string, string> = {};

  const req = { ip: '127.0.0.1' } as never;
  const res = {
    setHeader: (k: string, v: string) => {
      headers[k] = v;
    },
    status: (code: number) => {
      lastStatus = code;
      return res;
    },
    json: () => res,
  } as never;

  limiter(req, res, () => {
    nextCount += 1;
  });
  limiter(req, res, () => {
    nextCount += 1;
  });
  limiter(req, res, () => {
    nextCount += 1;
  });

  assert.equal(nextCount, 2);
  assert.equal(lastStatus, 429);
  assert.ok(Number(headers['Retry-After']) >= 1);
});
