import * as React from 'react'
import { GridList } from '@hamur/ui-react/grid-list'
import { play } from '../play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 40
const VIEWPORT = 280
const OVERSCAN = 10
const COUNT = 1000

// Every item, mounted or not: Home, End, the page keys and typeahead work on it.
const items = Array.from({ length: COUNT }, (_, index) => index + 1)
const getLabel = (item: number) => `Message ${String(item).padStart(4, '0')}`

export default function GridListVirtualizedExample() {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null)
  const [scrollTop, setScrollTop] = React.useState(0)
  const first = Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN)
  const last = Math.min(COUNT, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)
  // The list asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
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
      <div id="grid-list-virtual-label" className="grid-list-label">
        1,000 messages
      </div>
      <div
        ref={scrollerRef}
        className="grid-list-scroller"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <GridList.Root
          className="grid-list grid-list-virtual"
          aria-labelledby="grid-list-virtual-label"
          items={items}
          virtualized
          itemToStringLabel={getLabel}
          onItemHighlighted={(_item: number, { index }: { index: number }) => scrollToIndex(index)}
          style={{ height: COUNT * ROW }}
          {...play('Root')}
        >
          {items.slice(first, last).map((item, offset) => (
            <GridList.Item
              key={item}
              value={item}
              index={first + offset}
              className="grid-list-item"
              style={{ transform: `translateY(${(first + offset) * ROW}px)` }}
              {...play('Item')}
            >
              <GridList.ItemContent className="grid-list-cell" {...play('ItemContent')}>
                <GridList.ItemText className="grid-list-text" {...play('ItemText')}>
                  {getLabel(item)}
                </GridList.ItemText>
              </GridList.ItemContent>
            </GridList.Item>
          ))}
        </GridList.Root>
      </div>
    </div>
  )
}
