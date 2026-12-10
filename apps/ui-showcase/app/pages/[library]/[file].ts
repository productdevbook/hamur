import { island, useRoute } from '@hamur/adapter-html'
import { examplesOf } from '../../examples.ts'

/** One example in one library, alone on the page. */
export default function Example(): string {
  const { library, file } = useRoute().params as { library: string; file: string }
  const example = examplesOf(library)[file]
  return `<main><h1>${file} in ${library}</h1>${example ? island(example, {}, { on: 'load' }) : ''}</main>`
}
