<script lang="ts">
  import { Tree } from '@hamur/ui-svelte/tree'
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

  let expanded = $state<string[]>(['folder-1'])
  // The visible rows, as the app computes them from its data and the open folders.
  const visible = $derived(
    folders.flatMap((folder) => (expanded.includes(folder) ? [folder, ...filesOf(folder)] : [folder])),
  )
  let scroller: HTMLElement | null = $state(null)
  let scrollTop = $state(0)
  const first = $derived(Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN))
  const rows = $derived(
    visible.slice(first, Math.min(visible.length, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)),
  )

  // The tree asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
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
    scrollTop = scroller.scrollTop
  }
</script>

<div class="field">
  <div id="tree-virtual-label" class="tree-label">1,050 files</div>
  <div bind:this={scroller} class="tree-scroller" onscroll={(event) => (scrollTop = event.currentTarget.scrollTop)}>
    <Tree.Root
      class="tree tree-virtual"
      aria-labelledby="tree-virtual-label"
      virtualized
      items={folders}
      {getItemChildren}
      itemToStringLabel={getLabel}
      {expanded}
      onExpandedChange={(next: string[]) => (expanded = next)}
      onItemHighlighted={(_value: string, details: { index: number }) => scrollToIndex(details.index)}
      style="height: {visible.length * ROW}px"
      {...play('Root')}
    >
      {#each rows as value, offset (value)}
        <Tree.Item
          {value}
          index={first + offset}
          class="tree-item"
          style="transform: translateY({(first + offset) * ROW}px)"
          {...play('Item')}
        >
          <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
            <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
            </Tree.ItemToggle>
            <Tree.ItemText class="tree-text" {...play('ItemText')}>{getLabel(value)}</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      {/each}
    </Tree.Root>
  </div>
</div>
