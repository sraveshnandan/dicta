import { docs, legal } from '@/.source';
import { loader } from 'fumadocs-core/source';

type SourceObj = ReturnType<typeof docs.toFumadocsSource>;

function resolveSource(collection: typeof docs) {
  const rawSource = collection.toFumadocsSource();
  const filesValue = (rawSource as unknown as { files: SourceObj['files'] | (() => SourceObj['files']) }).files;
  const resolvedFiles = typeof filesValue === 'function' ? filesValue() : filesValue;
  return { files: resolvedFiles } as unknown as SourceObj;
}

export const source = loader({
  baseUrl: '/docs',
  source: resolveSource(docs),
});

export const legalSource = loader({
  baseUrl: '/',
  source: resolveSource(legal),
});
