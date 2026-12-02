// Checks what the browser sends before anything reaches the API.

export type Msg = { role: 'user' | 'assistant'; content: string };

const MAX_MESSAGES = 200;
const MAX_CHARS = 400_000;
const MODEL_ID = /^[A-Za-z0-9._:/-]{1,200}$/;

export function parseBody(body: unknown): { model: string; messages: Msg[] } | string {
  if (!body || typeof body !== 'object') return 'Send JSON with a model and messages.';
  const { model, messages } = body as { model?: unknown; messages?: unknown };
  if (typeof model !== 'string' || !MODEL_ID.test(model)) return 'Pick a model.';
  if (!Array.isArray(messages) || messages.length === 0) return 'Send at least one message.';
  if (messages.length > MAX_MESSAGES) return 'This chat is too long. Start a new one.';
  let chars = 0;
  const clean: Msg[] = [];
  for (const m of messages) {
    if (!m || typeof m !== 'object') return 'Each message needs a role and content.';
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return 'Each message needs a role and content.';
    chars += content.length;
    clean.push({ role, content });
  }
  if (chars > MAX_CHARS) return 'This chat is too long. Start a new one.';
  if (clean[clean.length - 1].role !== 'user') return 'The last message must be yours.';
  return { model, messages: clean };
}
