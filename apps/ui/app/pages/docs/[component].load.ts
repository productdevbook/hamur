import { notFound, type Entries, type Load } from 'hamur/app'
import { frameworks } from '../../../../ui-showcase/src/site'
import { frameworkOf } from '../../lib/code-blocks'
import { registryOf } from '../../lib/examples'
import { loadPage, redirectOf, type PageData } from '../../lib/model'
import { codeURL, extraEntries, pageOf, pages } from '../../lib/pages'
import { uiItems } from '../../lib/ui-data'
import { styledOf } from '../../lib/ui-plan'
import { hasWebExample, webFramework } from '../../lib/web'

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

/** The page reads `?framework=` only, so a link with it reads the file the build wrote for that framework. */
export const searchKeys = ['framework']

/**
 * Every component's page in each library it shows, Web where it has a web example, and a page for each
 * showcase entry that is not a component of its own, which moves to its example.
 */
export const entries = (() => [
  ...pages.flatMap((page) => [
    { component: page.id },
    ...[...frameworks, ...(hasWebExample(page.file) ? [webFramework] : [])].map(({ id }) => ({
      component: page.id,
      framework: id,
    })),
  ]),
  ...extraEntries.map((page) => ({ component: page.id })),
]) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params, query, fetch }): Promise<DocsPageData | Redirect> => {
  const id = String(params.component)
  const to = redirectOf(id)
  if (to) return { redirect: to, hash: `#ex-${id}` }
  const file = pageOf(id)?.file ?? null
  const asked = typeof query.framework === 'string' ? query.framework : ''
  const wanted = [frameworkOf(asked, file).id]
  const [page, registry, ...html] = await Promise.all([
    loadPage(id),
    registryOf(id),
    ...wanted.map((framework) =>
      fetch<Record<string, string>>(codeURL(id, framework)).catch(() => undefined),
    ),
  ])
  if (!page) notFound('No such component')
  const highlighted: DocsPageData['highlighted'] = {}
  wanted.forEach((framework, i) => {
    if (html[i]) highlighted[framework] = html[i]
  })
  const ui = styledOf(
    id,
    uiItems().map((item) => item.name),
  )
  return { ...page, ui, styles: registry?.styles ?? null, highlighted }
}) satisfies Load
