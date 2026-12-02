// Plain-words messages for the errors people actually hit.

export const KEY_URL = 'https://trymorse.ai/inference';
export const CONSOLE_URL = 'https://console.trymorse.ai';

const LOCKED = new Set(['insufficient_balance', 'model_requires_plan', 'key_spend_limit_reached']);

export function friendlyError(status: number | undefined, code: string | undefined, message: string | undefined): string {
  if (status === 401) return 'The API key was not accepted. Check MORSE_API_KEY.';
  if ((code && LOCKED.has(code)) || status === 402) {
    return `This model needs credits on your account. Add them at ${CONSOLE_URL}, or pick another model.`;
  }
  if (status === 403) return `This key can't use that model. Check the key's settings at ${CONSOLE_URL}, or pick another model.`;
  if (status === 404) return 'That model is not available right now. Pick another one.';
  if (status === 429) return 'Too many requests at once. Wait a moment and try again.';
  return message || 'Something went wrong. Try again.';
}
