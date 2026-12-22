/** A guide's Markdown, read and rendered on the server, as `blog-posts.server.ts` does a post's. */
import { renderMarkdown } from './blog-posts.server'
import { HANDBOOK, type Guide } from './handbook'

const files = import.meta.glob<string>('../../content/handbook/*.md', {
  query: '?raw',
  import: 'default',
})

export async function loadGuide(slug: string): Promise<Guide | null> {
  const page = HANDBOOK.find((p) => p.slug === slug)
  if (!page) return null
  const file = `content/handbook/${slug}.md`
  const read = files[`../../${file}`]
  if (!read) throw new Error(`${file} is missing: lib/handbook.ts lists it`)
  return { ...page, ...(await renderMarkdown(await read(), file)) }
}
