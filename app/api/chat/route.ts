import { APIError } from 'openai';
import { friendlyError } from '@/lib/errors';
import { hasKey, morse, systemPrompt } from '@/lib/morse';
import { parseBody } from '@/lib/validate';

// Streams one answer from the Morse API. The key stays here on the server.
// Nothing is stored or logged: the conversation lives in the browser only.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

function bad(status: number, error: string) {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request): Promise<Response> {
  if (!hasKey()) return bad(500, 'MORSE_API_KEY is not set on the server.');

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return bad(400, 'Send JSON with a model and messages.');
  }
  const parsed = parseBody(body);
  if (typeof parsed === 'string') return bad(400, parsed);

  const sys = systemPrompt();
  const messages = sys ? [{ role: 'system' as const, content: sys }, ...parsed.messages] : parsed.messages;

  let stream;
  try {
    stream = await morse().chat.completions.create(
      { model: parsed.model, messages, stream: true },
      { signal: req.signal },
    );
  } catch (err) {
    if (err instanceof APIError) {
      const status = err.status && err.status >= 400 ? err.status : 502;
      return bad(status, friendlyError(err.status, err.code ?? undefined, err.message));
    }
    return bad(502, 'Could not reach the Morse API. Try again.');
  }

  // One JSON object per line: {"t":"text"|"reasoning"|"error","v":"..."}.
  const enc = new TextEncoder();
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (t: string, v: string) => controller.enqueue(enc.encode(JSON.stringify({ t, v }) + '\n'));
      try {
        for await (const chunk of stream) {
          const delta = (chunk.choices?.[0]?.delta ?? {}) as { content?: string | null; reasoning?: string; reasoning_content?: string };
          const thought = delta.reasoning ?? delta.reasoning_content;
          if (thought) send('reasoning', thought);
          if (delta.content) send('text', delta.content);
        }
      } catch (err) {
        if (!req.signal.aborted) {
          const e = err as APIError;
          send('error', friendlyError(e.status, e.code ?? undefined, 'The answer stopped early. Try again.'));
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.controller.abort();
    },
  });

  return new Response(out, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    },
  });
}
