import type { PageMeta } from 'hamur/app'
import { island, useRoute } from '@hamur/adapter-html'
import { listExampleParams } from '#server'
import { examplesOf } from '../../examples.ts'

/** Every example is an island, the web ones too, which are the page's own library. */
export const meta = { hydrate: 'islands', dynamicParams: false } satisfies PageMeta
export const entries = listExampleParams

/** One example in one library, alone on the page. */
export default function Example(): string {
  const { library, file } = useRoute().params as { library: string; file: string }
  const example = examplesOf(library)[file]
  return `<main><h1>${file} in ${library}</h1>${example ? island(example, {}, { on: 'load' }) : ''}</main>`
}
