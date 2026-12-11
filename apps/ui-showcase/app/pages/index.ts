import type { PageMeta } from 'hamur/app'
import { island } from '@hamur/adapter-html'
import { LIBRARIES, examplesOf } from '../examples.ts'

/** Every example is an island, the web ones too, which are the page's own library. */
export const meta = { hydrate: 'islands' } satisfies PageMeta

/** Every example of `../ui-examples`, each library's beside the others. */
export default function Showcase(): string {
  const files = Object.keys(examplesOf('react')).toSorted()
  const head = LIBRARIES.map((library) => `<th scope="col">${library}</th>`).join('')
  const rows = files.map((file) => {
    const cells = LIBRARIES.map((library) => {
      const example = examplesOf(library)[file]
      return `<td data-library="${library}">${example ? `<a href="/${library}/${file}">alone</a>${island(example, {}, { on: 'visible' })}` : ''}</td>`
    })
    return `<tr><th scope="row">${file}</th>${cells.join('')}</tr>`
  })
  return `<header><a href="/names">Name it</a></header><main><h1>Examples</h1><table><thead><tr><th></th>${head}</tr></thead><tbody>${rows.join('')}</tbody></table></main>`
}
