/**
 * The shell's search (⌘K): a searchable list of the pages by their showcase group, then the
 * site's other pages (the blog), "new" on the components of `newComponents`, ✓ on the current
 * one. Built with our Combobox, its input inside the popup (upstream's `input-inside-popup` demo):
 * ↑ ↓, Enter and Esc are the Combobox's own.
 * `DocsLayout` renders it with its own trigger (the sidebar's Search button, or an icon at narrow
 * widths).
 */
import { Combobox } from '@hamur/ui-react/combobox'
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from '@hamur/adapter-react'
import { newComponents } from '../../../ui-showcase/src/site'
import { groups, pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import { Icon } from './icons'

interface Group {
  value: string
  items: DocPage[]
}
/**
 * Pages of the site that are no component's, by id: listed in a group of their own after the
 * components and opened at their own address.
 */
const SITE: Record<string, string> = { blog: '/blog' }
const sitePage = (id: string, label: string): DocPage => ({
  id,
  label,
  group: 'Site',
  blurb: '',
  more: '',
  parts: [],
  keys: [],
  file: null,
})
const ITEMS: Group[] = [
  ...groups.map((g) => ({ value: g.name, items: g.pages })),
  { value: 'Site', items: [sitePage('blog', 'Blog')] },
]

/** A page matches a query by its label or its group's name ("overlays" lists the group). */
const matches = (page: DocPage, query: string) => {
  const q = query.trim().toLowerCase()
  return !q || page.label.toLowerCase().includes(q) || page.group.toLowerCase().includes(q)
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
  const { navigate } = useRouter()
  const { open, query, setOpen, setQuery } = state
  return (
    <Combobox.Root<DocPage>
      items={ITEMS}
      value={current}
      onValueChange={(page) => {
        if (!page || page.id === current?.id) return
        void navigate(SITE[page.id] ? `${SITE[page.id]}?framework=${fw}` : hrefOf(fw, page.id))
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
      itemToStringLabel={(p) => p.label}
      itemToStringValue={(p) => p.id}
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
                      {(page: DocPage) => (
                        <Combobox.Item
                          key={page.id}
                          value={page}
                          className="ds-pick-item"
                          data-component={page.id}
                        >
                          <span>{page.label}</span>
                          {newComponents.has(page.id) && <span className="u-meta">new</span>}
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
              <span>{pages.length} components</span>
            </div>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
