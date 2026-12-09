/**
 * Reading a post's file (07 · Blog): its frontmatter, checked, and its body. Plain TypeScript with
 * no Vite in it, so the routes' loaders (`blog.server.ts`) and the build scripts (the sitemap, the
 * share cards) read a post the same way.
 *
 * The file starts with frontmatter, `key: value` lines between two `---` lines: `title`,
 * `description`, `date` (YYYY-MM-DD), `author` and `tags` (comma separated).
 */
import type { PostMeta } from './blog'

export interface Source {
  meta: PostMeta
  body: string
}

const KEYS = ['title', 'description', 'date', 'author', 'tags']
const WORDS_PER_MINUTE = 220

const unquote = (value: string) => value.replace(/^(['"])(.*)\1$/, '$2')

/** A file's frontmatter and body; `path` ends in `<slug>.md`. */
export function readPost(path: string, text: string): Source {
  const name = path.split('/').pop() ?? path
  const file = `content/blog/${name}`
  const slug = name.replace(/\.md$/, '')
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw new Error(`${file}: the name is the post's address, so lower case, digits and "-" only`)
  }
  const match = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/)
  if (!match) throw new Error(`${file}: the file must start with frontmatter between "---" lines`)
  const fields = new Map<string, string>()
  for (const line of match[1].split('\n')) {
    if (!line.trim()) continue
    const field = line.match(/^([a-z]+):\s*(.*)$/)
    if (!field || !KEYS.includes(field[1])) {
      throw new Error(`${file}: frontmatter line "${line}" is not one of ${KEYS.join(', ')}`)
    }
    fields.set(field[1], unquote(field[2].trim()))
  }
  const need = (key: string) => {
    const value = fields.get(key)
    if (!value) throw new Error(`${file}: the frontmatter has no "${key}"`)
    return value
  }
  const date = need('date')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    throw new Error(`${file}: "date" must be a day as YYYY-MM-DD, not "${date}"`)
  }
  const body = match[2]
  const words = body
    .replace(/^`{3,}[\s\S]*?^`{3,}\s*$/gm, '')
    .split(/\s+/)
    .filter(Boolean).length
  return {
    meta: {
      slug,
      title: need('title'),
      description: need('description'),
      date,
      author: need('author'),
      tags: (fields.get('tags') ?? '')
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((tag) => unquote(tag.trim()))
        .filter(Boolean),
      minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    },
    body,
  }
}

/** The newest first; two of one day A to Z by title. */
export const byDate = (a: Source, b: Source) =>
  b.meta.date.localeCompare(a.meta.date) || a.meta.title.localeCompare(b.meta.title)
