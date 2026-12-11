import { createMemo, createSignal, For } from 'solid-js'
import { Tree } from '@hamur/ui-solid/tree'
import { play } from './_play'

// Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
const ROW = 32
const VIEWPORT = 260
const OVERSCAN = 10

// 50 folders of 20 files: every item, mounted or not, through `items` and `getItemChildren`.
const folders = Array.from({ length: 50 }, (_, index) => `folder-${index + 1}`)
const filesOf = (folder: string) =>
  Array.from({ length: 20 }, (_, index) => `${folder}/file-${index + 1}`)
const getItemChildren = (value: string) => (value.includes('/') ? undefined : filesOf(value))
const getLabel = (value: string) =>
  value.includes('/')
    ? `File ${value.split('/file-')[1]}.txt`
    : `Folder ${value.slice('folder-'.length)}`

export default function TreeVirtualizedExample() {
  const [scroller, setScroller] = createSignal<HTMLDivElement>()
  const [scrollTop, setScrollTop] = createSignal(0)
  const [expanded, setExpanded] = createSignal<string[]>(['folder-1'])
  // The visible rows, as the app computes them from its data and the open folders.
  const visible = createMemo(() =>
    folders.flatMap((folder) =>
      expanded().includes(folder) ? [folder, ...filesOf(folder)] : [folder],
    ),
  )
  const first = createMemo(() => Math.max(0, Math.floor(scrollTop() / ROW) - OVERSCAN))
  const rows = createMemo(() =>
    visible().slice(
      first(),
      Math.min(visible().length, Math.ceil((scrollTop() + VIEWPORT) / ROW) + OVERSCAN),
    ),
  )
  // The tree asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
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
      <div id="tree-virtual-label" class="tree-label">
        1,050 files
      </div>
      <div
        ref={setScroller}
        class="tree-scroller"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <Tree.Root
          class="tree tree-virtual"
          aria-labelledby="tree-virtual-label"
          virtualized
          items={folders}
          getItemChildren={getItemChildren}
          itemToStringLabel={getLabel}
          expanded={expanded()}
          onExpandedChange={(next: string[]) => setExpanded(next)}
          onItemHighlighted={(_value: string, details: { index: number }) =>
            scrollToIndex(details.index)
          }
          style={{ height: `${visible().length * ROW}px` }}
          {...play('Root')}
        >
          <For each={rows()}>
            {(value, offset) => (
              <Tree.Item
                value={value}
                index={first() + offset()}
                class="tree-item"
                style={{ transform: `translateY(${(first() + offset()) * ROW}px)` }}
                {...play('Item')}
              >
                <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
                  <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
                    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" />
                    </svg>
                  </Tree.ItemToggle>
                  <Tree.ItemText class="tree-text" {...play('ItemText')}>
                    {getLabel(value)}
                  </Tree.ItemText>
                </Tree.ItemContent>
              </Tree.Item>
            )}
          </For>
        </Tree.Root>
      </div>
    </div>
  )
}
