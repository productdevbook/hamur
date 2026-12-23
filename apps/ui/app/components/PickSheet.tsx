/**
 * The search's sheet: groups of results under one field. ↑ ↓, Enter and Esc are the Combobox's own.
 * What the results are, and where one goes, is the site's.
 */
import { Combobox } from '@hamur/ui-react/combobox'
import { Dialog } from '@hamur/ui-react/dialog'
import { useEffect, useState } from 'react'
import { keepTyped, typedText } from '../lib/typed'
import { Icon } from './icons'
import { Cap } from './Cap'

export interface PickItem {
  id: string
  label: string
  group: string
  /** What stands at its end. */
  mark: string
  /** A word after its name: "new". */
  tag?: string
  /** `data-` attributes of its row. */
  data?: Record<`data-${string}`, string | undefined>
}
export interface PickGroup<Item extends PickItem> {
  value: string
  items: Item[]
}

/** A result matches a query by its label or its group's name ("overlays" lists the group). */
const matches = (item: PickItem, query: string) => {
  const q = query.trim().toLowerCase()
  return !q || item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
}

export function PickSheet<Item extends PickItem>({
  label,
  field,
  empty,
  count,
  groups,
  here,
  open,
  onOpenChange,
  onPick,
}: {
  label: string
  /** The field's name and placeholder. */
  field: string
  /** What stands in the list when nothing matches the query. */
  empty: (query: string) => string
  /** How much there is, at the foot. */
  count: string
  groups: PickGroup<Item>[]
  /** The result of the page the reader is on. */
  here: Item | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (item: Item) => void
}) {
  const [query, setQuery] = useState(typedText)
  useEffect(() => keepTyped(''), [])
  const setOpen = (next: boolean) => {
    onOpenChange(next)
    if (!next) setQuery('')
  }
  return (
    <Combobox.Root<Item>
      inline
      items={groups}
      value={here}
      onValueChange={(item) => {
        setOpen(false)
        if (item && item.id !== here?.id) onPick(item)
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
              <Combobox.Input aria-label={field} placeholder={field} />
              <Dialog.Close className="ds-pick-close" aria-label="Close">
                <Cap size={28}>Esc</Cap>
              </Dialog.Close>
            </div>
            <div className="ds-pick-list">
              <Combobox.Empty className="ds-pick-empty">{empty(query.trim())}</Combobox.Empty>
              <Combobox.List>
                {(group: PickGroup<Item>) => (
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
                          {...item.data}
                        >
                          <span>{item.label}</span>
                          {item.tag && <span className="u-tag">{item.tag}</span>}
                          <Combobox.ItemIndicator>
                            <Icon name="check" size={16} />
                          </Combobox.ItemIndicator>
                          <span className="ds-pick-mark" data-search-mark="">
                            {item.mark}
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
              <span>{count}</span>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </Combobox.Root>
  )
}
