// Find a gift as a chat: the pure logic of the web's gift-collective/components/find/chatLogic.ts (and the
// example pool from options.ts), copied for the shop app. Keep it in step with those files. Left out on purpose:
// the web's catalogue padding/fallback (the app doesn't hold the whole catalogue) and the thinking-trace steps.

export const MAX_GIFT_CHATS = 3;
export const MAX_QUERY_LEN = 500;
export const MAX_RECOMMENDED_CARDS = 4;
export const MAX_HISTORY_TURNS = 8;
export const MAX_HISTORY_CHARS = 600;

export type FindCard = {
  id: string;
  slug?: string;
  title: string;
  brand?: string;
  price?: number | null;
  price_label?: string;
  image?: string;
  reason?: string;
  reasons?: string[];
  conf?: string;
  fit?: string;
  outside_budget?: boolean;
};

export type BespokeOffer = {
  level?: 'strong' | 'quiet';
  message?: string;
  title?: string;
  brief?: string;
  occasion?: string;
  budget_min?: number | null;
  budget_max?: number | null;
};

export type FindApiResponse = {
  view?: 'results' | 'grouped' | 'questions' | 'unavailable';
  query?: string;
  heading?: string;
  agent_msg?: string | null;
  weak_note?: string;
  error?: string;
  message?: string;
  note?: string;
  claim_note?: string;
  gone?: string[];
  budget?: number | null;
  budget_label?: string | null;
  results?: FindCard[];
  gift_set?: { parts: FindCard[]; total?: number; budget?: number | null } | null;
  parts?: FindCard[];
  bespoke?: BespokeOffer | null;
  carry?: { name: string; count: number }[];
  guardrail_blocked?: boolean;
  /** One question from the concierge that moves the chat forward. */
  follow_up?: string;
  /** A conversational turn (reply only): show it without product cards. */
  chat_only?: boolean;
};

/** Named so it doesn't clash with the bespoke form's `BespokeDraft` in api.ts. */
export type ChatBespokeDraft = {
  title: string;
  brief: string;
  occasion?: string;
  budgetMin?: number;
  budgetMax?: number;
};

export type ChatMessage =
  | { id: string; role: 'user'; turn: number; text: string; budget: number | null }
  | {
      id: string;
      role: 'assistant';
      turn: number;
      kind: 'gifts' | 'bespoke' | 'error';
      intro: string;
      remembering?: string;
      notes?: string[];
      cards?: FindCard[];
      bespokeDraft?: ChatBespokeDraft;
      errorText?: string;
      guardrailBlocked?: boolean;
      followUp?: string;
    };

export type ChatTurn = { role: 'user' | 'assistant'; text: string };

/** True from the 4th gift round on, when the chat offers "Ask our vendors" instead. */
export function isBespokeTurn(userTurnNumber: number): boolean {
  return userTurnNumber > MAX_GIFT_CHATS;
}

/** The user's messages so far joined in order, within the API's 500-character query limit. */
export function buildContextualQuery(messages: string[], maxLen = MAX_QUERY_LEN): string {
  const clean = messages.map(m => m.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0].slice(0, maxLen);

  const joined = clean.join('. ');
  if (joined.length <= maxLen) return joined;

  // Keep the first prompt's core and the newest refinement intact when trimming.
  const latest = clean[clean.length - 1];
  if (latest.length >= maxLen) return latest.slice(0, maxLen);

  const separator = '. ';
  const budgetForEarlier = maxLen - latest.length - separator.length;
  if (budgetForEarlier <= 0) return latest.slice(0, maxLen);

  const earlier = clean.slice(0, -1).join(separator);
  return `${earlier.slice(0, budgetForEarlier).trim()}${separator}${latest}`.slice(0, maxLen);
}

