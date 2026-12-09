<script lang="ts">
  import { Autocomplete } from '@hamur/ui-svelte/autocomplete'
  import { play } from '../play'

  interface VirtualizedItem {
    id: string
    name: string
  }

  // Upstream windows the list with @tanstack/react-virtual; this one does the same by hand with
  // rows of a fixed height. It filters the items itself (the `filteredItems` prop), since reading
  // the autocomplete's own filtered items needs a component inside the root.
  const ROW = 32
  const PAD = 4
  const VIEWPORT = 260
  const OVERSCAN = 20

  const virtualizedItems: VirtualizedItem[] = Array.from({ length: 10000 }, (_, index) => {
    const id = String(index + 1)
    const indexLabel = id.padStart(4, '0')
    return { id, name: `Item ${indexLabel}` }
  })

  function getItemLabel(item: VirtualizedItem | null) {
    return item ? item.name : ''
  }

  const { contains } = Autocomplete.useFilter()
  let query = $state('')
  const filteredItems = $derived(
    query === '' ? virtualizedItems : virtualizedItems.filter((item) => contains(item.name, query)),
  )

  let scroller = $state<HTMLElement | null>(null)
  let scrollTop = $state(0)
  const totalSize = $derived(filteredItems.length * ROW + PAD * 2)
  const rows = $derived.by(() => {
    const count = filteredItems.length
    const first = Math.max(0, Math.floor((scrollTop - PAD) / ROW) - OVERSCAN)
    const last = Math.min(count, Math.ceil((scrollTop + VIEWPORT) / ROW) + OVERSCAN)
    const out: number[] = []
    for (let index = first; index < last; index += 1) {
      out.push(index)
    }
    return out
  })

  function scrollToIndex(index: number, align: 'start' | 'end') {
    if (!scroller) return
    const start = PAD + index * ROW
    scroller.scrollTop = align === 'start' ? start - PAD : start + ROW + PAD - scroller.clientHeight
  }

  function onValueChange(value: string, { reason }: { reason: string }) {
    // Only typing filters; a picked item's label in the input shows every item again.
    query = reason === 'input-change' ? value : ''
    resetScroll()
  }

  // A new list, or the popup closing, starts the window at the top again.
  function resetScroll() {
    scrollTop = 0
    if (scroller) scroller.scrollTop = 0
  }

  function onOpenChangeComplete(open: boolean) {
    if (!open) resetScroll()
  }

  function onItemHighlighted(
    item: VirtualizedItem | undefined,
    { reason, index }: { reason: string; index: number },
  ) {
    if (!item || !scroller) {
      return
    }
    const isStart = index === 0
    const isEnd = index === filteredItems.length - 1
    const shouldScroll = reason === 'none' || (reason === 'keyboard' && (isStart || isEnd))
    if (shouldScroll) {
      queueMicrotask(() => {
        scrollToIndex(index, isEnd ? 'start' : 'end')
      })
    }
  }
</script>

<Autocomplete.Root
  virtualized
  openOnInputClick
  items={virtualizedItems}
  {filteredItems}
  itemToStringValue={getItemLabel}
  {onValueChange}
  {onOpenChangeComplete}
  {onItemHighlighted}
  {...play('Root')}
>
  <label class="field">
    <span class="select-label">Search 10,000 items</span>
    <Autocomplete.Input class="input" {...play('Input')} />
  </label>
  <Autocomplete.Portal {...play('Portal')}>
    <Autocomplete.Positioner class="select-positioner" sideOffset={4} {...play('Positioner')}>
      <Autocomplete.Popup class="select-popup combobox-popup" {...play('Popup')}>
        <Autocomplete.Empty {...play('Empty')}>
          <div class="combobox-empty">No items found.</div>
        </Autocomplete.Empty>
        <Autocomplete.List {...play('List')}>
          {#if filteredItems.length}
            <div
              bind:this={scroller}
              role="presentation"
              class="select-list combobox-scroller"
              onscroll={(event) => (scrollTop = event.currentTarget.scrollTop)}
            >
              <div role="presentation" class="combobox-virtual" style:height="{totalSize}px">
                {#each rows as index (filteredItems[index].id)}
                  <Autocomplete.Item
                    {index}
                    data-index={index}
                    value={filteredItems[index]}
                    class="select-item plain"
                    aria-setsize={filteredItems.length}
                    aria-posinset={index + 1}
                    style="top: 0; transform: translateY({PAD + index * ROW}px)"
                    {...play('Item')}
                  >
                    {filteredItems[index].name}
                  </Autocomplete.Item>
                {/each}
              </div>
            </div>
          {/if}
        </Autocomplete.List>
      </Autocomplete.Popup>
    </Autocomplete.Positioner>
  </Autocomplete.Portal>
</Autocomplete.Root>
