import Chat from '@/components/Chat';
import { fetchModels, pickDefault, type Model } from '@/lib/models';
import { hasKey } from '@/lib/morse';

// Read the live model list on every visit, so new models show up on their own.
export const dynamic = 'force-dynamic';

export default async function Page() {
  let models: Model[] = [];
  let modelsError = '';
  try {
    models = await fetchModels();
  } catch {
    modelsError = 'Could not load the model list from the Morse API. Reload to try again.';
  }
  return <Chat models={models} defaultModel={pickDefault(models)} hasKey={hasKey()} modelsError={modelsError} />;
}
