/**
 * Everything one component's page needs, read at build time (the page's read runs while the
 * page is prerendered) and sent with the page. Only this component's numbers go in, and none of
 * upstream's: `perf.json`'s `upstream-react` and `react-upstream` columns are dropped here.
 */
/// <reference path="./ui-virtual.d.ts" />
import { hosts } from 'virtual:docs/hosts'
import { readExample, type Library } from './examples'
import { fileOf, frameworks, type FrameworkInfo } from '../../../ui-showcase/src/site'
import {
  loadComponent,
  loadContent,
  loadHistory,
  loadIndex,
  loadPerf,
  loadPerfMachine,
  loadSizes,
  loadTestsByComponent,
  type ComponentData,
  type ComponentHistory,
  type Fw,
  type History,
  type IndexRow,
  type Perf,
  type Size,
} from './data'
import { keyRowsOf, linkedKeys, type KeyRow } from './keys'
import type { MdFile } from './md'
import type { MetricsInput } from './metrics'
import { extraEntries, pageOf, type DocPage } from './pages'
import type { Ctx } from './sections'
import { partTree, usageSource } from './source'
import { hasWebExample, readWebExample, webFramework } from './web'

const UPSTREAM = new Set(['upstream-react', 'react-upstream'])

export interface PageData {
  id: string
  data: ComponentData | null
  row: IndexRow | null
  content: MdFile | null
  hist: ComponentHistory | null
  history: History
  perf: Perf
  perfMachine: string
  sizes: Record<string, Record<string, Size>>
  tests: MetricsInput['testsByComponent']
  /**
   * Each framework's example file as written (with its play marks); for a page without an example,
   * the usage code generated from the data, with the same marks.
   */
  source: Record<string, string>
  /** Showcase examples that are not a component of their own and use this one's parts. */
  extras: { id: string; label: string; how: string; file: string; source: Record<string, string> }[]
  order: string[]
  tree: { part: string; depth: number }[]
  /** The keyboard rows of the example's stage: this component's, then those it points to. */
  keys: KeyRow[]
  /** The components those rows are of, this one first. */
  keysOf: string[]
}

function only<T>(record: Record<string, Record<string, T>>, id: string) {
  const out: Record<string, Record<string, T>> = {}
  for (const [key, value] of Object.entries(record ?? {})) {
    if (UPSTREAM.has(key)) continue
    out[key] = id in (value ?? {}) ? { [id]: value[id] } : {}
  }
  return out
}

/** The page an extra showcase entry (`filterable-menu`) redirects to, or null. */
export const redirectOf = (id: string) => hosts[id] ?? null

const readSource = async (page: string, fw: { id: string }, file: string) =>
  fw.id !== 'web'
    ? readExample(page, fw.id as Library, file)
    : hasWebExample(file)
      ? readWebExample(file)
      : ''

/** The keyboard rows of a component and of the ones its table names, and their ids. */
export async function loadKeys(id: string) {
  const content = await loadContent(id)
  const linked = await Promise.all(
    linkedKeys(content)
      .filter((other) => other !== id && pageOf(other))
      .map(async (other) => ({ id: other, rows: keyRowsOf(await loadContent(other)) })),
  )
  return {
    keys: [...keyRowsOf(content), ...linked.flatMap((one) => one.rows)],
    keysOf: [id, ...linked.map((one) => one.id)],
  }
}

export async function loadPage(id: string): Promise<PageData | null> {
  const comp = pageOf(id)
  if (!comp) return null
  const file = comp.file
  const sourceOf = (name: string) => Promise.all(frameworks.map((f) => readSource(id, f, name)))
  const hosted = extraEntries.filter((entry) => hosts[entry.id] === id)
  const [index, data, content, history, perf, perfMachine, sizes, tbc, own, web, ...extraSources] =
    await Promise.all([
      loadIndex(),
      loadComponent(id),
      loadContent(id),
      loadHistory(),
      loadPerf(),
      loadPerfMachine(),
      loadSizes(),
      loadTestsByComponent(),
      file ? sourceOf(file) : null,
      // Web's example, where the showcase has one (lib/web.ts); the page shows the Web entry then.
      file ? readSource(id, webFramework, file) : '',
      ...hosted.map((entry) => sourceOf(fileOf(entry))),
    ])
  const name = data?.component ?? comp.label.replace(/\s+/g, '')
  const source: Record<string, string> = {}
  frameworks.forEach((f, i) => {
    source[f.id] = own ? own[i] : data ? usageSource(data, id, f.id as Fw) : ''
  })
  if (web) source.web = web
  const extras = hosted.map((entry, i) => ({
    id: entry.id,
    label: entry.label,
    how: `${entry.blurb} ${entry.more}`.trim(),
    file: fileOf(entry),
    source: Object.fromEntries(frameworks.map((f, n) => [f.id, extraSources[i]![n]])),
  }))
  const tree = data
    ? file
      ? partTree(source.react, name).filter((t) => data.parts.some((p) => p.name === t.part))
      : data.parts.map((p) => ({ part: p.name, depth: 0 }))
    : []
  const order = data
    ? [
        ...tree.map((t) => t.part),
        ...data.parts.map((p) => p.name).filter((n) => !tree.some((t) => t.part === n)),
      ]
    : []
  const trimmed: Perf = {
    ...perf,
    sizes: {
      ...perf.sizes,
      components: Object.fromEntries(
        Object.entries(perf.sizes.components)
          .filter(([k]) => !UPSTREAM.has(k))
          .map(([k, v]) => [
            k,
            { ...v, components: id in v.components ? { [id]: v.components[id] } : {} },
          ]),
      ),
      runtime: Object.fromEntries(
        Object.entries(perf.sizes.runtime).filter(([k]) => !UPSTREAM.has(k)),
      ),
    },
    runtime: {
      ...perf.runtime,
      timing: only(perf.runtime.timing, id),
      memory: only(perf.runtime.memory, id),
    },
  }
  return {
    id,
    data,
    row: index.find((r) => r.id === id) ?? null,
    content,
    hist: history.components[id] ?? null,
    history: { ...history, components: {} },
    perf: trimmed,
    perfMachine,
    sizes: only(sizes, id),
    tests: tbc.components[id] ?? null,
    source,
    extras,
    order,
    tree,
    ...(await loadKeys(id)),
  }
}

/** The sections' context for one framework. */
export function ctxOf(page: PageData, comp: DocPage, fw: FrameworkInfo): Ctx {
  return {
    comp,
    fw,
    fwId: fw.id as Fw,
    data: page.data,
    row: page.row,
    content: page.content,
    hist: page.hist,
    metrics: {
      id: page.id,
      label: comp.label,
      fw: fw.id as Fw,
      history: page.history,
      perf: page.perf,
      perfMachine: page.perfMachine,
      sizes: page.sizes,
      testsByComponent: page.tests,
    },
    order: page.order,
    tree: page.tree,
  }
}
