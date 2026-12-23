/**
 * The blog's posts, read by the handlers of `server/home.ts`: at build time for the prerendered
 * pages, on the dev server otherwise (07 · Blog). A post is `content/blog/<slug>.md`; adding a file
 * publishes it (the glob below finds it, `listPostParams` lists its page).
 *
 * The file starts with frontmatter, `key: value` lines between two `---` lines:
 *
 *   title, description, date (YYYY-MM-DD), author   required
 *   tags                                            optional, separated by commas
 *
 * The body is Markdown, rendered here with the site's own readers (`md.ts`) and highlighter
 * (`highlight.server.ts`), with no Markdown package. What is read:
 *
 *   ## and ###            the page's sections, listed in the rail (the title is the frontmatter's)
 *   paragraphs            `code`, **bold**, *emphasis*, [links](address)
 *   ```lang title         a code block; the title (a file name) shows in its bar
 *   > quote               a blockquote, with blocks inside
 *   - item, 1. item       lists; an indented line continues an item or nests a list
 *   | a | b |             a table; `---:` in the second row sets a column of numbers
 *   ![alt](src "caption") an image on a line of its own, as a figure
 *   ---                   a rule
 *   :::react vue … :::    blocks for those frameworks only (a guide: `handbook-pages.server.ts`)
 *
 * Anything else stays a paragraph, and a mistake that would lose text (no frontmatter, an unknown
 * key, an open fence, a `#` or `####` heading) is an error naming the file.
 */
import { esc } from '../../../ui-showcase/src/site'
import type { Post, PostHeading, PostLink, PostMeta } from './blog'
import { byDate, readPost, type Source } from './blog-source'
import { highlightOnServer } from './highlight.server'
import { tableOf } from './md'

const files = import.meta.glob<string>('../../content/blog/*.md', {
  query: '?raw',
  import: 'default',
})

/** Every post, the newest first; two of one day A to Z by title. */
async function sources(): Promise<Source[]> {
  const all = await Promise.all(
    Object.entries(files).map(async ([path, load]) => readPost(path, await load())),
  )
  return all.toSorted(byDate)
}

/** The index's rows. */
export async function loadPosts(): Promise<PostMeta[]> {
  return (await sources()).map((source) => source.meta)
}

/** The index's rows with the number of each post's `##` sections. */
export async function loadSliced() {
  return Promise.all(
    (await loadPosts()).map(async (meta) => {
      const { toc } = (await loadPost(meta.slug))!
      return { ...meta, slices: toc.filter((heading) => !heading.depth).length }
    }),
  )
}

/** One post, rendered, with its neighbours by date; null when no file has the slug. */
export async function loadPost(slug: string): Promise<Post | null> {
  const all = await sources()
  const at = all.findIndex((source) => source.meta.slug === slug)
  if (at < 0) return null
  const { meta, body } = all[at]
  const { html, toc } = await renderMarkdown(body, `content/blog/${slug}.md`)
  const link = (source: Source | undefined): PostLink | null =>
    source ? { slug: source.meta.slug, title: source.meta.title } : null
  return { ...meta, html, toc, older: link(all[at + 1]), newer: link(all[at - 1]) }
}

/* Markdown to HTML. */

/** A Markdown body as HTML with its headings; `file` names it in an error. */
export async function renderMarkdown(
  body: string,
  file: string,
): Promise<{ html: string; toc: PostHeading[] }> {
  const out: Out = { file, toc: [], ids: new Set(['main']) }
  return { html: await blocks(body.split('\n'), out), toc: out.toc }
}

interface Out {
  file: string
  toc: PostHeading[]
  /** The ids taken on the page, so two headings with one text get two addresses. */
  ids: Set<string>
}

