import { notFound } from 'hamur/app'
import { defineHandler, std } from 'hamur/server'
import type { Share } from '../app/lib/blog'
import { HANDBOOK, type Guide } from '../app/lib/handbook'
import { loadGuide } from '../app/lib/handbook-pages.server'

export const listGuideParams = defineHandler({
  method: 'GET',
  handler: () => HANDBOOK.map(({ slug }) => ({ slug })),
})

export const getGuide = defineHandler({
  method: 'GET',
  input: std.object({ slug: std.string() }),
  async handler({ slug }): Promise<Guide & { share: Share }> {
    const guide = await loadGuide(slug)
    if (!guide) notFound('No such guide')
    return { ...guide, share: { title: guide.label, text: guide.text } }
  },
})
