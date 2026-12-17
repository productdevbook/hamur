/**
 * The shell's search (⌘K): a searchable list of the pages by their showcase group, then the
 * site's other pages (the blog), then the `/ui` pages where the section is built (`useUiSearch`);
 * each result is marked Docs or UI, "new" on the components of `newComponents`, ✓ on
 * the current one. Built with our Combobox, its input inside the popup (upstream's `input-inside-popup` demo):
 * ↑ ↓, Enter and Esc are the Combobox's own.
 * `DocsLayout` renders it with its own trigger (the sidebar's Search button, or an icon at narrow
 * widths).
 */
import { Combobox } from '@hamur/ui-react/combobox'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useRoute, useRouter } from '@hamur/adapter-react'
import { newComponents } from '../../../ui-showcase/src/site'
import { HANDBOOK } from '../lib/handbook'
import { groups, pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import type { UiSearchEntry } from '../lib/ui-code'
import { useUiSearch } from '../lib/ui-search'
import { Icon } from './icons'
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
  changelog: '/changelog',
  blog: '/blog',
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
  { value: 'Guides', items: HANDBOOK.map((page) => sitePage(page.slug, page.label, 'Guides')) },
  { value: 'Site', items: [sitePage('changelog', 'Changelog'), sitePage('blog', 'Blog')] },
]

/** The `/ui` groups, after the docs'. */
const uiGroups = (entries: UiSearchEntry[]): Group[] =>
  (['Getting started', 'Components'] as const)
    .map((name) => ({
      value: `UI · ${name}`,
      items: entries
        .filter((e) => e.group === name)
        .map(
          (e): Item => ({
            id: `ui:${e.href}`,
            label: e.label,
            group: `UI · ${name}`,
            section: 'UI',
            href: e.href,
          }),
        ),
    }))
    .filter((g) => g.items.length)

/** A result matches a query by its label or its group's name ("overlays" lists the group). */
const matches = (item: Item, query: string) => {
  const q = query.trim().toLowerCase()
  return !q || item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
}

/** The search's open state and query. */
export interface SearchState {
  open: boolean
  query: string
  setOpen: (open: boolean) => void
  setQuery: (query: string) => void
}

/** The search's state; ⌘K (Ctrl+K) opens it, or closes it when open. */
export function useSearch(): SearchState {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQuery('')
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  return { open, query, setOpen, setQuery }
}

export function Search({
  current,
  fw,
  state,
  label,
  triggerClassName,
  trigger,
}: {
  current: DocPage | null
  fw: string
  state: SearchState
  /** The combobox's accessible name. */
  label: string
  triggerClassName: string
  trigger: ReactNode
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
  const { open, query, setOpen, setQuery } = state
  return (
    <Combobox.Root<Item>
      items={items}
      value={here}
      onValueChange={(item) => {
        if (!item || item.id === here?.id) return
        if (item.href) void navigate(withFramework(item.href, fw))
        else if (item.page) {
          const id = item.page.id
          void navigate(SITE[id] ? `${SITE[id]}?framework=${fw}` : hrefOf(fw, id))
        }
      }}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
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
      {/* The trigger is the combobox (input inside the popup): its name comes from a label. */}
      <Combobox.Label className="sr">{label}</Combobox.Label>
      <Combobox.Trigger
        className={triggerClassName}
        data-picker=""
        aria-keyshortcuts="Meta+K Control+K"
      >
        {trigger}
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner className="ds-layer" align="start" sideOffset={8}>
          <Combobox.Popup className="ds-pick" aria-label="Components">
            <label className="ds-pick-search">
              <Icon name="search" size={14} />
              <span className="sr">Search components</span>
              <Combobox.Input placeholder="Search components" />
              <kbd className="ds-kbd" aria-hidden="true">
                Esc
              </kbd>
            </label>
            <div className="ds-pick-list">
              <Combobox.Empty className="ds-pick-empty">
                No component named “{query.trim()}”.
              </Combobox.Empty>
              <Combobox.List>
                {(group: Group) => (
                  <Combobox.Group key={group.value} items={group.items} className="ds-pick-group">
                    <Combobox.GroupLabel className="ds-pick-glabel">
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
                            <span className="u-meta">new</span>
                          )}
                          <span className="ds-pick-mark" data-search-mark="">
                            {item.section}
                          </span>
                          <Combobox.ItemIndicator className="ds-pick-check">
                            <Icon name="check" size={14} />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </div>
            <div className="ds-pick-foot" aria-hidden="true">
              <span>
                <kbd className="ds-kbd">↑</kbd> <kbd className="ds-kbd">↓</kbd> move
              </span>
              <span>
                <kbd className="ds-kbd">↵</kbd> open
              </span>
              <span className="ds-grow" />
              <span>{pages.length} components{ui.length > 0 && ` · ${ui.length} UI pages`}</span>
            </div>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
