/** What the docs, Compare, Components and Apply pages read, and the components they have a page for. */
import { notFound } from 'hamur/app'
import { defineHandler, std } from 'hamur/server'
import { frameworks } from '../../ui-showcase/src/shared'
import { frameworkOf } from '../app/lib/code-blocks'
import type { CompareData, CompareRow } from '../app/lib/compare'
import { loadCompare, loadCompareIndex } from '../app/lib/compare.server'
import { loadIndex } from '../app/lib/data'
import { stylesheetOf } from '../app/lib/examples'
import { extraEntries } from '../app/lib/extra-entries'
import { loadPage, redirectOf, type PageData } from '../app/lib/model'
import { pageOf, pages } from '../app/lib/pages'
import { shapes } from '../app/lib/shapes/peek'
import { uiItems } from '../app/lib/ui-data'
import { styledOf } from '../app/lib/ui-plan'
import { hasWebExample, webFramework } from '../app/lib/web'
import { highlightPage } from './highlight.ts'

const ofComponent = std.object({ component: std.string() })

/** A showcase entry that is not a component of its own (`filterable-menu`) moves to its page. */
export interface Redirect {
  redirect: string
  hash: string
}

/**
 * A page, and where the /ui section is built, the styled item for it (`dialog`), or null; and its
 * code as highlighted HTML (`codeKey` to HTML), for the framework of the address.
 */
export type DocsPageData = PageData & {
  ui?: string | null
  /** The stylesheet of the page's examples, or null. */
  styles: string | null
  highlighted: Record<string, Record<string, string>>
  /** What stands on the stage until the example is there. */
  shape: string[]
}

/**
 * Every component's page in each library it shows, Web where it has a web example, and a page for each
 * showcase entry that is not a component of its own, which moves to its example.
 */
export const listDocsParams = defineHandler({
  method: 'GET',
  handler: () => [
    ...pages.flatMap((page) => [
      { component: page.id },
      ...[...frameworks, ...(hasWebExample(page.file) ? [webFramework] : [])].map(({ id }) => ({
        component: page.id,
        framework: id,
      })),
    ]),
    ...extraEntries.map((page) => ({ component: page.id })),
  ],
})

/** A query that repeats `framework` gives a list; the page is React's then, as for an unknown one. */
export const getDocsPage = defineHandler({
  method: 'GET',
  async handler({
    component: id,
    framework: asked,
  }: {
    component: string
    framework?: string | string[]
  }): Promise<DocsPageData | Redirect> {
    const to = redirectOf(id)
    if (to) return { redirect: to, hash: `#ex-${id}` }
    const framework = frameworkOf(
      typeof asked === 'string' ? asked : '',
      pageOf(id)?.file ?? null,
    ).id
    const [page, styles, html] = await Promise.all([
      loadPage(id),
      stylesheetOf(id),
      highlightPage({ id, framework }).catch(() => undefined),
    ])
    if (!page) notFound('No such component')
    const ui = styledOf(
      id,
      uiItems().map((item) => item.name),
    )
    return {
      ...page,
      ui,
      styles,
      shape: shapes[id] ?? [],
      highlighted: html ? { [framework]: html } : {},
    }
  },
})

/** The components with a Compare page and their sizes. */
export const getCompareIndex = defineHandler({
  method: 'GET',
  handler: (): Promise<CompareRow[]> => loadCompareIndex(),
})

export const listCompareParams = defineHandler({
  method: 'GET',
  handler: async () => (await loadCompareIndex()).map((row) => ({ component: row.id })),
})

export const getCompare = defineHandler({
  method: 'GET',
  input: ofComponent,
  async handler({ component }): Promise<CompareData> {
    const info = await loadCompare(component)
    if (!info) notFound('No Compare page for this component')
    return info
  },
})

/** Each page's part count, from the generated API. */
export const getPartCounts = defineHandler({
  method: 'GET',
  handler: async (): Promise<Record<string, number>> =>
    Object.fromEntries((await loadIndex()).map((r) => [r.id, r.parts])),
})
