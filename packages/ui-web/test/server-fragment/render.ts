/**
 * `renderFragment` on the server, for `test/server-fragment.test.ts`: reads `{ html, entries }` as
 * JSON on stdin, imports each entry (`switch`), and writes the fragment it renders.
 */
import { text } from 'node:stream/consumers'

const { html, entries } = JSON.parse(await text(process.stdin)) as {
  html: string
  entries: string[]
}
for (const entry of entries) await import(`../../src/${entry}/index.ts`)
const { renderFragment } = await import('../../src/server')
process.stdout.write(renderFragment(html))
