/** Reads both changelogs into receipts. Only the server imports it. */
import ui from '../../../../packages/ui-core/CHANGELOG.md?raw'
import server from '../../../../CHANGELOG.md?raw'
import { readChangelog, type Change } from '../../../web/lib/changelog'
import { inline } from '../lib/blog-posts.server'
import type { ChangelogItem } from '../lib/changelog'
import { loadChangelog } from '../lib/changelog-source.server'
import { pageOf } from '../lib/pages'
import type { Receipt, ReceiptGroup, ReceiptLine } from './receipts'

/** A release's own text: what stands above its first `###`, and its `###` sections. */
function sectionsOf(source: string, version: string) {
  const part = source.split(/^## /m).find((text) => text.startsWith(`${version} `))!
  const [lead, ...sections] = part.slice(part.indexOf('\n')).split(/^### /m)
  return {
    lead: lead.trim(),
    sections: sections.map((section) => {
      const end = section.indexOf('\n')
      return { title: section.slice(0, end), text: section.slice(end).trim() }
    }),
  }
}

const line = (lead: string, groups: Receipt['groups']) =>
  (lead ? inline(lead.split('\n\n')[0]) : groups[0].lines[0].html).replace(/<\/?a\b[^>]*>/g, '')

const component = ({ name, page, html }: ChangelogItem) =>
  name
    ? `<strong>${page ? `<a href="/docs/${page}">${pageOf(page)?.label ?? name}</a>` : name}:</strong> ${html}`
    : html

/** A module's change names the module; most lines start with its name already. */
function change({ scope, text, ref }: Change): ReceiptLine {
  const own = scope && scope !== 'hamur'
  const said = own && text.startsWith(`${scope} `) ? text.slice(scope.length + 1) : text
  const html = said[0].toUpperCase() + said.slice(1)
  return { html: own ? `<code>${scope}</code> ${html}` : html, ref }
}

const uis = (): Receipt[] =>
  loadChangelog().map(({ version, date, groups: found }, i) => {
    const { lead } = sectionsOf(ui, version)
    const groups = found.map(({ title, items }) => ({
      title: title as ReceiptGroup,
      lines: items.map((item) => ({ html: component(item) })),
    }))
    return {
      id: `ui-${version}`,
      kind: 'UI',
      version,
      date,
      latest: i === 0,
      lead,
      line: line(lead, groups),
      groups,
      notes: [],
    }
  })

const servers = (): Receipt[] =>
  readChangelog(server).releases.map(({ version, date, groups: found }, i) => {
    const { lead, sections } = sectionsOf(server, version)
    const notes = sections.filter(({ text }) => /^#### /m.test(text))
    const groups = found
      .filter(({ title }) => !notes.some((note) => note.title === title))
      .map(({ title, changes }) => ({ title: title as ReceiptGroup, lines: changes.map(change) }))
    return {
      id: `server-${version}`,
      kind: 'Server',
      version,
      date,
      latest: i === 0,
      lead,
      line: line(lead, groups),
      groups,
      notes: notes.map(({ title, text }) => ({ title, text: text.replace(/^####/gm, '###') })),
    }
  })

/** Each product's releases, the newest first. */
export const loadReceipts = () => ({ ui: uis(), server: servers() })
