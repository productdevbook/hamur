/** Reads both changelogs into receipts. Only the server imports it. */
import server from '../../../../CHANGELOG.md?raw'
import { readChangelog, type Change } from '../../../web/lib/changelog'
import type { ChangelogItem } from '../lib/changelog'
import { loadChangelog } from '../lib/changelog-source.server'
import { pageOf } from '../lib/pages'
import type { Mark, Receipt, ReceiptGroup, ReceiptLine } from './receipts'

const MARKS: Partial<Record<string, Mark>> = {
  'New components': 'new',
  Improvements: 'better',
  Fixes: 'fixed',
  'Behavior changes': 'changed',
}
const OPEN = new Set(['Breaking Changes', 'Features'])

const total = (groups: Receipt['groups']) => groups.reduce((sum, group) => sum + group.lines.length, 0)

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

const ui = (): Receipt[] =>
  loadChangelog().map((release, i) => {
    const groups = release.groups.map(({ title, items }) => ({
      title: title as ReceiptGroup,
      folded: false,
      lines: items.map((item) => ({ html: component(item), mark: MARKS[title] })),
    }))
    return {
      id: `ui-${release.version}`,
      kind: 'UI',
      version: release.version,
      date: release.date,
      latest: i === 0,
      summary: [release.summary],
      groups,
      total: total(groups),
    }
  })

const servers = (): Receipt[] =>
  readChangelog(server).releases.map((release, i) => {
    const groups = release.groups.map(({ title, changes }) => ({
      title: title as ReceiptGroup,
      folded: !OPEN.has(title),
      lines: changes.map(change),
    }))
    return {
      id: `server-${release.version}`,
      kind: 'Server',
      version: release.version,
      date: release.date,
      latest: i === 0,
      summary: release.summary,
      groups,
      total: total(groups),
    }
  })

/** Each product's releases, the newest first. */
export const loadReceipts = () => ({ ui: ui(), server: servers() })
