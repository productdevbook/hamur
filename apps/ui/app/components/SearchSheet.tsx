/**
 * The search's sheet: the components by their group, then the site's other pages, then the `/ui`
 * pages where the section is built (`useUiSearch`); each result is marked Docs or UI, "new" on the
 * components of `newComponents`, ✓ on the current one. ↑ ↓, Enter and Esc are the Combobox's own.
 */
import { useMemo } from 'react'
import { useRoute, useRouter } from '@hamur/adapter-react'
import { newComponents } from '../../../ui-showcase/src/shared'
import { HANDBOOK } from '../lib/handbook'
import { INTEGRATION_PAGES } from '../lib/integration-pages'
import { whenOnline } from '../lib/page-wait-ahead'
import { groups, pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import type { UiSearchEntry } from '../lib/ui-code'
import { useUiSearch } from '../lib/ui-search'
import { PickSheet, type PickGroup, type PickItem } from './PickSheet'
import { withFramework } from './Sections'

/** A result: a docs page, or a `/ui` page, marked with its section. */
interface Item extends PickItem {
  /** The docs page, for Docs results. */
  page?: DocPage
  /** The address, for UI results. */
  href?: string
}
type Group = PickGroup<Item>
/**
 * Pages of the site that are no component's, by id: listed in groups of their own after the
 * components and opened at their own address.
 */
const SITE: Record<string, string> = {
  ...Object.fromEntries(HANDBOOK.map((page) => [page.slug, `/handbook/${page.slug}`])),
  ...Object.fromEntries(INTEGRATION_PAGES.map((page) => [page.id, page.path])),
  'docs-home': '/docs',
  changelog: '/changelog',
  benchmarks: '/benchmarks',
  blog: '/blog',
  mcp: '/mcp',
  compare: '/compare',
}

const docsItem = (page: DocPage): Item => ({
  id: `docs:${page.id}`,
  label: page.label,
  group: page.group,
  mark: 'Docs',
  tag: newComponents.has(page.id) ? 'new' : undefined,
  data: { 'data-component': page.id, 'data-section': 'Docs' },
  page,
})
const sitePage = (id: string, label: string, group = 'Site'): Item => ({
  id: `docs:${id}`,
  label,
  group,
  mark: 'Docs',
  data: { 'data-component': id, 'data-section': 'Docs' },
  page: {
    id,
    label,
    group,
    blurb: '',
    keys: [],
    file: null,
  },
})
const DOCS: Group[] = [
  ...groups.map((g) => ({ value: g.name, items: g.pages.map(docsItem) })),
  {
    value: 'Integrations',
    items: INTEGRATION_PAGES.map((page) => sitePage(page.id, page.label, 'Integrations')),
  },
  { value: 'Guides', items: HANDBOOK.map((page) => sitePage(page.slug, page.label, 'Guides')) },
  {
    value: 'Site',
    items: [
      sitePage('docs-home', 'Docs home'),
      sitePage('changelog', 'Changelog'),
      sitePage('benchmarks', 'Benchmarks'),
      sitePage('blog', 'Blog'),
      sitePage('mcp', 'MCP server'),
      sitePage('compare', 'Compare'),
    ],
  },
]

/** The `/ui` groups, after the docs'. */
const uiGroups = (entries: UiSearchEntry[]): Group[] =>
  (['Getting started', 'Components'] as const)
    .map((name) => ({
      value: `UI · ${name}`,
      items: entries
        .filter((e) => e.group === name)
        .map((e): Item => ({
          id: `ui:${e.href}`,
          label: e.label,
          group: `UI · ${name}`,
          mark: 'UI',
          data: { 'data-section': 'UI', 'data-href': e.href },
          href: e.href,
        })),
    }))
    .filter((g) => g.items.length)

export default function SearchSheet({
  current,
  fw,
  label,
  open,
  onOpenChange,
}: {
  current: DocPage | null
  fw: string
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const ui = useUiSearch()
  const { navigate } = useRouter()
  const pathname = useRoute().path
  const items = useMemo(() => [...DOCS, ...uiGroups(ui)], [ui])
  const here = useMemo(() => {
    const all = items.flatMap((g) => g.items)
    const path = pathname.replace(/\/+$/, '')
    return (
      all.find((i) => i.href === path) ??
      (current ? all.find((i) => i.id === `docs:${current.id}`) : null) ??
      null
    )
  }, [items, pathname, current])
  return (
    <PickSheet<Item>
      label={label}
      field="Search components"
      empty={(query) => `No component named “${query}”.`}
      count={`${pages.length} components${ui.length > 0 ? ` · ${ui.length} UI pages` : ''}`}
      groups={items}
      here={here}
      open={open}
      onOpenChange={onOpenChange}
      onPick={(item) => {
        if (item.href) whenOnline(() => void navigate(withFramework(item.href!, fw)))
        else if (item.page) {
          const id = item.page.id
          whenOnline(() => void navigate(SITE[id] ? `${SITE[id]}?framework=${fw}` : hrefOf(fw, id)))
        }
      }}
    />
  )
}