export function buildAssistantCopy(
  turn: number,
  userMessages: string[],
  data: FindApiResponse,
  hasCards: boolean,
): { intro: string; remembering?: string; notes: string[] } {
  const notes = [...(data.gone || []), data.weak_note || '', data.claim_note || '', data.note || '']
    .map(s => s.trim())
    .filter(Boolean);

  if (!hasCards) {
    return {
      intro: data.agent_msg || data.error || data.message || "I couldn't find an exact ready-to-ship match for that yet. Try sharing a little more about the occasion, style, or budget.",
      remembering: turn > 1 ? userMessages.slice(0, -1).join(' · ') : undefined,
      notes,
    };
  }
  if (turn === 1) {
    return { intro: data.agent_msg || 'Here are hand-picked gift ideas from our independent makers for your request:', notes };
  }
  if (turn === 2) {
    return {
      intro: data.agent_msg || 'Keeping your first request in mind and adding your new preferences, here are updated gift ideas:',
      remembering: userMessages[0],
      notes,
    };
  }
  return {
    intro: data.agent_msg || 'Using everything you have shared across all three chats, here are our closest gift recommendations:',
    remembering: userMessages.slice(0, -1).join(' · '),
    notes,
  };
}

const OCCASION_HINTS: [RegExp, string][] = [
  [/\bdiwali\b/i, 'Diwali'],
  [/\bwedding\b/i, 'Wedding'],
  [/\bbirthday\b/i, 'Birthday'],
  [/\banniversary\b/i, 'Anniversary'],
  [/\bhousewarming\b/i, 'Housewarming'],
  [/\brakhi\b/i, 'Rakhi'],
  [/\bchristmas\b/i, 'Christmas'],
  [/\bthank\s*you\b/i, 'Thank you'],
];

/** A rupee budget written in words ("Under ₹1,500", "below 2500", "around 3k"), or null. */
export function extractBudgetFromText(text: string): number | null {
  const kMatch = text.match(/(?:under|below|up\s*to|within|around|budget|max|₹|rs\.?|inr)\s*₹?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1]) * 1000);
    if (Number.isFinite(val) && val >= 200 && val <= 500000) return val;
  }
  const numMatch = text.match(/(?:under|below|up\s*to|within|around|budget|max|₹|rs\.?|inr)\s*₹?\s*([\d,]{3,7})\b/i);
  if (numMatch) {
    const val = Math.round(Number(numMatch[1].replace(/,/g, '')));
    if (Number.isFinite(val) && val >= 200 && val <= 500000) return val;
  }
  return null;
}

/** The newest message's budget wins, then the chosen chip, then any earlier message's budget. */
export function resolveEffectiveBudget(userMessages: string[], explicitBudget: number | null, latestText?: string): number | null {
  if (latestText) {
    const latestParsed = extractBudgetFromText(latestText);
    if (latestParsed) return latestParsed;
  }
  if (explicitBudget && explicitBudget > 0) return explicitBudget;
  for (let i = userMessages.length - 1; i >= 0; i--) {
    const parsed = extractBudgetFromText(userMessages[i]);
    if (parsed) return parsed;
  }
  return null;
}

/** A bespoke request drafted from the whole chat, to prefill bespoke/new. */
export function buildBespokeDraft(userMessages: string[], budget: number | null, lastBespoke?: BespokeOffer | null): ChatBespokeDraft {
  const clean = userMessages.map(m => m.trim()).filter(Boolean);
  const first = clean[0] || 'Custom gift request';
  const title = (lastBespoke?.title || first).slice(0, 120);

  const brief = ['From Find a gift chat:', ...clean.map((m, idx) => `${idx + 1}. ${m}`), 'Looking for custom ideas crafted by our makers.']
    .join('\n')
    .slice(0, 2000);

  let occasion = lastBespoke?.occasion || '';
  if (!occasion) {
    const hit = OCCASION_HINTS.find(([rx]) => rx.test(clean.join(' ')));
    if (hit) occasion = hit[1];
  }

  const budgetMax = (budget && budget > 0 ? budget : lastBespoke?.budget_max) ?? undefined;
  const budgetMin = lastBespoke?.budget_min ?? undefined;

  return {
    title,
    brief,
    ...(occasion ? { occasion } : {}),
    ...(budgetMin && budgetMin > 0 ? { budgetMin } : {}),
    ...(budgetMax && budgetMax > 0 ? { budgetMax } : {}),
  };
}

export function normalizeProductKey(s: string | undefined | null): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function collectCardsFromResponse(data: FindApiResponse): FindCard[] {
  if (Array.isArray(data.results) && data.results.length > 0) return data.results;
  if (data.gift_set?.parts && data.gift_set.parts.length > 0) return data.gift_set.parts;
  if (Array.isArray(data.parts) && data.parts.length > 0) return data.parts;
  return [];
}

