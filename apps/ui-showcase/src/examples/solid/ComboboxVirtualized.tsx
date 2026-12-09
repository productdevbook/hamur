import { createMemo, createSignal, For, Show } from 'solid-js'
import { Combobox } from '@hamur/ui-solid/combobox'
import { play } from '../play'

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
  count: () => number
}

export default function ComboboxVirtualizedExample() {
  let scroller: Scroller | null = null

  return (
    <Combobox.Root
      virtualized
      items={virtualizedItems}
      itemToStringLabel={getItemLabel}
      onItemHighlighted={(
        item: VirtualizedItem | undefined,
        { reason, index }: { reason: string; index: number },
      ) => {
        if (!item || !scroller) {
          return
        }
        const target = scroller
        const isStart = index === 0
        const isEnd = index === target.count() - 1
        const shouldScroll = reason === 'none' || (reason === 'keyboard' && (isStart || isEnd))
        if (shouldScroll) {
          queueMicrotask(() => {
            target.scrollToIndex(index, isEnd ? 'start' : 'end')
          })
        }
      }}
      {...play('Root')}
    >
      <label class="field">
        <span class="select-label">Search 10,000 items</span>
        <Combobox.Input class="input" {...play('Input')} />
      </label>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner class="select-positioner" sideOffset={4} {...play('Positioner')}>
          <Combobox.Popup class="select-popup combobox-popup" {...play('Popup')}>
            <Combobox.Empty {...play('Empty')}>
              <div class="combobox-empty">No items found.</div>
            </Combobox.Empty>
            <Combobox.List {...play('List')}>
              <VirtualizedList
                onScroller={(next) => {
                  scroller = next
                }}
              />
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function VirtualizedList(props: { onScroller: (scroller: Scroller | null) => void }) {
  const filteredItems = Combobox.useFilteredItems<VirtualizedItem>()
  let element: HTMLDivElement | undefined
  const [scrollTop, setScrollTop] = createSignal(0)

  const count = () => filteredItems.length
  const totalSize = () => count() * ROW + PAD * 2
  const rows = createMemo(() => {
    const first = Math.max(0, Math.floor((scrollTop() - PAD) / ROW) - OVERSCAN)
    const last = Math.min(count(), Math.ceil((scrollTop() + VIEWPORT) / ROW) + OVERSCAN)
    const out: number[] = []
    for (let index = first; index < last; index += 1) {
      out.push(index)
    }
    return out
  })

  props.onScroller({
    count,
    scrollToIndex(index, align) {
      if (!element) return
      const start = PAD + index * ROW
      element.scrollTop = align === 'start' ? start - PAD : start + ROW + PAD - element.clientHeight
    },
  })

  return (
    <Show when={count() > 0}>
      <div
        role="presentation"
        ref={(el) => (element = el)}
        class="select-list combobox-scroller"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <div role="presentation" class="combobox-virtual" style={{ height: `${totalSize()}px` }}>
          <For each={rows()}>
            {(index) => (
              <Show when={filteredItems[index]}>
                {(item) => (
                  <Combobox.Item
                    index={index}
                    data-index={index}
                    value={item()}
                    class="select-item"
                    aria-setsize={count()}
                    aria-posinset={index + 1}
                    style={{ top: '0', transform: `translateY(${PAD + index * ROW}px)` }}
                    {...play('Item')}
                  >
                    <Combobox.ItemIndicator
                      class="select-item-indicator"
                      {...play('ItemIndicator')}
                    >
                      ✓
                    </Combobox.ItemIndicator>
                    <span class="select-item-text">{item().name}</span>
                  </Combobox.Item>
                )}
              </Show>
            )}
          </For>
        </div>
      </div>
    </Show>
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
