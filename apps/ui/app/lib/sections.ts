/**
 * The component page's sections (Main3 board, BN-334: Examples, API reference, Keyboard and
 * accessibility), as data the route renders. Page code names no part and no prop: everything comes
 * from the data, the content files and the reports.
 */
import { esc, type FrameworkInfo } from '../../../ui-showcase/src/shared'
import { pages as components, type DocPage } from './pages'
import {
  SHARED_PROPS,
  hasProp,
  type ApiFw,
  type ComponentData,
  type ComponentHistory,
  type Fw,
  type IndexRow,
  type PartData,
} from './data'
import { inline, keysOf, plain, proseOf, tableOf, type MdFile } from './md'
import type { MetricsInput } from './metrics'
import type { PageData } from './model'

export interface Ctx {
  comp: DocPage
  fw: FrameworkInfo
  fwId: Fw
  data: ComponentData | null
  row: IndexRow | null
  content: MdFile | null
  hist: ComponentHistory | null
  metrics: MetricsInput
  /** Parts in page order: the example's tree first, then the rest. */
  order: string[]
  tree: { part: string; depth: number }[]
}

export const hrefOf = (fw: string, id: string, hash = '') => `/docs/${id}?framework=${fw}${hash}`

/** The first sentence of a text, for a one-line row. */
export const firstSentence = (text: string) => text.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? text

/** The page head's one line: the first sentence of the content file's Intro. */
export function introLine(ctx: Ctx) {
  const intro = ctx.content?.sections.get('Intro')
  return intro ? firstSentence(plain(intro).replace(/\s+/g, ' ').trim()) : ctx.comp.blurb
}

/* Examples: one tab per row of the content's `## Examples`, the demo's own row left out. */
export interface ExampleTab {
  key: string
  title: string
  how: string
  /** The live example standing for the row, if the showcase has one. */
  extra: { id: string; file: string; source: Record<string, string> } | null
}

/** An example's title without the component's name: "Autocomplete Async" reads "Async". */
function exampleTitle(ctx: Ctx, title: string) {
  const rest = title.startsWith(`${ctx.comp.label} `)
    ? title.slice(ctx.comp.label.length + 1)
    : title
  return rest[0].toUpperCase() + rest.slice(1)
}

export function exampleTabs(
  ctx: Ctx,
  extras: {
    id: string
    label: string
    how: string
    file: string
    source: Record<string, string>
  }[],
): ExampleTab[] {
  const table = tableOf(ctx.content?.sections.get('Examples'))
  // The demo at the top is the `hero` row; it is not repeated here.
  const rows = (table?.rows ?? [])
    .map(([id, how]) => [id.replace(/`/g, ''), how] as const)
    .filter(([id]) => id !== 'hero')
  const titleOf = (id: string) => {
    const t = id.replace(/-/g, ' ')
    return t[0].toUpperCase() + t.slice(1)
  }
  // A live example stands for the row it names: each word of the row's id starts a word of the
  // title; the row naming the most words wins ("Combobox Async Multiple" is `async-multiple`).
  const used = new Set<string>()
  const byRow = new Map<string, (typeof extras)[number]>()
  for (const extra of extras) {
    const words = extra.label.toLowerCase().split(/\s+/)
    const row = rows
      .filter(([id]) => id.split('-').every((w) => words.some((t) => t.startsWith(w))))
      .reduce<string | undefined>(
        (best, [id]) => (!best || id.split('-').length > best.split('-').length ? id : best),
        undefined,
      )
    if (row && !byRow.has(row)) {
      byRow.set(row, extra)
      used.add(extra.id)
    }
  }
  const tab = (key: string, title: string, how: string, e?: (typeof extras)[number]) => ({
    key,
    title,
    how,
    extra: e ? { id: e.id, file: e.file, source: e.source } : null,
  })
  return [
    ...rows.map(([id, how]) => {
      const e = byRow.get(id)
      return tab(e?.id ?? id, e ? exampleTitle(ctx, e.label) : titleOf(id), how, e)
    }),
    // A live example no row names keeps its own text.
    ...extras
      .filter((e) => !used.has(e.id))
      .map((e) => tab(e.id, exampleTitle(ctx, e.label), e.how, e)),
  ]
}

/** The Examples lede when there is no tab: the content's prose, else a line saying so. */
export const examplesProse = (ctx: Ctx) =>
  (ctx.content && proseOf(ctx.content.sections.get('Examples'))) ||
  'The demo at the top is the one example this component has so far.'

/* Keyboard and accessibility: the keyboard, what the parts set. */
export function keyRows(ctx: Ctx) {
  const keys = tableOf(ctx.content?.sections.get('Keyboard'))
  if (keys)
    return keys.rows.map(([k, does, part]) => ({
      keys: keysOf(k),
      html: inline(does),
      part: plain(part ?? ''),
    }))
  if (ctx.content) return []
  return ctx.comp.keys.map(([k, what]) => ({ keys: [[k]], html: esc(what), part: '' }))
}

export function a11yRows(ctx: Ctx) {
  const table = tableOf(ctx.content?.sections.get('Accessibility'))
  return (table?.rows ?? []).map(([part, sets, why]) => ({
    part: plain(part),
    sets: inline(sets),
    why: inline(why),
  }))
}

/** The prose a section shows when its table is missing. */
export const proseHtml = (ctx: Ctx, heading: string) =>
  ctx.content ? inline(proseOf(ctx.content.sections.get(heading))) : ''

/** The animation sheet of `## Animation`: the preview's code bar shows it as the stylesheet. */
export const animationCss = (ctx: Ctx) =>
  ctx.content?.sections.get('Animation')?.match(/```css\n([\s\S]*?)\n```/)?.[1] ?? null

/* API reference: the rows per part, the shared props once. */

/** A part's own props in the framework: the shared ones are listed once, apart. */
export const ownProps = (part: PartData, fw: ApiFw) =>
  part.props.filter((p) => !SHARED_PROPS.includes(p.name) && hasProp(p, fw))

/** Previous and next pages, A to Z, wrapping. */
export function neighbours(ctx: Ctx) {
  const index = components.findIndex((c) => c.id === ctx.comp.id)
  return {
    prev: components[(index - 1 + components.length) % components.length],
    next: components[(index + 1) % components.length],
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
