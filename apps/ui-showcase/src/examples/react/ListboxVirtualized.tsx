import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from '../play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 32
const VIEWPORT = 260
const OVERSCAN = 10
const COUNT = 1000

// Every item, mounted or not: Home, End, Page Up, Page Down, looping, typeahead and ranges work on it.
const items = Array.from({ length: COUNT }, (_, index) => index + 1)
const getLabel = (item: number) => `Item ${String(item).padStart(4, '0')}`

export default function ListboxVirtualizedExample() {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null)
  const [scrollTop, setScrollTop] = React.useState(0)
  const first = Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN)
  const last = Math.min(COUNT, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)
  // Like Combobox: the listbox asks for the item at `index` to be scrolled into view, then focuses
  // it once its row has mounted.
  function scrollToIndex(index: number) {
    const scroller = scrollerRef.current
    if (!scroller) {
      return
    }
    const top = index * ROW
    if (top < scroller.scrollTop) {
      scroller.scrollTop = top
    } else if (top + ROW > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = top + ROW - scroller.clientHeight
    }
    setScrollTop(scroller.scrollTop)
  }

  return (
    <div className="field">
      <div id="listbox-virtual-label" className="listbox-label">
        1,000 items
      </div>
      <div
        ref={scrollerRef}
        className="listbox-scroller"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <Listbox.Root
          className="listbox listbox-virtual"
          items={items}
          virtualized
          itemToStringLabel={getLabel}
          onItemHighlighted={(item, { index }) => scrollToIndex(index)}
          style={{ height: COUNT * ROW }}
          aria-labelledby="listbox-virtual-label"
          {...play('Root')}
        >
          {items.slice(first, last).map((item, offset) => (
            <Listbox.Item
              key={item}
              value={item}
              index={first + offset}
              className="listbox-item"
              style={{ transform: `translateY(${(first + offset) * ROW}px)` }}
              {...play('Item')}
            >
              <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
                {getLabel(item)}
              </Listbox.ItemText>
            </Listbox.Item>
          ))}
        </Listbox.Root>
      </div>
    </div>
  )
}
