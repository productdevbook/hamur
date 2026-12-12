import { notFound, type Entries, type Load } from 'hamur/app'
import { pageOf } from '../../../lib/pages'
import { uiItemData, uiItems, uiTools } from '../../../lib/ui-data'
import { headlessOf } from '../../../lib/ui-plan'

export const searchKeys = []

/** Every item of the registry the site builds; Sonner and Typography are pages of their own. */
export const entries = (() => uiItems().map(({ name }) => ({ name }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }) => {
  const name = String(params.name)
  const items = uiItems()
  const at = items.findIndex((item) => item.name === name)
  if (at < 0) notFound('No such component')
  const { prose, item, sources } = await uiItemData(name)
  const headless = headlessOf(name)
  return {
    ...items[at],
    prose,
    item,
    headless: pageOf(headless) ? headless : null,
    tools: uiTools(),
    sources,
    prev: items[(at - 1 + items.length) % items.length],
    next: items[(at + 1) % items.length],
  }
}) satisfies Load
