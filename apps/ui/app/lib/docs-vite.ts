/**
 * The docs pages' build side: `virtual:docs/hosts` maps each showcase example that is not a
 * component of its own to the page it is shown on. The map is computed here from the generated API
 * (`scripts/ui/reports/docs`), so a page's `load`, which runs in the browser too, reads one small
 * module and not every component's report.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { VitePluginLike } from '@hamur/vite-compat'
import { frameworks } from '../../../ui-showcase/src/site.ts'
import { codeURL, extraEntries, hostOf, pages } from './pages.ts'

const ID = 'virtual:docs/hosts'
const REPORTS = fileURLToPath(new URL('../../../../scripts/ui/reports/docs/', import.meta.url))
const HTML_ISLANDS = fileURLToPath(new URL('../../../ui-examples/app/islands/html/', import.meta.url))

const read = <T>(name: string) => JSON.parse(readFileSync(`${REPORTS}${name}.json`, 'utf8')) as T

function hostMap() {
  const rows = read<{ components: { id: string }[] }>('index').components
  const all = rows.flatMap(({ id }) => {
    const data = read<{ parts?: { name: string }[] } | null>(id)
    return data?.parts ? [{ id, parts: data.parts.map((p) => p.name) }] : []
  })
  return Object.fromEntries(extraEntries.map((entry) => [entry.id, hostOf(entry, all)]))
}

export function docsHosts(): VitePluginLike {
  return {
    name: 'docs-hosts',
    resolveId: { filter: { id: /^virtual:docs\/hosts$/ }, handler: (source: string) => `\0${source}` },
    load: (id: string) => (id === `\0${ID}` ? `export const hosts = ${JSON.stringify(hostMap())}` : null),
  }
}

/** Every page's code file (`codeURL`): one per library, and Web's where the page has an html island. */
export function docsCodePaths(): string[] {
  const web = new Set(readdirSync(HTML_ISLANDS).flatMap((name) => (name.endsWith('.ts') ? [name.slice(0, -3)] : [])))
  return pages.flatMap((page) =>
    [...frameworks.map((f) => f.id), ...(page.file && web.has(page.file) ? ['web'] : [])].map((id) =>
      codeURL(page.id, id),
    ),
  )
}
