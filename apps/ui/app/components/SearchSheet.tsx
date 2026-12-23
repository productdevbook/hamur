/**
 * The search's sheet: the components by their group, then the site's other pages, then the `/ui`
 * pages where the section is built (`useUiSearch`); each result is marked Docs or UI, "new" on the
 * components of `newComponents`, ✓ on the current one. ↑ ↓, Enter and Esc are the Combobox's own.
 */
import { Combobox } from '@hamur/ui-react/combobox'
import { Dialog } from '@hamur/ui-react/dialog'
import { useMemo, useState } from 'react'
import { useRoute, useRouter } from '@hamur/adapter-react'
import { newComponents } from '../../../ui-showcase/src/shared'
import { HANDBOOK } from '../lib/handbook'
import { INTEGRATION_PAGES } from '../lib/integration-pages'
import { groups, pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import type { UiSearchEntry } from '../lib/ui-code'
import { useUiSearch } from '../lib/ui-search'
import { Icon } from './icons'
import { Cap } from './Cap'
import { withFramework } from './Sections'

/** A result: a docs page, or a `/ui` page, marked with its section. */
interface Item {
  id: string
  label: string
  group: string
  section: 'Docs' | 'UI'
  /** The docs page, for Docs results. */
  page?: DocPage
  /** The address, for UI results. */
  href?: string
}
interface Group {
  value: string
  items: Item[]
}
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
  section: 'Docs',
  page,
})
const sitePage = (id: string, label: string, group = 'Site'): Item => ({
  id: `docs:${id}`,
  label,
  group,
  section: 'Docs',
  page: {
    id,
    label,
    group,
    blurb: '',
    more: '',
    parts: [],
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
          section: 'UI',
          href: e.href,
        })),
    }))
    .filter((g) => g.items.length)

/** A result matches a query by its label or its group's name ("overlays" lists the group). */
const matches = (item: Item, query: string) => {
  const q = query.trim().toLowerCase()
  return !q || item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
}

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
  const [query, setQuery] = useState('')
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
  const setOpen = (next: boolean) => {
    onOpenChange(next)
    if (!next) setQuery('')
  }
  return (
    <Combobox.Root<Item>
      inline
      items={items}
      value={here}
      onValueChange={(item) => {
        setOpen(false)
        if (!item || item.id === here?.id) return
        if (item.href) void navigate(withFramework(item.href, fw))
        else if (item.page) {
          const id = item.page.id
          void navigate(SITE[id] ? `${SITE[id]}?framework=${fw}` : hrefOf(fw, id))
        }
      }}
      open={open}
      onOpenChange={setOpen}
      inputValue={query}
      onInputValueChange={(v, details) => {
        // Only typing filters: picking an item would write its label into the search.
        if (details.reason === 'input-change' || details.reason === 'input-clear') setQuery(v)
      }}
      filter={matches}
      itemToStringLabel={(i) => i.label}
      itemToStringValue={(i) => i.id}
      isItemEqualToValue={(a, b) => a.id === b.id}
      autoHighlight
    >
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="ds-scrim" />
          <Dialog.Popup className="ds ds-pick" aria-label={label}>
            <div className="ds-pick-search">
              <Icon name="search" />
              <Combobox.Input aria-label="Search components" placeholder="Search components" />
              <Dialog.Close className="ds-pick-close" aria-label="Close">
                <Cap size={28}>Esc</Cap>
              </Dialog.Close>
            </div>
            <div className="ds-pick-list">
              <Combobox.Empty className="ds-pick-empty">
                No component named “{query.trim()}”.
              </Combobox.Empty>
              <Combobox.List>
                {(group: Group) => (
                  <Combobox.Group key={group.value} items={group.items}>
                    <Combobox.GroupLabel className="ds-pick-label">
                      <span>{group.value}</span>
                      <span>{group.items.filter((p) => matches(p, query)).length}</span>
                    </Combobox.GroupLabel>
                    <Combobox.Collection>
                      {(item: Item) => (
                        <Combobox.Item
                          key={item.id}
                          value={item}
                          className="ds-pick-item"
                          data-component={item.page?.id}
                          data-section={item.section}
                          data-href={item.href}
                        >
                          <span>{item.label}</span>
                          {item.page && newComponents.has(item.page.id) && (
                            <span className="u-tag">new</span>
                          )}
                          <Combobox.ItemIndicator>
                            <Icon name="check" size={16} />
                          </Combobox.ItemIndicator>
                          <span className="ds-pick-mark" data-search-mark="">
                            {item.section}
                          </span>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </div>
            <div className="ds-pick-foot" aria-hidden="true">
              <span>
                <Cap size={28} name="ArrowUp" /> <Cap size={28} name="ArrowDown" /> move
              </span>
              <span>
                <Cap size={28} name="Enter" /> open
              </span>
              <span className="ds-grow" />
              <span>
                {pages.length} components{ui.length > 0 && ` · ${ui.length} UI pages`}
              </span>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </Combobox.Root>
  )
}
