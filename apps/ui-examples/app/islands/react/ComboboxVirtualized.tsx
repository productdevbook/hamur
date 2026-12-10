import * as React from 'react'
import { Combobox } from '@hamur/ui-react/combobox'
import { play } from './_play'

interface VirtualizedItem {
  id: string
  name: string
}

// Upstream windows the list with @tanstack/react-virtual; this one does the same by hand with
// rows of a fixed height.
const ROW = 32
const PAD = 4
const VIEWPORT = 260
const OVERSCAN = 20

interface Scroller {
  scrollToIndex: (index: number, align: 'start' | 'end') => void
  count: number
}

export default function ComboboxVirtualizedExample() {
  const scrollerRef = React.useRef<Scroller | null>(null)

  return (
    <Combobox.Root
      virtualized
      items={virtualizedItems}
      itemToStringLabel={getItemLabel}
      onItemHighlighted={(item, { reason, index }) => {
        const scroller = scrollerRef.current
        if (!item || !scroller) {
          return
        }
        const isStart = index === 0
        const isEnd = index === scroller.count - 1
        const shouldScroll = reason === 'none' || (reason === 'keyboard' && (isStart || isEnd))
        if (shouldScroll) {
          queueMicrotask(() => {
            scroller.scrollToIndex(index, isEnd ? 'start' : 'end')
          })
        }
      }}
      {...play('Root')}
    >
      <label className="field">
        <span className="select-label">Search 10,000 items</span>
        <Combobox.Input className="input" {...play('Input')} />
      </label>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner className="select-positioner" sideOffset={4} {...play('Positioner')}>
          <Combobox.Popup className="select-popup combobox-popup" {...play('Popup')}>
            <Combobox.Empty {...play('Empty')}>
              <div className="combobox-empty">No items found.</div>
            </Combobox.Empty>
            <Combobox.List {...play('List')}>
              <VirtualizedList scrollerRef={scrollerRef} />
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function VirtualizedList({ scrollerRef }: { scrollerRef: React.RefObject<Scroller | null> }) {
  const filteredItems = Combobox.useFilteredItems<VirtualizedItem>()
  const elementRef = React.useRef<HTMLDivElement | null>(null)
  const [scrollTop, setScrollTop] = React.useState(0)

  const count = filteredItems.length
  const totalSize = count * ROW + PAD * 2

  React.useImperativeHandle(
    scrollerRef,
    () => ({
      count,
      scrollToIndex(index, align) {
        const element = elementRef.current
        if (!element) return
        const start = PAD + index * ROW
        element.scrollTop =
          align === 'start' ? start - PAD : start + ROW + PAD - element.clientHeight
      },
    }),
    [count],
  )

  if (!count) {
    return null
  }

  const first = Math.max(0, Math.floor((scrollTop - PAD) / ROW) - OVERSCAN)
  const last = Math.min(count, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)
  const rows: number[] = []
  for (let index = first; index < last; index += 1) {
    rows.push(index)
  }

  return (
    <div
      role="presentation"
      ref={elementRef}
      className="select-list combobox-scroller"
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div role="presentation" className="combobox-virtual" style={{ height: totalSize }}>
        {rows.map((index) => {
          const item = filteredItems[index]
          return (
            <Combobox.Item
              key={item.id}
              index={index}
              data-index={index}
              value={item}
              className="select-item"
              aria-setsize={count}
              aria-posinset={index + 1}
              style={{ top: 0, transform: `translateY(${PAD + index * ROW}px)` }}
              {...play('Item')}
            >
              <Combobox.ItemIndicator className="select-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Combobox.ItemIndicator>
              <span className="select-item-text">{item.name}</span>
            </Combobox.Item>
          )
        })}
      </div>
    </div>
  )
}

function getItemLabel(item: VirtualizedItem | null) {
  return item ? item.name : ''
}

const virtualizedItems: VirtualizedItem[] = Array.from({ length: 10000 }, (_, index) => {
  const id = String(index + 1)
  const indexLabel = id.padStart(4, '0')
  return { id, name: `Item ${indexLabel}` }
})
