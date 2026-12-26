/**
 * The page as Markdown, one framework only (the Overview's Markdown and Copy prompt actions): what
 * an AI assistant needs to write the parts the way this library does. Generated from the same data
 * and content as the page; no numbers, no dates.
 */
import { COPY_SCOPE, forCopy } from '../../../ui-showcase/src/shared'
import {
  SHARED_PROPS,
  describe,
  elementOf,
  hasProp,
  propName,
  partTitle,
  type ComponentData,
  type Fw,
} from './data'
import { fenceOf, listOf, plain, tableOf, type MdFile } from './md'

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ')

export function pageMarkdown(o: {
  label: string
  fw: Fw
  fwLabel: string
  lang: string
  data: ComponentData | null
  content: MdFile | null
  order: string[]
  source: string
}) {
  const { fw, data, content } = o
  const pkg = `${COPY_SCOPE}/${fw}`
  const lines: string[] = [`# ${o.label} (${o.fwLabel})`, '']
  const intro = content?.sections.get('Intro')
  if (intro) lines.push(plain(intro), '')
  lines.push(`Package: \`${pkg}\` (the package name is a placeholder).`, '')
  lines.push('## Usage', '', `\`\`\`${o.lang}`, forCopy(o.source).trimEnd(), '```', '')
  const keys = tableOf(content?.sections.get('Keyboard'))
  if (keys) {
    lines.push('## Keyboard', '', '| Keys | Does | Part |', '| --- | --- | --- |')
    for (const [k, does, part] of keys.rows)
      lines.push(`| ${cell(k)} | ${cell(does)} | ${cell(part)} |`)
    lines.push('')
  }
  const a11y = tableOf(content?.sections.get('Accessibility'))
  if (a11y) {
    lines.push('## Accessibility', '', '| Part | Sets | So that |', '| --- | --- | --- |')
    for (const [p, sets, why] of a11y.rows)
      lines.push(`| ${cell(p)} | ${cell(sets)} | ${cell(why)} |`)
    const focus = listOf(content?.sections.get('Focus order'))
    if (focus.length) lines.push('', ...focus.map((f, i) => `${i + 1}. ${f}`))
    lines.push('')
  }
  if (data && !data.parts.length) {
    lines.push('## API', '', `${data.component} has no parts. It is functions you call.`, '')
    lines.push('| Function | Does |', '| --- | --- |')
    for (const f of data.otherExports) lines.push(`| \`${f.name}\` | ${cell(f.description)} |`)
    lines.push('')
  } else if (data) {
    lines.push('## API', '')
    lines.push(
      `Every rendering part also takes ${SHARED_PROPS.map((p) => `\`${p}\``).join(', ')} (in ${o.fwLabel}: see the framework notes).`,
      '',
    )
    for (const name of o.order) {
      const part = data.parts.find((p) => p.name === name)
      if (!part) continue
      const own = part.props.filter((p) => !SHARED_PROPS.includes(p.name) && hasProp(p, fw))
      lines.push(`### ${partTitle(data.component, part.name, fw, part)}`, '')
      lines.push(`${describe(part)} Renders ${elementOf(part) ?? 'no element'}.`, '')
      if (own.length) {
        lines.push('| Prop | Type | Default | Description |', '| --- | --- | --- | --- |')
        for (const p of own) {
          lines.push(
            `| \`${propName(p, fw)}\` | \`${cell(p.type)}\` | ${p.default ? `\`${cell(p.default)}\`` : ''} | ${cell(p.description)} |`,
          )
        }
        lines.push('')
      }
      if (part.dataAttributes.length) {
        lines.push(
          `Data attributes: ${part.dataAttributes.map((a) => `\`${a.name}\` (${a.description.replace(/\.$/, '')})`).join(', ')}.`,
          '',
        )
      }
      if (part.cssVariables.length) {
        lines.push(
          `CSS variables: ${part.cssVariables.map((a) => `\`${a.name}\``).join(', ')}.`,
          '',
        )
      }
    }
  }
  const animation = fenceOf(content?.sections.get('Animation'))
  if (animation) lines.push('## Animation', '', '```css', animation.code, '```', '')
  const coming = content?.sections.get('Coming from @base-ui/react')
  if (coming) lines.push('## Coming from @base-ui/react', '', coming, '')
  lines.push(
    '## Rules',
    '',
    `- Import from \`${pkg}/<component>\`.`,
    '- The parts ship no styles; style them with classes and the data attributes above.',
  )
  return lines.join('\n')
}

/**
 * A `/ui/components/:name` page as Markdown, one framework only: what the page shows, top to
 * bottom (title, its line, the CLI command, the import, the default example's file, where the API
 * reference is). Run it through `named()` as the docs page does.
 */
export function uiPageMarkdown(o: {
  title: string
  fwLabel: string
  lang: string
  lead: string
  /** The CLI command, or null where the framework has no item yet. */
  command: string | null
  /** The registry items the command also adds. */
  adds: string[]
  apiText: string
  usage: string
  importCode: string | null
  /** The default example's file, or empty until it is read. */
  example: string
  /** Where the props are: the headless page's URL, or null where it wraps none. */
  api: { label: string; url: string } | null
}) {
  const lines: string[] = [`# ${o.title} (${o.fwLabel})`, '']
  if (o.lead) lines.push(plain(o.lead), '')
  lines.push('## Installation', '')
  if (o.command) {
    lines.push('```sh', o.command, '```', '')
    if (o.adds.length) lines.push(`It also adds ${o.adds.join(', ')}.`, '')
  } else lines.push(`No ${o.fwLabel} item yet.`, '')
  lines.push('## Usage', '')
  if (o.usage) lines.push(o.usage, '')
  if (o.importCode) lines.push(`\`\`\`${o.lang}`, o.importCode, '```', '')
  if (o.example) {
    lines.push('## Example', '', `\`\`\`${o.lang}`, forCopy(o.example).trimEnd(), '```', '')
  }
  lines.push('## API reference', '')
  lines.push(
    o.apiText || (o.api
      ? `The styled parts pass every prop to the headless part they wrap and add classes. The props, data attributes and keyboard are on ${o.api.label}'s API reference: ${o.api.url}`
      : `${o.title} wraps no headless component of its own: its parts are elements with classes, and their props are the element's.`),
  )
  if (o.apiText && o.api) lines.push('', o.api.url)
  return lines.join('\n')
}
