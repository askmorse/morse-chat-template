import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/chat/route';

// The chat route against a mocked Morse API: no network, no key needed.

function sse(chunks: object[]): Response {
  const body = chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n';
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

const chunk = (delta: object, finish: string | null = null) => ({
  id: 'chatcmpl-test',
  object: 'chat.completion.chunk',
  created: 1,
  model: 'test/model-uncensored',
  choices: [{ index: 0, delta, finish_reason: finish }],
});

function post(body: unknown): Request {
  return new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function lines(res: Response): Promise<Array<{ t: string; v: string }>> {
  const text = await res.text();
  return text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

const ok = { model: 'test/model-uncensored', messages: [{ role: 'user', content: 'hi' }] };

describe('POST /api/chat', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubEnv('MORSE_API_KEY', 'sk_morse_test_not_real');
    vi.stubEnv('MORSE_BASE_URL', '');
    vi.stubEnv('MORSE_SYSTEM_PROMPT', '');
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('streams reasoning and text from the Morse API, with the key on the server', async () => {
    fetchMock.mockResolvedValue(
      sse([
        chunk({ role: 'assistant', content: '' }),
        chunk({ reasoning: 'Thinking it over.' }),
        chunk({ content: 'Hello' }),
        chunk({ content: ' there.' }),
        chunk({}, 'stop'),
      ]),
    );

    const res = await POST(post(ok));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/x-ndjson');
    expect(await lines(res)).toEqual([
      { t: 'reasoning', v: 'Thinking it over.' },
      { t: 'text', v: 'Hello' },
      { t: 'text', v: ' there.' },
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(url)).toBe('https://inference.trymorse.ai/v1/chat/completions');
    expect(init.redirect).toBe('error');
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer sk_morse_test_not_real');
    const sent = JSON.parse(String(init.body));
    expect(sent).toMatchObject({ model: 'test/model-uncensored', stream: true, messages: [{ role: 'user', content: 'hi' }] });
  });

  it('adds MORSE_SYSTEM_PROMPT first when set', async () => {
    vi.stubEnv('MORSE_SYSTEM_PROMPT', 'Answer briefly.');
    fetchMock.mockResolvedValue(sse([chunk({ content: 'ok' }, 'stop')]));
    await (await POST(post(ok))).text();
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(sent.messages[0]).toEqual({ role: 'system', content: 'Answer briefly.' });
  });

  it('explains a rejected key in plain words', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { message: 'invalid api key', type: 'invalid_request_error', code: 'invalid_api_key' } }, { status: 401 }),
    );
    const res = await POST(post(ok));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/MORSE_API_KEY/);
  });

  it('points to the console when the account needs credits', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { message: 'insufficient balance', type: 'billing', code: 'insufficient_balance' } }, { status: 402 }),
    );
    const res = await POST(post(ok));
    expect(res.status).toBe(402);
    expect((await res.json()).error).toMatch(/console\.trymorse\.ai/);
  });

  it('refuses to run without a key, and never calls the API', async () => {
    vi.stubEnv('MORSE_API_KEY', '');
    const res = await POST(post(ok));
    expect(res.status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects malformed requests before they reach the API', async () => {
    for (const body of [
      {},
      { model: 'm', messages: [] },
      { model: 'bad model id!', messages: [{ role: 'user', content: 'x' }] },
      { model: 'm', messages: [{ role: 'system', content: 'x' }] },
      { model: 'm', messages: [{ role: 'user', content: 'x' }, { role: 'assistant', content: 'y' }] },
    ]) {
      expect((await POST(post(body))).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
