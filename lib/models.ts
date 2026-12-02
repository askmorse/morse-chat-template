import { baseUrl } from './morse';

// What the browser gets for each model: no prices, no hosts, nothing else.
export type Model = {
  id: string;
  label: string;
  uncensored: boolean;
  tiers: string[];
  context: number;
};

type RawModel = {
  id?: unknown;
  label?: unknown;
  name?: unknown;
  type?: unknown;
  uncensored?: unknown;
  superseded_by?: unknown;
  tiers?: Array<{ tier?: unknown; context_tokens?: unknown }>;
};

export function toModel(m: RawModel): Model | null {
  if (typeof m.id !== 'string' || !m.id) return null;
  if (m.type && m.type !== 'chat') return null;
  if (m.superseded_by) return null;
  const tiers = Array.isArray(m.tiers) ? m.tiers : [];
  return {
    id: m.id,
    label: typeof m.label === 'string' && m.label ? m.label : typeof m.name === 'string' && m.name ? m.name : m.id,
    uncensored: m.uncensored === true,
    tiers: tiers.map((t) => (typeof t.tier === 'string' ? t.tier : '')).filter(Boolean),
    context: Math.max(0, ...tiers.map((t) => (typeof t.context_tokens === 'number' ? t.context_tokens : 0))),
  };
}

// Uncensored models first, each group in the order the API lists them.
export function sortModels(models: Model[]): Model[] {
  return [...models.filter((m) => m.uncensored), ...models.filter((m) => !m.uncensored)];
}

// The model a new chat starts on: MORSE_DEFAULT_MODEL if it's live, else the
// first uncensored model the API lists, else the first model.
export function pickDefault(models: Model[], preferred = process.env.MORSE_DEFAULT_MODEL || ''): string {
  if (preferred && models.some((m) => m.id === preferred)) return preferred;
  return (models.find((m) => m.uncensored) || models[0])?.id || '';
}

// The live list, read on every page load. It's public: no key is sent.
export async function fetchModels(fetchImpl: typeof fetch = fetch): Promise<Model[]> {
  const res = await fetchImpl(`${baseUrl()}/models`, {
    cache: 'no-store',
    redirect: 'error',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`The model list answered ${res.status}.`);
  const body = (await res.json()) as { data?: RawModel[] } | RawModel[];
  const raw = Array.isArray(body) ? body : body.data || [];
  return sortModels(raw.map(toModel).filter((m): m is Model => m !== null));
}