export function isFinderResponseBlocked(data: FindApiResponse): boolean {
  return Boolean(data.guardrail_blocked || data.view === 'unavailable');
}

/** The finder's cards, duplicates removed, at most `limit`; none for a refused or chat-only reply. */
export function resolveCardsFromFinderResponse(data: FindApiResponse, limit = MAX_RECOMMENDED_CARDS): FindCard[] {
  if (isFinderResponseBlocked(data) || data.chat_only) return [];
  const out: FindCard[] = [];
  const seen = new Set<string>();
  for (const card of collectCardsFromResponse(data)) {
    if (out.length >= limit) break;
    const dk = `${normalizeProductKey(card.brand)}|${normalizeProductKey(card.title)}`;
    const nk = normalizeProductKey(card.title);
    if (seen.has(dk) || seen.has(nk)) continue;
    seen.add(dk);
    seen.add(nk);
    out.push(card);
  }
  return out;
}

/** User texts, skipping any whose reply a guardrail refused (those don't count and don't feed later queries). */
export function getActiveUserTexts(messages: ChatMessage[]): string[] {
  const texts: string[] = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.role !== 'user') continue;
    const next = messages[i + 1];
    if (next && next.role === 'assistant' && next.guardrailBlocked) continue;
    texts.push(msg.text);
  }
  return texts;
}

/** The last `maxTurns` user and assistant lines for the concierge, without refused or failed exchanges. */
export function buildChatHistory(messages: ChatMessage[], maxTurns = MAX_HISTORY_TURNS, maxChars = MAX_HISTORY_CHARS): ChatTurn[] {
  const out: ChatTurn[] = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.role === 'user') {
      const next = messages[i + 1];
      if (next && next.role === 'assistant' && (next.guardrailBlocked || next.kind === 'error')) continue;
      out.push({ role: 'user', text: msg.text.slice(0, maxChars) });
    } else if (!msg.guardrailBlocked && msg.kind !== 'error') {
      const text = [msg.intro, msg.followUp].filter(Boolean).join(' ').trim();
      if (text) out.push({ role: 'assistant', text: text.slice(0, maxChars) });
    }
  }
  return out.slice(-maxTurns);
}

/** Rounds that showed products; clarifying questions and small talk don't use one up. */
export function countGiftRounds(messages: ChatMessage[]): number {
  return messages.filter(m => m.role === 'assistant' && m.kind === 'gifts' && (m.cards?.length ?? 0) > 0).length;
}

/** Quick refinements under the latest gift turn, by turn number (the web's REFINEMENT_CHIPS). */
export const REFINEMENT_CHIPS: Record<number, string[]> = {
  1: ['Under ₹2,500', 'Something handmade', 'Earthy & minimal', 'Festive & traditional'],
  2: ['More personal & thoughtful', 'Eco-friendly packaging', 'Under ₹1,500', 'Luxury artisan finish'],
};

/** The composer's placeholder for the number of gift rounds so far. */
export function placeholderFor(completedTurns: number): string {
  if (completedTurns === 0) return "Describe who it's for, the occasion, or what they love…";
  if (completedTurns === 1) return 'Refine your gift (e.g. budget, colour, or style)…';
  if (completedTurns === 2) return 'One more detail to narrow it down…';
  if (completedTurns === 3) return 'Still not quite right? Ask again to connect with our vendors…';
  return 'Add any extra details for our vendors…';
}

// Requests the finder answers well; a different few are shown each time (options.ts EXAMPLE_POOL).
export const EXAMPLE_POOL: string[] = [
  'A Diwali gift for my boss, something classy, around 7-8k', 'Something for my mother, who loves wellness and self care',
  'A housewarming gift for a friend under 2000', 'Scented candles', 'A thank you gift for a client under 3000',
  'Brass diyas for Diwali puja', "Something cosy for my sister's birthday", 'A traditional wedding gift for a couple',
  'Dry fruits hamper for the office team', "A tea lover's gift for my father", 'Something minimal and modern for a new home',
  'Chocolates and candles for my wife', 'An eco-friendly gift under 1500', 'A Christmas hamper for neighbours',
  'Rakhi gift for my brother', 'A luxury gift box for a client',
];

export function pickExamples(n: number): string[] {
  return EXAMPLE_POOL.map(x => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
}
