/** What the docs, Compare, Components and Apply pages read, and the components they have a page for. */
import { notFound } from 'hamur/app'
import { defineHandler, std } from 'hamur/server'
import { components, frameworks } from '../../ui-showcase/src/site'
import { frameworkOf } from '../app/lib/code-blocks'
import { isComparable } from '../app/lib/comparable'
import { loadCompare, type CompareData } from '../app/lib/compare'
import { loadComponent, loadIndex, loadTestsByComponent, suiteFramework } from '../app/lib/data'
import { readExample, stylesheetOf } from '../app/lib/examples'
import { loadPage, redirectOf, type PageData } from '../app/lib/model'
import { extraEntries, pageOf, pages } from '../app/lib/pages'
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
    const framework = frameworkOf(typeof asked === 'string' ? asked : '', pageOf(id)?.file ?? null).id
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
    return { ...page, ui, styles, highlighted: html ? { [framework]: html } : {} }
  },
})

/** The comparable components whose examples are in `../ui-examples`. */
export const listCompareParams = defineHandler({
  method: 'GET',
  async handler() {
    const out: { component: string }[] = []
    for (const page of pages) {
      if (!page.file || !(await readExample(page.id, 'react', page.file))) continue
      if (isComparable(await loadComponent(page.id))) out.push({ component: page.id })
    }
    return out
  },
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

/** The components with a Compare page. */
export const listComparable = defineHandler({
  method: 'GET',
  async handler() {
    const ids: string[] = []
    for (const c of components) if (isComparable(await loadComponent(c.id))) ids.push(c.id)
    return ids
  },
})

/** Each page's part count, from the generated API. */
export const getPartCounts = defineHandler({
  method: 'GET',
  handler: async (): Promise<Record<string, number>> =>
    Object.fromEntries((await loadIndex()).map((r) => [r.id, r.parts])),
})
 What the docs, Compare, Components and Apply pages read, and the components they have a page for. */
import { notFound } from 'hamur/app'
import { defineHandler, std } from 'hamur/server'
import { components, frameworks } from '../../ui-showcase/src/site'
import { frameworkOf } from '../app/lib/code-blocks'
import { isComparable } from '../app/lib/comparable'
import { loadCompare, type CompareData } from '../app/lib/compare'
import { loadComponent, loadIndex, loadTestsByComponent, suiteFramework } from '../app/lib/data'
import { readExample, stylesheetOf } from '../app/lib/examples'
import { loadPage, redirectOf, type PageData } from '../app/lib/model'
import { extraEntries, pageOf, pages } from '../app/lib/pages'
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
    const framework = frameworkOf(typeof asked === 'string' ? asked : '', pageOf(id)?.file ?? null).id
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
    return { ...page, ui, styles, highlighted: html ? { [framework]: html } : {} }
  },
})

/** The comparable components whose examples are in `../ui-examples`. */
export const listCompareParams = defineHandler({
  method: 'GET',
  async handler() {
    const out: { component: string }[] = []
    for (const page of pages) {
      if (!page.file || !(await readExample(page.id, 'react', page.file))) continue
      if (isComparable(await loadComponent(page.id))) out.push({ component: page.id })
    }
    return out
  },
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

/** The components with a Compare page. */
export const listComparable = defineHandler({
  method: 'GET',
  async handler() {
    const ids: string[] = []
    for (const c of components) if (isComparable(await loadComponent(c.id))) ids.push(c.id)
    return ids
  },
})

/** Each page's part count, from the generated API. */
export const getPartCounts = defineHandler({
  method: 'GET',
  handler: async (): Promise<Record<string, number>> =>
    Object.fromEntries((await loadIndex()).map((r) => [r.id, r.parts])),
})

/** Only what the Apply page shows: the page count and Dialog's tests passing in React. */
export const getApplyCounts = defineHandler({
  method: 'GET',
  async handler(): Promise<{ components: number; dialogReact: number | null }> {
    const tests = await loadTestsByComponent()
    let dialogReact: number | null = null
    for (const [suite, counts] of Object.entries(tests.components.dialog ?? {})) {
      if (suiteFramework(suite) !== 'react') continue
      dialogReact = (dialogReact ?? 0) + counts.passed
    }
    return { components: pages.length, dialogReact }
  },
})