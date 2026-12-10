import { notFound, type Entries, type Load } from 'hamur/app'
import { hasExample } from '../../lib/examples'
import { loadPage, redirectOf, type PageData } from '../../lib/model'
import { pages } from '../../lib/pages'

/** A showcase entry that is not a component of its own (`filterable-menu`) moves to its page. */
export interface Redirect {
  redirect: string
  hash: string
}

/** A page, and where the /ui section is built, the styled item for it (`dialog`), or null. */
export type DocsPageData = PageData & { ui?: string | null }


/** The components whose examples are in `../ui-examples`. */
export const entries = (() =>
  pages.filter((page) => page.file && hasExample('react', page.file)).map((page) => ({ component: page.id }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }): Promise<DocsPageData | Redirect> => {
  const id = String(params.component)
  const to = await redirectOf(id)
  if (to) return { redirect: to, hash: `#ex-${id}` }
  const page = await loadPage(id)
  if (!page) notFound('No such component')
  return page
}) satisfies Load
