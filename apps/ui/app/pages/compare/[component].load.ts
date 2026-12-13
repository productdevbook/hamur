import { notFound, type Entries, type Load } from 'hamur/app'
import { isComparable } from '../../lib/comparable'
import { loadCompare } from '../../lib/compare'
import { loadComponent } from '../../lib/data'
import { registryOf } from '../../lib/examples'
import { pages } from '../../lib/pages'

export const searchKeys = []

/** The comparable components whose examples are in `../ui-examples`. */
export const entries = (async () => {
  const out: { component: string }[] = []
  for (const page of pages) {
    if (!page.file || !(await registryOf(page.id))?.examples.react[page.file]) continue
    if (isComparable(await loadComponent(page.id))) out.push({ component: page.id })
  }
  return out
}) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }) => {
  const info = await loadCompare(String(params.component))
  if (!info) notFound('No Compare page for this component')
  return info
}) satisfies Load
