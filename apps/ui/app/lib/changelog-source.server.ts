/**
 * Reads `packages/ui-core/CHANGELOG.md`, the text the GitHub release of a UI version starts with:
 * a `## <version> (<date>)` heading, a summary, then `###` groups of one-line list items.
 * A line this does not know is an error, so none of the file goes missing from the page.
 */
import source from '../../../../packages/ui-core/CHANGELOG.md?raw'
import { inline } from './blog-posts.server'
import type { ChangelogItem, ChangelogRelease } from './changelog'
import { pages } from './pages'

const FILE = 'packages/ui-core/CHANGELOG.md'
const idOf = new Map(pages.map((page) => [page.label.replace(/\s+/g, '').toLowerCase(), page.id]))

function itemOf(text: string): ChangelogItem {
  const [, name = null, rest = text] = text.match(/^\*\*([^*]+)\*\*: (.*)$/) ?? []
  const sentence = name ? rest[0].toUpperCase() + rest.slice(1) : rest
  return { name, page: name && (idOf.get(name.toLowerCase()) ?? null), html: inline(sentence) }
}

export function loadChangelog(): ChangelogRelease[] {
  return source
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [heading, ...lines] = part.split('\n')
      const [, version, date] = heading.match(/^(\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)$/) ?? []
      if (!version) throw new Error(`${FILE}: "## ${heading}" is not "## 1.2.3 (YYYY-MM-DD)"`)
      const release: ChangelogRelease = { version, date, summary: '', groups: [] }
      for (const line of lines.filter((l) => l.trim())) {
        const group = release.groups.at(-1)
        if (line.startsWith('### ')) release.groups.push({ title: line.slice(4), items: [] })
        else if (line.startsWith('- ') && group) group.items.push(itemOf(line.slice(2)))
        else if (!group && !release.summary) release.summary = inline(line)
        else throw new Error(`${FILE}: "${line}" of ${version} is not a list item or a heading`)
      }
      return release
    })
}
