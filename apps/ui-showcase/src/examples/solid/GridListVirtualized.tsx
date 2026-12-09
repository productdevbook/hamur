import { createMemo, createSignal, For } from 'solid-js'
import { GridList } from '@hamur/ui-solid/grid-list'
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
  const [scroller, setScroller] = createSignal<HTMLDivElement>()
  const [scrollTop, setScrollTop] = createSignal(0)
  const first = createMemo(() => Math.max(0, Math.floor(scrollTop() / ROW) - OVERSCAN))
  const rows = createMemo(() =>
    items.slice(first(), Math.min(COUNT, Math.ceil((scrollTop() + VIEWPORT) / ROW) + OVERSCAN)),
  )
  // The list asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
  function scrollToIndex(index: number) {
    const element = scroller()
    if (!element) {
      return
    }
    const top = index * ROW
    if (top < element.scrollTop) {
      element.scrollTop = top
    } else if (top + ROW > element.scrollTop + element.clientHeight) {
      element.scrollTop = top + ROW - element.clientHeight
    }
    setScrollTop(element.scrollTop)
  }

  return (
    <div class="field">
      <div id="grid-list-virtual-label" class="grid-list-label">
        1,000 messages
      </div>
      <div
        ref={setScroller}
        class="grid-list-scroller"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <GridList.Root
          class="grid-list grid-list-virtual"
          aria-labelledby="grid-list-virtual-label"
          items={items}
          virtualized
          itemToStringLabel={getLabel}
          onItemHighlighted={(_item: number, details: { index: number }) =>
            scrollToIndex(details.index)
          }
          style={{ height: `${COUNT * ROW}px` }}
          {...play('Root')}
        >
          <For each={rows()}>
            {(item, offset) => (
              <GridList.Item
                value={item}
                index={first() + offset()}
                class="grid-list-item"
                style={{ transform: `translateY(${(first() + offset()) * ROW}px)` }}
                {...play('Item')}
              >
                <GridList.ItemContent class="grid-list-cell" {...play('ItemContent')}>
                  <GridList.ItemText class="grid-list-text" {...play('ItemText')}>
                    {getLabel(item)}
                  </GridList.ItemText>
                </GridList.ItemContent>
              </GridList.Item>
            )}
          </For>
        </GridList.Root>
      </div>
    </div>
  )
}