const LIST = /^([-*]|\d+\.)\s+(.*)$/
const RULE = /^(?:-{3,}|\*{3,}|_{3,})\s*$/
const FENCE = /^(`{3,})\s*([\w-]*)\s*(.*)$/
const HEADING = /^(#{1,6})\s+(.*\S)\s*$/
const IMAGE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/
const DIVIDER = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?$/
const INDENTED = /^\s+\S/
const ONLY = /^:::\s*([a-z]+(?: [a-z]+)*)\s*$/

/** Whether a line ends the paragraph before it. */
const startsBlock = (line: string) =>
  FENCE.test(line) ||
  ONLY.test(line) ||
  HEADING.test(line) ||
  RULE.test(line) ||
  LIST.test(line) ||
  line.startsWith('>') ||
  line.startsWith('|') ||
  IMAGE.test(line.trim())

/** Inline Markdown with the marks removed: a heading's text in the rail and in its id. */
const plain = (text: string) =>
  text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')

/** Inline Markdown to HTML: code spans, links, bold and emphasis. */
export function inline(text: string) {
  // Code spans are set aside first (a private-use character marks each), so nothing inside one
  // is read as Markdown.
  const codes: string[] = []
  const held = text.replace(/`([^`]+)`/g, (_, code: string) => {
    codes.push(`<code>${esc(code)}</code>`)
    return `\uE000${codes.length - 1}\uE000`
  })
  return esc(held)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) =>
      /^https?:/.test(href)
        ? `<a href="${href}" rel="noreferrer">${label}</a>`
        : `<a href="${href}">${label}</a>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*([^*\s](?:[^*]*[^*\s])?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/\uE000(\d+)\uE000/g, (_, n: string) => codes[Number(n)])
}

/** A heading's id: its words, lower case, joined by "-"; numbered when the page has it already. */
function idFor(label: string, out: Out) {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  let id = base
  for (let n = 2; out.ids.has(id); n++) id = `${base}-${n}`
  out.ids.add(id)
  return id
}

/** Fence names the highlighter knows under another name; any other unknown one shows as text. */
const LANGS: Record<string, string> = { ts: 'typescript', js: 'tsx', jsx: 'tsx', javascript: 'tsx' }

const COPY =
  '<button type="button" class="u-copy" data-bl-copy="">Copy<span class="sr"> code</span></button>'

/** The site's code block (`CodeBlock` of components/parts.tsx) with a bar when it has a title; one line of shell is its command. */
async function codeBlock(code: string, lang: string, title: string) {
  if (lang === 'bash' && !title && !code.includes('\n'))
    return `<div class="u-cmd"><code>${esc(code)}</code>${COPY}</div>`
  const language = LANGS[lang] ?? lang
  const html = `<div class="u-code" data-lang="${esc(lang)}">${await highlightOnServer(code, language)}</div>`
  return title
    ? `<div class="u-codeblock" data-bar=""><div class="u-codebar"><span class="u-codename">${esc(title)}</span>${COPY}</div>${html}</div>`
    : `<div class="u-codeblock">${COPY}${html}</div>`
}

/** A table in the site's table style; a `---:` column holds numbers, set right. */
function table(block: string[]) {
  const data = tableOf(block.join('\n'))
  if (!data) return ''
  const numeric = block[1]
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => /^-+:$/.test(cell.trim()))
  const num = (i: number) => (numeric[i] ? ' data-num=""' : '')
  const label = data.head.map((cell) => cell.replace(/[`*"<>&]/g, '')).join(', ')
  const head = data.head.map((cell, i) => `<th scope="col"${num(i)}>${inline(cell)}</th>`).join('')
  const rows = data.rows
    .map((row) => `<tr>${row.map((cell, i) => `<td${num(i)}>${inline(cell)}</td>`).join('')}</tr>`)
    .join('')
  return (
    `<div class="u-scroll" role="region" aria-label="Table: ${label}" tabindex="0">` +
    `<table class="u-tbl"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`
  )
}

/** A list item: its first paragraph inline, then whatever its indented lines hold. */
async function listItem(lines: string[], out: Out) {
  const [first, ...rest] = lines
  const filled = rest.filter((line) => line.trim())
  const indent = filled.length ? Math.min(...filled.map((l) => l.match(/^\s*/)![0].length)) : 0
  const body = rest.map((line) => line.slice(indent))
  // Lines right under the marker continue its paragraph, up to a blank line or a block.
  const head = [first]
  let i = 0
  while (i < body.length && body[i].trim() && !startsBlock(body[i])) head.push(body[i++].trim())
  return `<li>${inline(head.join(' '))}${await blocks(body.slice(i), out)}</li>`
}

