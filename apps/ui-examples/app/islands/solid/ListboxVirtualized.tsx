import { createMemo, createSignal, For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from './_play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 32
const VIEWPORT = 260
const OVERSCAN = 10
const COUNT = 1000

// Every item, mounted or not: Home, End, Page Up, Page Down, looping, typeahead and ranges work on it.
const items = Array.from({ length: COUNT }, (_, index) => index + 1)
const getLabel = (item: number) => `Item ${String(item).padStart(4, '0')}`

export default function ListboxVirtualizedExample() {
  let scroller: HTMLDivElement | undefined
  const [scrollTop, setScrollTop] = createSignal(0)
  const first = createMemo(() => Math.max(0, Math.floor(scrollTop() / ROW) - OVERSCAN))
  const rows = createMemo(() =>
    items.slice(first(), Math.min(COUNT, Math.ceil((scrollTop() + VIEWPORT) / ROW) + OVERSCAN)),
  )
  // Like Combobox: the listbox asks for the item at `index` to be scrolled into view, then focuses
  // it once its row has mounted.
  function scrollToIndex(index: number) {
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
    <div class="field">
      <div id="listbox-virtual-label" class="listbox-label">
        1,000 items
      </div>
      <div
        ref={scroller}
        class="listbox-scroller"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <Listbox.Root
          class="listbox listbox-virtual"
          items={items}
          virtualized
          itemToStringLabel={getLabel}
          onItemHighlighted={(_item, details) => scrollToIndex(details.index)}
          style={{ height: `${COUNT * ROW}px` }}
          aria-labelledby="listbox-virtual-label"
          {...play('Root')}
        >
          <For each={rows()}>
            {(item) => (
              <Listbox.Item
                value={item}
                index={item - 1}
                class="listbox-item"
                style={{ transform: `translateY(${(item - 1) * ROW}px)` }}
                {...play('Item')}
              >
                <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                  ✓
                </Listbox.ItemIndicator>
                <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                  {getLabel(item)}
                </Listbox.ItemText>
              </Listbox.Item>
            )}
          </For>
        </Listbox.Root>
      </div>
    </div>
  )
}
