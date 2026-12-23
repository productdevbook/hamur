/**
 * The hand-written content files: plain Markdown with fixed `##` headings.
 * A file is read by its headings; a heading the page does not know is an error. The readers cover
 * what the pages use: tables, lists, fences, inline code, bold and links.
 */
import { esc } from '../../../ui-showcase/src/shared'

export const COMPONENT_HEADINGS = [
  'Intro',
  'Pattern',
  'Keyboard',
  'Accessibility',
  'Focus order',
  'Or something else',
  'Examples',
  'Animation',
  'Coming from @base-ui/react',
] as const

export interface MdFile {
  title: string
  sections: Map<string, string>
}

/** Splits a file into its `##` sections, failing on a heading outside `allowed`. */
export function parseFile(name: string, text: string, allowed: readonly string[]): MdFile {
  const sections = new Map<string, string>()
  let title = ''
  let current: string | null = null
  let lines: string[] = []
  let fence = false
  const flush = () => {
    if (current !== null) sections.set(current, lines.join('\n').trim())
  }
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) fence = !fence
    if (!fence && line.startsWith('# ')) {
      title = line.slice(2).trim()
      continue
    }
    if (!fence && line.startsWith('## ')) {
      flush()
      current = line.slice(3).trim()
      if (!allowed.includes(current)) {
        throw new Error(`${name}: unknown heading "## ${current}"`)
      }
      lines = []
      continue
    }
    if (!fence && line.startsWith('###'))
      throw new Error(`${name}: headings deeper than ## are not read`)
    lines.push(line)
  }
  flush()
  return { title, sections }
}

/** A Markdown table: header cells and rows of raw cell text. */
export interface Table {
  head: string[]
  rows: string[][]
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'))

/** The first table in a section, or null when the section holds prose instead. */
export function tableOf(section: string | undefined): Table | null {
  if (!section) return null
  const lines = section.split('\n')
  const start = lines.findIndex((l) => l.trim().startsWith('|'))
  if (start < 0) return null
  const block: string[] = []
  for (let i = start; i < lines.length && lines[i].trim().startsWith('|'); i++) block.push(lines[i])
  const [head, , ...rows] = block
  return { head: cells(head), rows: rows.map(cells) }
}

/** The text of a section before its first table or fence. */
export function proseOf(section: string | undefined) {
  if (!section) return ''
  const lines: string[] = []
  for (const line of section.split('\n')) {
    if (line.trim().startsWith('|') || line.startsWith('```')) break
    lines.push(line)
  }
  return lines.join('\n').trim()
}

/** The first fenced block: its language and code. */
export function fenceOf(section: string | undefined) {
  const match = section?.match(/```(\w*)\n([\s\S]*?)\n```/)
  return match ? { lang: match[1] || 'text', code: match[2] } : null
}

/** A section as blocks in order: prose, list items and fenced code. */
export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'code'; lang: string; code: string }

export function blocksOf(section: string | undefined): Block[] {
  const blocks: Block[] = []
  const text = (chunk: string) => {
    let para: string[] = []
    let items: string[] = []
    const flush = () => {
      if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
      if (items.length) blocks.push({ kind: 'ul', items })
      para = []
      items = []
    }
    for (const line of chunk.split('\n')) {
      const item = line.match(/^\s*(?:\d+\.|[-*])\s+(.*)$/)
      if (item) {
        if (para.length) flush()
        items.push(item[1])
      } else if (!line.trim()) flush()
      else if (items.length && /^\s+/.test(line)) items[items.length - 1] += ` ${line.trim()}`
      else {
        if (items.length) flush()
        para.push(line.trim())
      }
    }
    flush()
  }
  let at = 0
  for (const m of (section ?? '').matchAll(/```(\w*)\n([\s\S]*?)\n```/g)) {
    text((section ?? '').slice(at, m.index))
    blocks.push({ kind: 'code', lang: m[1] || 'text', code: m[2] })
    at = m.index + m[0].length
  }
  text((section ?? '').slice(at))
  return blocks
}

/** Items of a numbered or bulleted list. */
export function listOf(section: string | undefined) {
  if (!section) return []
  const items: string[] = []
  for (const line of section.split('\n')) {
    const item = line.match(/^\s*(?:\d+\.|[-*])\s+(.*)$/)
    if (item) items.push(item[1])
    else if (items.length && line.trim() && /^\s+/.test(line))
      items[items.length - 1] += ` ${line.trim()}`
  }
  return items
}

/**
 * Inline Markdown to HTML: code spans, bold, links. A link whose target has no scheme and no slash
 * is a component id (`[Drawer](drawer)`), which `linkFor` turns into a docs URL.
 */
export function inline(text: string, linkFor?: (id: string) => string | null) {
  const parts = text.split(/(`[^`]+`)/)
  return parts
    .map((part) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
        return `<code>${esc(part.slice(1, -1))}</code>`
      }
      return esc(part)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
          const target = /^[a-z][\w-]*$/.test(href) && linkFor ? linkFor(href) : href
          return target ? `<a href="${esc(target)}">${label}</a>` : label
        })
    })
    .join('')
}

/** Inline Markdown with the code spans removed: for text that only reads. */
export const plain = (text: string) =>
  text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

/**
 * The chords of a keyboard cell: "`Tab`, `Shift+Tab`" -> [['Tab'], ['Shift', 'Tab']]. Keys with only a
 * space between them are pressed together: "`Alt` `ArrowDown`" -> [['Alt', 'ArrowDown']].
 */
export function keysOf(cell: string) {
  const chords: string[][] = []
  let end = -1
  for (const m of cell.matchAll(/`([^`]+)`/g)) {
    const text = m[1].replace(/^⌘(?=.)/, 'Meta+')
    const keys = text.length > 1 ? text.split('+') : [text]
    if (end >= 0 && !cell.slice(end, m.index).trim()) chords.at(-1)!.push(...keys)
    else chords.push(keys)
    end = m.index + m[0].length
  }
  return chords
}
