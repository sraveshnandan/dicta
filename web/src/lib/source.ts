import { docs } from '@/.source';
import { loader } from 'fumadocs-core/source';

type SourceObj = ReturnType<typeof docs.toFumadocsSource>;
const rawSource = docs.toFumadocsSource();
const filesValue = (rawSource as unknown as { files: SourceObj['files'] | (() => SourceObj['files']) }).files;
const resolvedFiles = typeof filesValue === 'function' ? filesValue() : filesValue;

export const source = loader({
  baseUrl: '/docs',
  source: { files: resolvedFiles } as unknown as SourceObj,
});
