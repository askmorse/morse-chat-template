import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchModels, pickDefault } from '@/lib/models';

const list = {
  data: [
    { id: 'lab/standard-a', label: 'Standard A', type: 'chat', tiers: [{ tier: 'private', context_tokens: 131072, providers: ['host-x'], price: { completion_micros_per_mtok: 1 } }] },
    { id: 'lab/uncensored-a', label: 'Uncensored A', type: 'chat', uncensored: true, tiers: [{ tier: 'private', context_tokens: 1048576, providers: ['host-y'] }, { tier: 'tee' }] },
    { id: 'lab/old-uncensored', label: 'Old', type: 'chat', uncensored: true, superseded_by: 'lab/uncensored-a' },
    { id: 'lab/embed', label: 'Embed', type: 'embedding' },
    { id: 'lab/uncensored-b', label: 'Uncensored B', type: 'chat', uncensored: true },
  ],
};

describe('the live model list', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('lists current chat models, uncensored first, and keeps nothing about hosts or prices', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(list));
    const models = await fetchModels(fetchMock as unknown as typeof fetch);
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://inference.trymorse.ai/v1/models');
    expect(models.map((m) => m.id)).toEqual(['lab/uncensored-a', 'lab/uncensored-b', 'lab/standard-a']);
    expect(models[0]).toEqual({ id: 'lab/uncensored-a', label: 'Uncensored A', uncensored: true, tiers: ['private', 'tee'], context: 1048576 });
    expect(JSON.stringify(models)).not.toMatch(/host-|price|providers/);
  });

  it('starts new chats on the first uncensored model, unless MORSE_DEFAULT_MODEL names a live one', async () => {
    const models = await fetchModels((async () => Response.json(list)) as unknown as typeof fetch);
    expect(pickDefault(models, '')).toBe('lab/uncensored-a');
    expect(pickDefault(models, 'lab/standard-a')).toBe('lab/standard-a');
    expect(pickDefault(models, 'lab/gone')).toBe('lab/uncensored-a');
    expect(pickDefault([], '')).toBe('');
  });
});
