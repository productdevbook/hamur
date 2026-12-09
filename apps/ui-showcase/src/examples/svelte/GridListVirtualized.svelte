<script lang="ts">
  import { GridList } from '@hamur/ui-svelte/grid-list'
  import { play } from '../play'

  // Rows of a fixed height, windowed by hand: only the rows near the scroll position render.
  const ROW = 40
  const VIEWPORT = 280
  const OVERSCAN = 10
  const COUNT = 1000

  // Every item, mounted or not: Home, End, the page keys and typeahead work on it.
  const items = Array.from({ length: COUNT }, (_, index) => index + 1)
  const getLabel = (item: number) => `Message ${String(item).padStart(4, '0')}`

  let scroller: HTMLElement | null = $state(null)
  let scrollTop = $state(0)
  const first = $derived(Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN))
  const rows = $derived(items.slice(first, Math.min(COUNT, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)))

  // The list asks for the row at `index` to be scrolled into view, then focuses it once it mounts.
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
  <div id="grid-list-virtual-label" class="grid-list-label">1,000 messages</div>
  <div bind:this={scroller} class="grid-list-scroller" onscroll={(event) => (scrollTop = event.currentTarget.scrollTop)}>
    <GridList.Root
      class="grid-list grid-list-virtual"
      aria-labelledby="grid-list-virtual-label"
      {items}
      virtualized
      itemToStringLabel={getLabel}
      onItemHighlighted={(_item: number, details: { index: number }) => scrollToIndex(details.index)}
      style="height: {COUNT * ROW}px"
      {...play('Root')}
    >
      {#each rows as item, offset (item)}
        <GridList.Item
          value={item}
          index={first + offset}
          class="grid-list-item"
          style="transform: translateY({(first + offset) * ROW}px)"
          {...play('Item')}
        >
          <GridList.ItemContent class="grid-list-cell" {...play('ItemContent')}>
            <GridList.ItemText class="grid-list-text" {...play('ItemText')}>{getLabel(item)}</GridList.ItemText>
          </GridList.ItemContent>
        </GridList.Item>
      {/each}
    </GridList.Root>
  </div>
</div>
