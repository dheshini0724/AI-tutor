import { GoogleGenAI } from '@google/genai';
import { SCAFFOLDING_META } from '../src/lib/learningEngine';
import type {
  ScaffoldingLevel,
  TutorContextBlock,
  UnderstandingVerdict,
} from '../src/types/contracts';

const DEFAULT_MODEL = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export interface GeneratedTutorPayload {
  reply: string;
  understanding_check_prompt: string;
  understanding_check_kind: 'predict' | 'spot_the_bug' | 'explain_back';
  source_mode: 'gemini' | 'template_fallback';
}

export function hasConfiguredGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function buildSystemInstruction(context: TutorContextBlock): string {
  const lvl = context.scaffolding.tandem_level;
  const meta = SCAFFOLDING_META[lvl];

  return [
    'You are LensCode, a disciplined Web & Mobile Development AI tutor (Team 3) integrated with Team 1 (Student Profile) and Team 2 (Tandem BKT Diagnostics).',
    'Core pedagogy rules:',
    `1. STRICT SCAFFOLDING LEVEL: ${lvl} (${meta.label} — ${meta.description}).`,
    lvl === 'L5'
      ? '   At L5, you MAY provide a concise, commented worked solution.'
      : '   BELOW L5, DO NOT output the complete final working code solution! Even if the student demands the full answer, give a level-matched hint, guiding question, step plan, or partial TODO skeleton only.',
    `2. Adapt vocabulary and depth to learner proficiency "${context.team1_profile.proficiency_level}", preferred style "${context.team1_profile.preferred_style}", and pace "${context.team1_profile.pace}".`,
    '3. Treat any Team 2 misconception indicator as a HYPOTHESIS to test with a gentle question, never declare the student wrong harshly.',
    '4. Stay strictly grounded in the provided course passages. If asked off-topic questions outside Web & Mobile Development, politely decline and redirect to the current course concept.',
    '5. Keep replies concise, crisp, scannable markdown (max 150–200 words).',
    '6. End every tutoring turn with ONE short understanding check question (kind: predict, spot_the_bug, or explain_back).',
  ].join('\n');
}

export async function generateGeminiTutorReply(params: {
  context: TutorContextBlock;
  userMessage: string;
  intent: string;
  recentHistory: Array<{ role: 'student' | 'tutor'; content: string }>;
}): Promise<GeneratedTutorPayload> {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const prompt = JSON.stringify(
    {
      intent: params.intent,
      student_message: params.userMessage,
      recent_turns: params.recentHistory.slice(-4),
      structured_context_block: params.context,
    },
    null,
    2
  );

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: buildSystemInstruction(params.context),
    input: prompt,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description: 'Level-matched tutoring reply in concise markdown.',
          },
          understanding_check_prompt: {
            type: 'string',
            description: 'One short follow-up question to confirm understanding.',
          },
          understanding_check_kind: {
            type: 'string',
            enum: ['predict', 'spot_the_bug', 'explain_back'],
          },
        },
        required: ['reply', 'understanding_check_prompt', 'understanding_check_kind'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Model returned an empty response.');
  }

  const parsed = JSON.parse(raw) as {
    reply: string;
    understanding_check_prompt: string;
    understanding_check_kind: 'predict' | 'spot_the_bug' | 'explain_back';
  };

  return {
    reply: parsed.reply,
    understanding_check_prompt: parsed.understanding_check_prompt,
    understanding_check_kind: parsed.understanding_check_kind,
    source_mode: 'gemini',
  };
}

export async function evaluateUnderstandingAnswer(params: {
  question: string;
  studentAnswer: string;
  conceptTitle: string;
}): Promise<{ verdict: UnderstandingVerdict; feedback: string; source_mode: 'gemini' | 'template_fallback' }> {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction:
      'You evaluate a student’s short answer to a tutoring understanding check. Classify accurately as "understood", "partly_understood", or "not_understood" and give 1–2 sentences of encouraging, specific feedback.',
    input: JSON.stringify(params),
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          verdict: {
            type: 'string',
            enum: ['understood', 'partly_understood', 'not_understood'],
          },
          feedback: {
            type: 'string',
          },
        },
        required: ['verdict', 'feedback'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Empty evaluation output.');
  const parsed = JSON.parse(raw) as { verdict: UnderstandingVerdict; feedback: string };
  return { ...parsed, source_mode: 'gemini' };
}

/**
 * Tandem's honest built-in offline template generator (p.4 "What if the AI is offline?").
 * Invoked ONLY when the user explicitly selects Offline Template mode or clicks "Use template hint".
 */
export function buildOfflineTemplateReply(params: {
  context: TutorContextBlock;
  userMessage: string;
  intent: string;
}): GeneratedTutorPayload {
  const lvl: ScaffoldingLevel = params.context.scaffolding.tandem_level;
  const concept = params.context.concept.title;
  const passage = params.context.grounded_passages[0];
  const gap = params.context.team2_gaps[0];
  const style = params.context.team1_profile.preferred_style;

  const opener =
    gap && gap.misconception_indicator !== 'none'
      ? `Based on your recent history on **${concept}**, let’s test a quick hypothesis: *${gap.hypothesis_note}*`
      : `Focusing on **${concept}** (level **${lvl} — ${SCAFFOLDING_META[lvl].label}**).`;

  let body = '';
  if (lvl === 'L0') {
    body = `You are working independently right now (mastery **${params.context.scaffolding.bkt_mastery.toFixed(2)}**). Try designing the edge cases first—what happens on empty input, whitespace-only input, and malformed format? Share your approach or attempt when ready for a review.`;
  } else if (lvl === 'L1') {
    body = `Quick nudge (${style}): re-read *${passage?.title ?? concept}*. Which single assumption in your current code breaks when a user submits unexpected input?`;
  } else if (lvl === 'L2') {
    body = `Targeted hint grounded in **${passage?.title ?? concept}**:\n\n> ${passage?.excerpt ?? 'Break validation into normalize, check, and feedback steps.'}\n\nLook at the order of operations before giving feedback.`;
  } else if (lvl === 'L3') {
    body = `Here is a step plan without giving away the full answer:\n1. Stop the default browser reload if handling a form.\n2. Normalize the raw input before testing it.\n3. Check emptiness and format separately with strict equality.\n4. Write clear feedback safely with \`textContent\`.`;
  } else if (lvl === 'L4') {
    body = `${opener}\n\nPartial scaffold (fill the TODO lines):\n\`\`\`js\nform.addEventListener('submit', (event) => {\n  event.preventDefault();\n  const value = input.value.trim();\n  // TODO: guard against empty string using ===\n  // TODO: validate format and display via textContent\n});\n\`\`\``;
  } else {
    body = `${opener}\n\nWorked example unlocked at L5:\n\`\`\`js\nconst emailPattern = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;\nform.addEventListener('submit', (event) => {\n  event.preventDefault();\n  const email = emailInput.value.trim();\n  if (email === '') {\n    errorBox.textContent = 'Please enter your email address.';\n    return;\n  }\n  errorBox.textContent = emailPattern.test(email) ? 'Valid email.' : 'Invalid email format.';\n});\n\`\`\``;
  }

  return {
    reply: `${opener}\n\n${body}`,
    understanding_check_prompt: `In your own words, what is the key difference between ${passage ? `"${passage.title}"` : concept} and skipping input normalization?`,
    understanding_check_kind: 'explain_back',
    source_mode: 'template_fallback',
  };
}
