import { notFound, type Entries, type Load } from 'hamur/app'
import { highlightPage } from '#server'
import { frameworkOf } from '../../lib/code-blocks'
import { loadPage, redirectOf, type PageData } from '../../lib/model'
import { extraEntries, pageOf, pages } from '../../lib/pages'

/** A showcase entry that is not a component of its own (`filterable-menu`) moves to its page. */
export interface Redirect {
  redirect: string
  hash: string
}

/**
 * A page, and where the /ui section is built, the styled item for it (`dialog`), or null; and its
 * code as highlighted HTML (`codeKey` to HTML), by framework: React's, which hydration shows, and
 * the framework of the address.
 */
export type DocsPageData = PageData & {
  ui?: string | null
  highlighted: Record<string, Record<string, string>>
}

/** Every component's page, and a page for each showcase entry that is not a component of its own, which moves to its example. */
export const entries = (() =>
  [...pages, ...extraEntries].map((page) => ({ component: page.id }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params, query }): Promise<DocsPageData | Redirect> => {
  const id = String(params.component)
  const to = redirectOf(id)
  if (to) return { redirect: to, hash: `#ex-${id}` }
  const file = pageOf(id)?.file ?? null
  const asked = typeof query.framework === 'string' ? query.framework : ''
  const wanted = [...new Set(['react', frameworkOf(asked, file).id])]
  const [page, ...html] = await Promise.all([
    loadPage(id),
    ...wanted.map((framework) => highlightPage({ id, framework }).catch(() => undefined)),
  ])
  if (!page) notFound('No such component')
  const highlighted: DocsPageData['highlighted'] = {}
  wanted.forEach((framework, i) => {
    if (html[i]) highlighted[framework] = html[i]
  })
  return { ...page, highlighted }
}) satisfies Load
