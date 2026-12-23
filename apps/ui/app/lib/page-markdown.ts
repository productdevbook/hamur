/**
 * A written page as Markdown, read from the page itself: its title, its line and its text as they
 * show, so the framework of the page is the framework of the text. Copy page and View as Markdown
 * call it when pressed.
 */
const SKIP = 'aside, figure, nav, button, .u-wall, .sr:not(h2, h3)'

/** A tab's panel counts whether or not its tab is chosen; a block of another framework does not. */
const shows = (el: Element) =>
  el.matches('[role="tabpanel"]') || getComputedStyle(el).display !== 'none'

const flat = (text: string | null) => (text ?? '').replace(/\s+/g, ' ')

function addressOf(link: HTMLAnchorElement) {
  const url = new URL(link.href)
  const own = new URLSearchParams(window.location.search).get('framework') ?? 'react'
  if (url.searchParams.get('framework') === own) url.searchParams.delete('framework')
  return url.href
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return flat(node.nodeValue)
  if (!(node instanceof HTMLElement) || node.matches(SKIP) || !shows(node)) return ''
  const text = [...node.childNodes].map(inline).join('')
  switch (node.tagName) {
    case 'CODE':
      return `\`${text}\``
    case 'A':
      return `[${text}](${addressOf(node as HTMLAnchorElement)})`
    case 'B':
    case 'STRONG':
      return `**${text}**`
    case 'EM':
      return `*${text}*`
    default:
      return text
  }
}

const fence = (lang: string, code: string) => `\`\`\`${lang}\n${code.trimEnd()}\n\`\`\``

function table(el: Element) {
  const rows = [...el.querySelectorAll('tr')].map(
    (row) =>
      `| ${[...row.cells].map((cell) => inline(cell).trim().replaceAll('|', '\\|')).join(' | ')} |`,
  )
  const columns = el.querySelector('tr')?.cells.length ?? 0
  return [
    rows[0],
    `| ${Array.from({ length: columns }, () => '---').join(' | ')} |`,
    ...rows.slice(1),
  ].join('\n')
}

const BLOCKS = 'ul, ol, table, .u-codeblock, .u-cmd'

function list(el: Element) {
  return [...el.children]
    .map((item, i) => {
      const own = [...item.childNodes].filter((n) => !(n instanceof Element && n.matches(BLOCKS)))
      const nested = [...item.children].filter((n) => n.matches(BLOCKS)).flatMap(blocks)
      const mark = el.tagName === 'OL' ? `${i + 1}. ` : '- '
      const indent = ' '.repeat(mark.length)
      return [
        `${mark}${own.map(inline).join('').trim()}`,
        ...nested.map((text) => text.replace(/^(?=.)/gm, indent)),
      ].join('\n')
    })
    .join('\n')
}

function blocks(el: Element): string[] {
  if (el.matches(SKIP) || !shows(el)) return []
  if (el.matches('.u-cmd')) return [fence('sh', el.querySelector('code')?.textContent ?? '')]
  if (el.matches('.u-codeblock')) {
    const name = el.querySelector('.u-codename')?.textContent
    const lang = el.querySelector<HTMLElement>('.u-code')?.dataset.lang ?? ''
    const code = fence(lang, el.querySelector('pre')?.textContent ?? '')
    return name ? [`\`${name}\`:`, code] : [code]
  }
  switch (el.tagName) {
    case 'H2':
      return [`## ${inline(el).trim()}`]
    case 'H3':
      return [`### ${inline(el).trim()}`]
    case 'P':
      return [inline(el).trim()]
    case 'UL':
    case 'OL':
      return [list(el)]
    case 'TABLE':
      return [table(el)]
    case 'HR':
      return ['---']
    case 'BLOCKQUOTE':
      return [[...el.children].flatMap(blocks).join('\n\n').replace(/^/gm, '> ')]
    default:
      return [...el.children].flatMap(blocks)
  }
}

export function shownPageMarkdown() {
  const main = document.querySelector('#main')
  if (!main) return ''
  const title = main.querySelector('h1')
  const lead = main.querySelector('.u-lead')
  return [
    ...(title ? [`# ${inline(title).trim()}`] : []),
    ...(lead ? [inline(lead).trim()] : []),
    ...[...main.children].flatMap(blocks),
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n')
}
