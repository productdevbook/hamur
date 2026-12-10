import * as React from 'react'
import { Tree } from '@hamur/ui-react/tree'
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

/** The visible rows, as the app computes them from its data and the open folders. */
const visibleRows = (expanded: readonly string[]) =>
  folders.flatMap((folder) => (expanded.includes(folder) ? [folder, ...filesOf(folder)] : [folder]))

export default function TreeVirtualizedExample() {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null)
  const [scrollTop, setScrollTop] = React.useState(0)
  const [expanded, setExpanded] = React.useState<string[]>(['folder-1'])
  const rows = visibleRows(expanded)
  const first = Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN)
  const last = Math.min(rows.length, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)
  // The tree asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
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
      <div id="tree-virtual-label" className="tree-label">
        1,050 files
      </div>
      <div
        ref={scrollerRef}
        className="tree-scroller"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <Tree.Root
          className="tree tree-virtual"
          aria-labelledby="tree-virtual-label"
          virtualized
          items={folders}
          getItemChildren={getItemChildren}
          itemToStringLabel={getLabel}
          expanded={expanded}
          onExpandedChange={setExpanded}
          onItemHighlighted={(_value: string, { index }: { index: number }) => scrollToIndex(index)}
          style={{ height: rows.length * ROW }}
          {...play('Root')}
        >
          {rows.slice(first, last).map((value, offset) => (
            <Tree.Item
              key={value}
              value={value}
              index={first + offset}
              className="tree-item"
              style={{ transform: `translateY(${(first + offset) * ROW}px)` }}
              {...play('Item')}
            >
              <Tree.ItemContent className="tree-row" {...play('ItemContent')}>
                <Tree.ItemToggle keepMounted className="tree-toggle" {...play('ItemToggle')}>
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M6 4l4 4-4 4" />
                  </svg>
                </Tree.ItemToggle>
                <Tree.ItemText className="tree-text" {...play('ItemText')}>
                  {getLabel(value)}
                </Tree.ItemText>
              </Tree.ItemContent>
            </Tree.Item>
          ))}
        </Tree.Root>
      </div>
    </div>
  )
}
