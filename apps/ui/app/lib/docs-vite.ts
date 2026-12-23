/**
 * The docs pages' build side: `virtual:docs/hosts` maps each showcase example that is not a
 * component of its own to the page it is shown on. The map is computed here from the generated API
 * (`scripts/ui/reports/docs`), so a page's read takes one small module and not every
 * component's report.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { VitePluginLike } from '@hamur/vite-compat'
import { frameworks } from '../../../ui-showcase/src/shared.ts'
import { fileOf } from '../../../ui-showcase/src/site.ts'
import { extraEntries, hostOf } from './extra-entries.ts'
import { codeURL, coming, pages } from './pages.ts'

const ID = 'virtual:docs/hosts'
const REPORTS = fileURLToPath(new URL('../../../../scripts/ui/reports/docs/', import.meta.url))
const EXAMPLES = fileURLToPath(new URL('../../../ui-examples/app/', import.meta.url))
const HTML_ISLANDS = `${EXAMPLES}islands/html/`

const read = <T>(name: string) => JSON.parse(readFileSync(`${REPORTS}${name}.json`, 'utf8')) as T

function hostMap() {
  const rows = read<{ components: { id: string }[] }>('index').components
  const all = rows.flatMap(({ id }) => {
    const data = read<{ parts?: { name: string }[] } | null>(id)
    return data?.parts ? [{ id, parts: data.parts.map((p) => p.name) }] : []
  })
  return Object.fromEntries(extraEntries.map((entry) => [entry.id, hostOf(entry, all)]))
}

/** Writes `reports/docs/history.json` (git is its source, so it is not committed) before every build and dev start. */
export function docsHistory(): VitePluginLike {
  const script = fileURLToPath(new URL('../../../../scripts/ui/docs/history.ts', import.meta.url))
  return {
    name: 'docs-history',
    buildStart() {
      const run = spawnSync('bun', [script], { encoding: 'utf8' })
      if (run.status !== 0) throw new Error(`docs history failed:\n${run.stdout}${run.stderr}`)
    },
  }
}

export function docsHosts(): VitePluginLike {
  return {
    name: 'docs-hosts',
    resolveId: { filter: { id: /^virtual:docs\/hosts$/ }, handler: (source: string) => `\0${source}` },
    load: (id: string) => (id === `\0${ID}` ? `export const hosts = ${JSON.stringify(hostMap())}` : null),
  }
}

/** `pages-list.ts` as the lists it computes, for the browser and the server. */
export function docsPages(): VitePluginLike {
  return {
    name: 'docs-pages',
    load: {
      filter: { id: /\/app\/lib\/pages-list\.ts$/ },
      handler: () => `export const pages = ${json(pages)}\nexport const coming = ${json(coming)}`,
    },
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

/** Where each library keeps its examples: the folder and the extension, as the examples' own globs read them. */
const LIBRARIES = [
  { id: 'react', ext: 'tsx' },
  { id: 'vue', ext: 'vue' },
  { id: 'svelte', ext: 'svelte' },
  { id: 'solid', ext: 'tsx' },
  { id: 'angular', ext: 'ts' },
] as const

const json = (value: unknown) => JSON.stringify(value)

/** The example files of each docs page (the page's own and the ones hosted on it), by page id. */
export function exampleFiles(): Map<string, Set<string>> {
  const rows = read<{ components: { id: string }[] }>('index').components
  const all = rows.flatMap(({ id }) => {
    const data = read<{ parts?: { name: string }[] } | null>(id)
    return data?.parts ? [{ id, parts: data.parts.map((p) => p.name) }] : []
  })
  const pageOfFile = new Map<string, string>()
  for (const page of pages) if (page.file) pageOfFile.set(page.file, page.id)
  for (const entry of extraEntries) {
    const host = hostOf(entry, all)
    if (host) pageOfFile.set(fileOf(entry), host)
  }
  const byPage = new Map<string, Set<string>>()
  for (const { id } of pages) byPage.set(id, new Set())
  for (const { id, ext } of LIBRARIES) {
    for (const name of readdirSync(`${EXAMPLES}islands/${id}/`)) {
      if (name.startsWith('_') || !name.endsWith(`.${ext}`)) continue
      const file = name.slice(0, -ext.length - 1)
      const page = pageOfFile.get(file)
      if (page) byPage.get(page)?.add(file)
    }
  }
  return byPage
}

/** The stylesheet a page's examples share, `styles/<file>.css` of the layer, or null where it has none. */
export const stylesOf = (id: string) => {
  const file = pages.find((page) => page.id === id)?.file
  const path = `${EXAMPLES}styles/${file}.css`
  return file && existsSync(path) ? path : null
}

const EXAMPLES_ID = /^virtual:docs\/(examples|sources)(\/.*)?$/

/**
 * `virtual:docs/examples` lists a loader of the examples' module of each docs page, and
 * `virtual:docs/examples/<page>` is that module: the page's examples by library and file name, each
 * loaded when a page renders it, and the URL of the page's stylesheet. `virtual:docs/sources/<page>`
 * holds the same examples' source as written and the same URL, so what reads those takes no component
 * along. A page therefore loads its own examples only.
 */
export function docsExamples(): VitePluginLike {
  const files = exampleFiles()
  const list = () => [...files].filter(([, set]) => set.size > 0).map(([id]) => id)
  return {
    name: 'docs-examples',
    resolveId: { filter: { id: EXAMPLES_ID }, handler: (source: string) => `\0${source}` },
    load(id: string) {
      const [, kind, page] = /^\0virtual:docs\/(examples|sources)(?:\/(.*))?$/.exec(id) ?? []
      if (!kind) return null
      if (!page) {
        const entries = (name: string) =>
          list().map((p) => `${json(p)}: () => import(${json(`virtual:docs/${name}/${p}`)})`)
        return `export const registries = { ${entries('examples').join(', ')} }\nexport const sources = { ${entries('sources').join(', ')} }`
      }
      const own = files.get(page)
      if (!own) return null
      const path = (library: (typeof LIBRARIES)[number], file: string) =>
        `${EXAMPLES}islands/${library.id}/${file}.${library.ext}`
      const present = (library: (typeof LIBRARIES)[number]) =>
        [...own].filter((file) => existsSync(path(library, file))).sort()
      const styles = stylesOf(page)
      const stylesheet = `${styles ? `import styles from ${json(`${styles}?url`)}` : 'const styles = null'}\nexport { styles }`
      if (kind === 'sources') {
        const text = Object.fromEntries(
          LIBRARIES.map((library) => [
            library.id,
            Object.fromEntries(
              present(library).map((file) => [file, readFileSync(path(library, file), 'utf8')]),
            ),
          ]),
        )
        return `${stylesheet}\nexport default ${json(text).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')}`
      }
      const loaders = LIBRARIES.map(
        (library) =>
          `${json(library.id)}: { ${present(library)
            .map(
              (file) =>
                `${json(file)}: () => import(${json(path(library, file))}).then((module) => module.default)`,
            )
            .join(', ')} }`,
      )
      return `${stylesheet}\nexport const examples = { ${loaders.join(', ')} }`
    },
  }
}