async function blocks(lines: string[], out: Out): Promise<string> {
  const html: string[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }

    const fence = line.match(FENCE)
    if (fence) {
      const end = lines.findIndex((l, n) => n > i && l.trim() === fence[1])
      if (end < 0) throw new Error(`${out.file}: the code block opened on "${line}" is not closed`)
      html.push(await codeBlock(lines.slice(i + 1, end).join('\n'), fence[2], fence[3].trim()))
      i = end + 1
      continue
    }

    const only = line.match(ONLY)
    if (only) {
      const end = lines.findIndex((l, n) => n > i && l.trim() === ':::')
      if (end < 0) throw new Error(`${out.file}: the block opened on "${line}" is not closed`)
      html.push(`<div data-fw="${only[1]}">${await blocks(lines.slice(i + 1, end), out)}</div>`)
      i = end + 1
      continue
    }

    const heading = line.match(HEADING)
    if (heading) {
      const level = heading[1].length
      if (level !== 2 && level !== 3) {
        throw new Error(
          `${out.file}: "${line}" is not read. ` +
            `The title is the frontmatter's; sections are ## and ###`,
        )
      }
      const id = idFor(plain(heading[2]), out)
      out.toc.push({ id, label: plain(heading[2]), ...(level === 3 && { depth: 1 as const }) })
      html.push(
        `<h${level} id="${id}"${level === 2 ? ' class="u-h2"' : ''}>${inline(heading[2])}</h${level}>`,
      )
      i++
      continue
    }

    if (RULE.test(line)) {
      html.push('<hr />')
      i++
      continue
    }

    if (line.startsWith('>')) {
      const quoted: string[] = []
      while (i < lines.length && lines[i].startsWith('>')) {
        quoted.push(lines[i++].replace(/^>\s?/, ''))
      }
      html.push(`<blockquote>${await blocks(quoted, out)}</blockquote>`)
      continue
    }

    const marker = line.match(LIST)
    if (marker) {
      const ordered = /\d/.test(marker[1])
      const same = (l: string | undefined) => {
        const m = l?.match(LIST)
        return m && /\d/.test(m[1]) === ordered ? m : null
      }
      const items: string[][] = []
      while (i < lines.length) {
        const next = same(lines[i])
        if (next) items.push([next[2]])
        else if (INDENTED.test(lines[i])) items.at(-1)!.push(lines[i])
        // A blank line stays in the list when an item or an indented line follows it.
        else if (!lines[i].trim() && INDENTED.test(lines[i + 1] ?? '')) items.at(-1)!.push('')
        else if (lines[i].trim() || !same(lines[i + 1])) break
        i++
      }
      const tag = ordered ? 'ol' : 'ul'
      const first = Number.parseInt(marker[1], 10)
      const start = ordered && first !== 1 ? ` start="${first}"` : ''
      const rendered: string[] = []
      for (const item of items) rendered.push(await listItem(item, out))
      html.push(`<${tag}${start}>${rendered.join('')}</${tag}>`)
      continue
    }

    if (line.startsWith('|') && DIVIDER.test((lines[i + 1] ?? '').trim())) {
      const block: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) block.push(lines[i++])
      html.push(table(block))
      continue
    }

    const image = line.trim().match(IMAGE)
    if (image) {
      const [, alt, src, caption] = image
      html.push(
        `<figure class="bl-figure"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" />` +
          `${caption ? `<figcaption>${inline(caption)}</figcaption>` : ''}</figure>`,
      )
      i++
      continue
    }

    // A paragraph: this line, and the lines after it up to a blank one or the next block.
    const paragraph = [line.trim()]
    i++
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i])) {
      paragraph.push(lines[i++].trim())
    }
    html.push(`<p>${inline(paragraph.join(' '))}</p>`)
  }
  return html.join('\n')
}
