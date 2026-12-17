import { notFound, type Entries, type Load } from 'hamur/app'
import type { Share } from '../../lib/blog'
import { HANDBOOK, type Guide } from '../../lib/handbook'
import { loadGuide } from '../../lib/handbook-pages'

export const searchKeys = []

export const entries = (() => HANDBOOK.map(({ slug }) => ({ slug }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }): Promise<Guide & { share: Share }> => {
  const guide = await loadGuide(String(params.slug))
  if (!guide) notFound('No such guide')
  return { ...guide, share: { title: guide.label, text: guide.text } }
}) satisfies Load
