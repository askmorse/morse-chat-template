import { describe, expect, it } from 'vitest';
import { POST } from '@/app/api/chat/route';
import { fetchModels, pickDefault } from '@/lib/models';

// One real streamed answer through the route, on the default (uncensored)
// model. Runs only with MORSE_LIVE=1 and a real MORSE_API_KEY:
//   MORSE_API_KEY=sk_morse_... npm run test:live

const live = process.env.MORSE_LIVE === '1' && !!process.env.MORSE_API_KEY;

describe.skipIf(!live)('live', () => {
  it('streams an answer from the first uncensored model', { timeout: 120_000 }, async () => {
    const models = await fetchModels();
    const model = pickDefault(models, '');
    expect(models.find((m) => m.id === model)?.uncensored).toBe(true);

    const res = await POST(
      new Request('http://localhost/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with exactly one word: ready' }] }),
      }),
    );
    expect(res.status).toBe(200);

    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let chunks = 0;
    let raw = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks++;
      raw += dec.decode(value, { stream: true });
    }
    const events = raw.split('\n').filter(Boolean).map((l) => JSON.parse(l) as { t: string; v: string });
    const text = events.filter((e) => e.t === 'text').map((e) => e.v).join('');
    console.log(`live: ${model} streamed ${events.length} events in ${chunks} chunks: ${JSON.stringify(text.trim().slice(0, 80))}`);
    expect(events.some((e) => e.t === 'error')).toBe(false);
    expect(text.trim().length).toBeGreaterThan(0);
  });
});
