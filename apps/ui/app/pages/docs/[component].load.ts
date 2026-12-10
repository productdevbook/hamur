import { notFound, type Entries, type Load } from 'hamur/app'
import { loadPage, redirectOf, type PageData } from '../../lib/model'
import { extraEntries, pages } from '../../lib/pages'

/** A showcase entry that is not a component of its own (`filterable-menu`) moves to its page. */
export interface Redirect {
  redirect: string
  hash: string
}

/** A page, and where the /ui section is built, the styled item for it (`dialog`), or null. */
export type DocsPageData = PageData & { ui?: string | null }

/** Every component's page, and a page for each showcase entry that is not a component of its own, which moves to its example. */
export const entries = (() =>
  [...pages, ...extraEntries].map((page) => ({ component: page.id }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }): Promise<DocsPageData | Redirect> => {
  const id = String(params.component)
  const to = await redirectOf(id)
  if (to) return { redirect: to, hash: `#ex-${id}` }
  const page = await loadPage(id)
  if (!page) notFound('No such component')
  return page
}) satisfies Load
